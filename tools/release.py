"""Bump the homepage version and build a matching release file."""
import argparse
from pathlib import Path
import re
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("part", choices=["major", "minor", "patch"], default="patch", nargs="?")
args = parser.parse_args()
page = root / "index.html"
html = page.read_text(encoding="utf-8")
match = re.search(r'<span id="version">v(\d+\.\d+\.\d+)</span>', html)
if not match:
    parser.error("Missing homepage version")
numbers = list(map(int, match[1].split(".")))
i = ["major", "minor", "patch"].index(args.part)
numbers[i] += 1
numbers[i + 1:] = [0] * (2 - i)
version = ".".join(map(str, numbers))
target = root / "dist" / f"Endless-Road-v{version}.html"
if target.exists():
    parser.error(f"{target} already exists")
subprocess.run(["node", "--test", *sorted((root / "tests").glob("*.test.cjs"))], cwd=root, check=True)
page.write_text(html[:match.start(1)] + version + html[match.end(1):], encoding="utf-8")
try:
    subprocess.run([sys.executable, root / "tools/pack.py", target], check=True)
except BaseException:
    page.write_text(html, encoding="utf-8")
    raise
