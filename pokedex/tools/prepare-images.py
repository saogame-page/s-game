"""Prepare already-available images for the local Pokédex without altering originals."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path

from PIL import Image
from browser_data import write_browser_data

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("source", nargs="?", type=Path, default=root.parent / "assets/images/pokemon")
args = parser.parse_args()
if not args.source.is_dir():
    parser.error("source must be an existing folder")

data = json.loads((root / "data/pokemon.json").read_text(encoding="utf-8"))
keys = {f'{entry["id"]:03}' for entry in data["pokemon"]}
keys.update(f'form-{form["id"]}' for entry in data["pokemon"] for form in entry["forms"])
output = root / "images"
sizes = [("thumbnails", 180, 78), ("detail", 420, 84)]
for folder, _, _ in sizes:
    (output / folder).mkdir(parents=True, exist_ok=True)


def convert(key):
    source = args.source / f"{key}.png"
    if not source.is_file():
        return
    with Image.open(source) as original:
        rgba = original.convert("RGBA")
        for folder, width, quality in sizes:
            target = output / folder / f"{key}.webp"
            image = rgba.copy()
            image.thumbnail((width, width), Image.Resampling.LANCZOS)
            temporary = target.with_suffix(".tmp")
            image.save(temporary, format="WEBP", quality=quality, method=4)
            temporary.replace(target)


with ThreadPoolExecutor(max_workers=6) as pool:
    for _ in pool.map(convert, sorted(keys)):
        pass

manifest = {key: True for key in sorted(keys)
            if all((output / folder / f"{key}.webp").is_file() for folder, _, _ in sizes)}
manifest_path = output / "manifest.json"
manifest_path.write_text(json.dumps(manifest) + "\n", encoding="utf-8")
write_browser_data(manifest_path)
for folder, _, _ in sizes:
    total = sum((output / folder / f"{key}.webp").stat().st_size for key in manifest)
    print(f"{folder}: {len(manifest)} files, {total:,} bytes")
