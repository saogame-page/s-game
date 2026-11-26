"""Fetch and verify PokéAPI artwork for the local Pokédex."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import date
import hashlib
from io import BytesIO
import json
from pathlib import Path
import re
from time import sleep
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
FOLDER = "sprites/pokemon/other/official-artwork"
REPO = "https://github.com/PokeAPI/sprites"


def blob_hash(content):
    return hashlib.sha1(f"blob {len(content)}\0".encode() + content).hexdigest()


def verify_png(content):
    with Image.open(BytesIO(content)) as image:
        if image.format != "PNG":
            raise ValueError("expected PNG")
        rgba = image.convert("RGBA")
        low, high = rgba.getchannel("A").getextrema()
        if low != 0 or high != 255:
            raise ValueError("expected visible artwork on a transparent background")
        return hashlib.sha256(rgba.tobytes()).hexdigest()


def fetch(url, path, expected_sha):
    if path.is_file() and blob_hash(path.read_bytes()) == expected_sha:
        return path.read_bytes()
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers={"User-Agent": "S-GAME-local-pokedex"}), timeout=25) as response:
                return response.read()
        except HTTPError as error:
            if error.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise
        except (URLError, TimeoutError):
            if attempt == 2:
                raise
        sleep(2 ** attempt)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("revision")
    parser.add_argument("tree", type=Path, help="GitHub Git Trees JSON for the official-artwork directory")
    parser.add_argument("output", type=Path, help="Local input folder for prepare-images.py")
    args = parser.parse_args()
    if not re.fullmatch("[0-9a-f]{40}", args.revision):
        parser.error("use a full Git commit SHA")
    tree = json.loads(args.tree.read_text(encoding="utf-8-sig"))
    if tree.get("truncated") or not tree.get("tree"):
        parser.error("use a complete official-artwork tree")
    blobs = {entry["path"]: entry["sha"] for entry in tree["tree"] if entry["type"] == "blob"}
    data = json.loads((ROOT / "data/pokemon.json").read_text(encoding="utf-8"))
    tasks = []
    for entry in data["pokemon"]:
        number = entry["id"]
        if number >= 252:
            tasks.append((f"{number:03}", entry["pokemonId"], number, entry["name"], "standard"))
        for form in entry["forms"]:
            tasks.append((f'form-{form["id"]}', form["pokemonId"], number,
                          f'{entry["name"]} - {form["name"]}', form["kind"]))
    args.output.mkdir(parents=True, exist_ok=True)

    def obtain(task):
        key, pokemon_id, number, name, kind = task
        filename = f"{pokemon_id}.png"
        record = {"key": key, "number": number, "pokemonId": pokemon_id, "name": name, "kind": kind}
        expected_sha = blobs.get(filename)
        if not expected_sha:
            return dict(record, status="missing_upstream")
        url = f"https://raw.githubusercontent.com/PokeAPI/sprites/{args.revision}/{FOLDER}/{filename}"
        try:
            path = args.output / f"{key}.png"
            content = fetch(url, path, expected_sha)
            if blob_hash(content) != expected_sha:
                raise ValueError("Git blob hash differs")
            pixels = verify_png(content)
            path.write_bytes(content)
        except (OSError, ValueError) as error:
            return dict(record, status="error", url=url, reason=str(error))
        return dict(record, status="ready", url=url, gitBlobSha=expected_sha, pixelSha256=pixels)

    with ThreadPoolExecutor(max_workers=8) as pool:
        records = list(pool.map(obtain, tasks))
    hashes = {}
    for record in records:
        if record["status"] == "ready":
            hashes.setdefault(record["pixelSha256"], []).append(record["key"])
    duplicates = [keys for keys in hashes.values() if len(keys) > 1]
    report = {
        "checked": date.today().isoformat(), "revision": args.revision, "source": REPO,
        "artworkDirectory": FOLDER, "terms": f"{REPO}/blob/{args.revision}/LICENCE.txt",
        "duplicatePixels": duplicates, "images": records,
    }
    (args.output / "audit.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for kind in ("standard", "mega", "regional"):
        subset = [record for record in records if record["kind"] == kind]
        print(f"{kind}: {sum(record['status'] == 'ready' for record in subset)}/{len(subset)}")
    print(f"identical pixel groups: {len(duplicates)}")
    if any(record["status"] == "error" for record in records):
        raise SystemExit("Download or validation errors. See audit.json.")


if __name__ == "__main__":
    main()
