"""Publish the tested main tree as the versioned static GitHub Pages site."""
from pathlib import Path
import json
import re
import shutil
from urllib.request import urlopen
import subprocess
import time

root = Path(__file__).resolve().parents[1]


def git(*args, data=None):
    # Windows text mode adds CR to every path fed to git mktree.
    raw = data.encode("utf-8") if data is not None else None
    return subprocess.check_output(["git", *args], cwd=root, input=raw).decode("utf-8").strip()


def blob(content):
    return git("hash-object", "-w", "--stdin", data=content)


git("fetch", "origin", "main", "gh-pages")
main = git("rev-parse", "origin/main")
base = git("ls-remote", "origin", "refs/heads/gh-pages").split()[0]
if git("rev-parse", "HEAD^{tree}") != git("rev-parse", main + "^{tree}") or git("status", "--porcelain"):
    raise SystemExit("Check out a clean copy of the merged main tree before publishing.")
subprocess.run(["node", "--test", *sorted((root / "tests").glob("*.test.cjs"))], cwd=root, check=True)
html = git("show", main + ":index.html")
version = re.search(r'<span id="version">(v\d+\.\d+\.\d+)</span>', html)[1]
scripts = re.findall(r'<script src="([\w.-]+\.js)"></script>', html)
paths = ["index.html", "style.css", "art", *scripts]
entries = git("ls-tree", main, "--", *paths).splitlines()
if not scripts or len(entries) != len(paths):
    raise SystemExit("Check the static asset list in index.html.")
entries.append("100644 blob " + blob("") + "\t.nojekyll")
entries.append("100644 blob " + blob(version + "\n") + "\tversion.txt")
tree = git("mktree", data="\n".join(entries) + "\n")
if set(git("ls-tree", "--name-only", tree).splitlines()) != set(paths + [".nojekyll", "version.txt"]):
    raise SystemExit("Unexpected paths in the Pages tree.")
if tree != git("rev-parse", base + "^{tree}"):
    if git("ls-remote", "origin", "refs/heads/main").split()[0] != main:
        raise SystemExit("main changed during verification.")
    commit = git("commit-tree", tree, "-p", base, "-m", "Publish Endless Road " + version)
    git("push", "--atomic", "origin", main + ":refs/tags/" + version, commit + ":refs/heads/gh-pages")
else:
    commit = base

def build_status():
    if shutil.which("gh"):
        return subprocess.check_output(
            ["gh", "api", "repos/wzuu/Endless-Road/pages/builds/latest",
             "--jq", '[.commit,.status] | join(" ")'], cwd=root, text=True
        ).strip()
    url = "https://api.github.com/repos/wzuu/Endless-Road/actions/runs?head_sha=" + commit
    with urlopen(url, timeout=15) as response:
        for run in json.load(response)["workflow_runs"]:
            if (run["name"] == "pages build and deployment" and run["head_sha"] == commit
                    and run["status"] == "completed"):
                return commit + (" built" if run["conclusion"] == "success" else " errored")
    return ""


for _ in range(36):
    result = build_status()
    if result == commit + " built":
        print(version, commit, "https://wzuu.github.io/Endless-Road/")
        break
    if result == commit + " errored":
        raise SystemExit("Pages build failed for " + commit)
    time.sleep(5)
else:
    raise SystemExit("Pages build not confirmed for " + commit)
