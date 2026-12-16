# 无尽之路服务端 · v9.0.0

目标域名为 `wjzl.3kkk.cn`。此目录之外的 `game.js` 是共用战斗逻辑。Node.js 为每个在线角色创建独立的模拟环境，以服务器时钟按 120 Hz 运行战斗，使用固定的 480 单位逻辑视野。浏览器发送摇杆、按键和菜单动作，接收压缩 WebSocket 快照并插值绘制。服务器会验证命格、技能、装备、金币和商店操作，不接受客户端提交的分数、战斗时长或存档。

## 本地验证

在仓库根目录使用 Node.js 24。自动化浏览器测试依赖 Python Playwright 和 Chromium，使用测试目录以免污染真实玩家数据。

```sh
npm ci --prefix server --ignore-scripts
node --test tests/*.test.cjs server/*.test.cjs
ORIGIN=http://127.0.0.1:3749 DATA_DIR="$(mktemp -d)" node server/host.cjs
```

在另一个终端运行 `python server/browser.py 3749`。浏览器应能开局、移动、跳跃、暂停、读写云端存档、查看实际的本地测试排名、刷新续玩和升级选卡。

## Ubuntu 部署

要求 x86_64 或 ARM64、systemd、可使用 sudo、域名指向本机、80 和 443 对公网开放。3749 仅监听回环地址。安装脚本适用于空闲的 80/443 或常规的系统 Nginx。如果只有容器代理、Apache、宝塔、Caddy 或已有同名虚拟主机，请沿用其管理方式，将新域名转发到回环服务，并保留 WebSocket 升级头和原始 Origin。

在受信任的源码目录执行 `sudo bash server/install.sh`。脚本安装 Nginx 和 Certbot，下载并核对独立 Node.js 运行时，按锁文件安装依赖并运行服务测试。首次签发证书会接受 Let's Encrypt 服务条款，使用 HTTP-01 验证且不登记邮箱。应用使用动态非特权账户，配置在 `/etc/systemd/system/wjzl.service` 与 `/etc/nginx/conf.d/wjzl.conf`，版本目录在 `/opt/wjzl/releases`。不会修改 SSH 或防火墙设置。安装完成后检查以下各项。

```sh
systemctl is-active wjzl nginx
curl -fsS https://wjzl.3kkk.cn/health
sudo journalctl -u wjzl -n 40 --no-pager
```

再从公网浏览器确认可打开游戏、完成开局和断线续玩，确认后再切换原有试玩入口。仅推送 GitHub 分支或构建 Pages 不会安装服务器。

## 数据和回滚

- 当前运行单机单进程，使用 SQLite WAL。每 5 秒和切换状态、断开连接时保存，异常断电可能丢失最后几秒。服务器认定断线后暂停，同一编号只保留一个连接。
- 匿名身份使用 HttpOnly Cookie。清除 Cookie 或更换设备会获得新身份。旧站的本地进度和天地榜不导入。手动读档后的分支不参榜。关闭参榜保留历史最高分。
- 维护前停服并备份整个 `/var/lib/wjzl`，包含数据库及 WAL 文件。不要提交数据目录或在公网静态托管该目录。
- 切换失败会尝试恢复旧服务与站点配置。手动回滚时，将 `/opt/wjzl/current` 链接切回安装输出的旧目录，恢复该次安装目录里的 `previous.service` 和 `previous.conf`，再执行 `sudo systemctl daemon-reload`、`sudo systemctl restart wjzl`、`sudo nginx -t && sudo systemctl reload nginx`。首次部署没有旧版本时停用新服务并移走新建虚拟主机，保留玩家数据。
- 服务器判定能防止直接篡改数值，无法证明所有操作来自真人。高并发扩容前需在实际机器压测，监控事件循环、带宽和 SQLite 写入延迟。
