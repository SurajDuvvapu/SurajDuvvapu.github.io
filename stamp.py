"""Stamp every local CSS/JS reference with one content hash.

Run after changing styles.css, script.js or anything in assets/js:
    python stamp.py
Browsers then never pair a new page or module with a cached old one.
"""
import hashlib, pathlib, re

root = pathlib.Path(__file__).parent
code = [root / "styles.css", root / "script.js", *sorted((root / "assets/js").rglob("*.js"))]
pages = [root / "index.html", *root.glob("experience/*.html"), *root.glob("projects/*.html")]
strip = lambda b: re.sub(rb"\?v=\w+", b"", b).replace(b"\r\n", b"\n")
version = hashlib.sha256(b"".join(strip(f.read_bytes()) for f in code)).hexdigest()[:8].encode()

for f in code + pages:
    old = f.read_bytes()
    new = re.sub(rb'((?:from |href=|src=)"(?:\.{0,2}/)*[\w./-]*?(?:styles\.css|script\.js|story\.js|showcase\.js|journey\.js|common\.js|car\.js|airflow\.js))(?:\?v=\w+)?"', rb'\1?v=' + version + b'"', old)
    if new != old:
        f.write_bytes(new); print("stamped", f.relative_to(root))
print("version", version.decode())
