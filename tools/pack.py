"""Bundle game, art, fonts and attribution into a single offline HTML file."""
import base64
import json
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parents[1]
output = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "dist/Endless-Road.html"


def read(name):
    return (root / name).read_text(encoding="utf-8")


def data(asset, mime="image/webp"):
    payload = base64.b64encode((root / "art" / asset).read_bytes()).decode("ascii")
    return f"data:{mime};base64,{payload}"


html = read("index.html")
for online in ("score-cloud.js", "nickname.js", "leaderboard.js"):
    html = html.replace('<script src="' + online + '"></script>', "")
html = re.sub(r'  <link rel="preload"[^>]*>\n', '', html)
html = html.replace('<link rel="stylesheet" href="style.css">',
                    '<style>\n' + read("style.css") + '</style>')
for name, mime in [("road.woff", "font/woff"), ("fox.svg", "image/svg+xml"), ("title.webp", "image/webp")]:
    html = html.replace("art/" + name, data(name, mime))
art = {p.stem: data(p.name) for p in sorted((root / "art").glob("*.webp")) if p.stem != "title"}
html = html.replace("</head>", "<script>window.roadArt=" + json.dumps(art) + ";</script>\n</head>")
html = re.sub(r'<script src="([^"]+)"></script>', lambda m: "<script>\n" + read(m[1]) + "\n</script>", html)
html = html.replace("</body>", '<script type="text/plain" id="font-license">\nNoto Serif SC\n'
                    + read("art/OFL.txt") + "</script>\n</body>")
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(html, encoding="utf-8")
print(output, output.stat().st_size, "bytes")
