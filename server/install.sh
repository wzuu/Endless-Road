#!/usr/bin/env bash
# Run from a checked-out revision or unpacked source archive on Ubuntu.
set -Eeuo pipefail
umask 022
cd "$(dirname "$0")/.."
[[ $EUID = 0 ]] || { echo 'Run sudo bash server/install.sh'; exit 1; }
domain=wjzl.3kkk.cn
base=/opt/wjzl
conf=/etc/nginx/conf.d/wjzl.conf
unit=/etc/systemd/system/wjzl.service
prev=$(readlink "$base/current" || true)
[[ ! -e $conf ]] || grep -q '^# managed by Endless Road' "$conf" || { echo "Existing $conf left untouched"; exit 1; }
[[ ! -e $unit ]] || grep -q '^Description=Endless Road authoritative game server' "$unit" || exit 1
if [[ -z "$prev" ]] && ss -Htnl 'sport = :3749' | grep -q .; then echo '3749 is occupied'; exit 1; fi
if ss -Htnl '( sport = :80 or sport = :443 )' | grep -q . && ! systemctl is-active --quiet nginx; then
  echo 'Existing web service detected. Configure its reverse proxy manually. No site changed.'
  exit 1
fi
if command -v nginx >/dev/null; then
  nginx -t
  if [[ ! -e $conf ]] && nginx -T 2>/dev/null | awk '/server_name.*wjzl[.]3kkk[.]cn/{found=1} END{exit !found}'; then
    echo 'Domain is already configured. Existing site left untouched.'; exit 1
  fi
fi
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y --no-install-recommends nginx certbot ca-certificates curl xz-utils
mkdir -p "$base/releases" /var/www/wjzl-acme
exec 9>"$base/install.lock"
flock -n 9
release=$(mktemp -d "$base/releases/build-XXXXXXXX")
chmod 755 "$release"
mkdir "$release/server" "$release/runtime"
cp index.html style.css ./*.js "$release/"
cp -r art "$release/"
cp server/{*.cjs,realm.js,package*.json,wjzl.conf,wjzl.service} "$release/server/"
case "$(uname -m)" in
  x86_64) arch=x64; sum=e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17 ;;
  aarch64) arch=arm64; sum=1d72b6c0f94bed300f455af7a57c373b1b899cf6768c51176b336a200db5de31 ;;
  *) echo 'Unsupported CPU'; exit 1 ;;
esac
cd "$release"
curl --fail --silent --show-error --retry 3 "https://nodejs.org/dist/v24.24.0/node-v24.24.0-linux-$arch.tar.xz" -o runtime.tar.xz
echo "$sum  runtime.tar.xz" | sha256sum --check
tar -xJf runtime.tar.xz -C runtime --strip-components=1
export PATH="$release/runtime/bin:$PATH"
npm ci --prefix server --omit=dev --ignore-scripts --no-fund --no-audit
chmod -R a+rX runtime server art *.js index.html style.css
runuser -u nobody -- "$release/runtime/bin/node" --test server/host.test.cjs
[[ ! -e $conf ]] || cp "$conf" previous.conf
[[ ! -e $unit ]] || cp "$unit" previous.service
rollback(){
  trap - ERR
  set +e
  if [[ -f previous.conf ]]; then cp previous.conf "$conf"; elif [[ -f $conf ]]; then mv "$conf" failed.conf; fi
  if [[ -n $prev ]]; then
    ln -sfn "$prev" "$base/current"
    cp previous.service "$unit"
    systemctl daemon-reload
    systemctl restart wjzl
  else
    systemctl disable --now wjzl
    if [[ -L $base/current ]]; then mv "$base/current" failed-link; fi
  fi
  nginx -t && systemctl reload nginx
  echo 'Deployment failed. Check journalctl -u wjzl and the Nginx log.'
}
trap rollback ERR
if [[ ! -e /etc/letsencrypt/live/$domain/fullchain.pem ]]; then
  sed '/listen 443 ssl/,$d' server/wjzl.conf | sed '$d' > "$conf"
  nginx -t
  systemctl start nginx
  systemctl reload nginx
  certbot certonly -n --agree-tos --register-unsafely-without-email --webroot -w /var/www/wjzl-acme -d "$domain" --deploy-hook 'systemctl reload nginx'
fi
install -m 644 server/wjzl.conf "$conf"
nginx -t
install -m 644 server/wjzl.service "$unit"
ln -sfn "$release" "$base/current"
systemctl daemon-reload
systemctl enable wjzl
systemctl restart wjzl
curl --fail --retry 8 --retry-connrefused --retry-delay 1 http://127.0.0.1:3749/health
systemctl start nginx
systemctl reload nginx
sleep 1
curl -fsS --resolve "$domain:443:127.0.0.1" "https://$domain/health" | grep '"ok":true'
trap - ERR
echo "Ready https://$domain/  Previous build: $prev"
