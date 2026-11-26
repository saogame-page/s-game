"""Wrap canonical JSON in local classic scripts so file:// can read the data."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def write_browser_data(source):
    payload = json.dumps(json.loads(source.read_text(encoding="utf-8-sig")),
                         ensure_ascii=False, separators=(",", ":"))
    target = source.with_suffix(".js")
    target.write_text(f"// Generated from {source.name}.\ndocument.currentScript.pokedexData = {payload};\n",
                      encoding="utf-8")


if __name__ == "__main__":
    data = ROOT / "data"
    sources = [data / "pokemon.json", data / "games.json", *sorted((data / "availability").rglob("*.json"))]
    manifest = ROOT / "images/manifest.json"
    if manifest.is_file():
        sources.append(manifest)
    for path in sources:
        write_browser_data(path)
