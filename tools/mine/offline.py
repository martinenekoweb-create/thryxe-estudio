"""Pack the Godot 4.6 single-thread Web export into a double-clickable HTML file."""
import base64
import gzip
import json
from pathlib import Path
import sys

web = Path(__file__).resolve().parents[2] / "public/the-deep-mine"


def encoded(data):
    return base64.b64encode(data).decode("ascii")


html = (web / "index.html").read_text()
for image in web.glob("*.png"):
    html = html.replace(f'"{image.name}"', f'"data:image/png;base64,{encoded(image.read_bytes())}"')

# AudioWorklet needs a URL even when the page is opened over file://.
engine = (web / "index.js").read_text()
engine = engine.replace('if("serviceWorker"in navigator)', 'if(location.protocol!=="file:"&&"serviceWorker"in navigator)')
for worklet in web.glob("index.audio*.js"):
    target = "`" + worklet.name.replace("index", "${loadPath}") + "`"
    assert target in engine
    engine = engine.replace(target, '"data:text/javascript;base64,' + encoded(worklet.read_bytes()) + '"')

payload = {name: encoded(gzip.compress((web / name).read_bytes(), compresslevel=6, mtime=0))
           for name in ["index.wasm", "index.pck"]}
loader = """
const embedded = PAYLOAD;
async function readAsset(file, options) {
    if (!Object.hasOwn(embedded, file)) return window.fetch(file, options);
    const raw = atob(embedded[file]);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; ++i) bytes[i] = raw.charCodeAt(i);
    const body = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    const mime = file.endsWith(".wasm") ? "application/wasm" : "application/octet-stream";
    return new Response(body, {headers: {"Content-Type": mime}});
}
""".replace("PAYLOAD", json.dumps(payload))
# Scope the loader to the exported engine; leave window.fetch untouched.
inline = f"<script>{loader}\n(function(fetch){{\n{engine}\nwindow.Engine = Engine;\n}})(readAsset);</script>"
html = html.replace('<script src="index.js"></script>', inline)
Path(sys.argv[1]).write_text(html)
