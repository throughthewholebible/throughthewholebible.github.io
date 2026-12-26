"""Run this after ANY change to the app or the plans, before uploading.

    python3 tools/build.py

It lists every file for offline use and gives the app a new version number,
so phones that already have the app fetch the change the next time they are online.
"""
import hashlib, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FOLDERS = ["css", "js", "fonts", "icons", "plans", "content", "audio", "img"]

files = ["index.html", "manifest.json"] + sorted(
    p.relative_to(ROOT).as_posix() for d in FOLDERS for p in (ROOT / d).rglob("*") if p.is_file())
for f in files:
    if f.endswith(".json"):
        json.loads((ROOT / f).read_text("utf-8"))  # stops here if a data file has a mistake

sw = ROOT / "sw.js"
code = sw.read_text("utf-8")
code = re.sub(r"const FILES = .*?;", "const FILES = " + json.dumps(["./"] + files) + ";", code, count=1, flags=re.S)
rest = re.sub(r"const VERSION = '.*?';", "", code)
version = hashlib.sha256(rest.encode() + b"".join((ROOT / f).read_bytes() for f in files)).hexdigest()[:10]
sw.write_text(re.sub(r"const VERSION = '.*?';", f"const VERSION = '{version}';", code, count=1), "utf-8")
print(f"Version {version}: {len(files)} files, {sum((ROOT / f).stat().st_size for f in files) // 1024} KB")
