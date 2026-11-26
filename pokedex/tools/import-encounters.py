"""Import positive encounter facts from the pinned PKHeX data tables."""
from collections import defaultdict
import json
from pathlib import Path
from struct import unpack_from
import sys

from browser_data import ROOT, write_browser_data

REVISION = "a5311f9f55a84376fd2e2499b25d9fb9640d9f2d"
UPSTREAM = f"https://github.com/kwsch/PKHeX/blob/{REVISION}/"
RESOURCE = Path("PKHeX.Core/Resources/legality/wild")
DATA = ROOT / "data"


def linked_tables(content, magic, offset_code):
    assert content[:2] == magic
    count, = unpack_from("<H", content, 2)
    offsets = unpack_from(f"<{count + 1}{offset_code}", content, 4)
    assert offsets[-1] == len(content)
    assert tuple(sorted(offsets)) == offsets
    return (content[start:end] for start, end in zip(offsets, offsets[1:]))


def wild_slots(content, layout):
    magic, code = {"sinnoh": (b"bs", "I"), "hisui": (b"la", "I"), "kalos": (b"za", "H")}[layout]
    for area in linked_tables(content, magic, code):
        if layout == "hisui":
            header = (area[0] + 2) & ~1
            count = area[header + 1]
            start = header + 2
            assert start + count * 8 <= len(area)
            yield from (unpack_from("<HB", area, start + 8 * index) for index in range(count))
        else:
            size = 4 if layout == "sinnoh" else 8
            assert (len(area) - 4) % size == 0
            for offset in range(4, len(area), size):
                species, extra = unpack_from("<HB", area, offset)
                yield (species & 0x3FF, species >> 11) if layout == "sinnoh" else (species, extra)


def tera_slots(content):
    assert len(content) % 24 == 0
    for offset in range(0, len(content), 24):
        species, form = unpack_from("<HB", content, offset)
        index, stars, rate, scarlet, violet = unpack_from("<BBBhh", content, offset + 17)
        if index == 0 and 1 <= stars <= 6 and rate:
            yield species, form, scarlet >= 0, violet >= 0


def indexed_forms(pokemon):
    # FormConverter.cs gives the in-game indices for regional forms.
    indexes = {(entry["id"], 0): entry["pokemonId"] for entry in pokemon}
    exceptions = {(52, "galar"): 2, (80, "galar"): 2, (555, "galar"): 2, (555, "galar-zen"): 3,
                  (128, "paldea-blaze-breed"): 2, (128, "paldea-aqua-breed"): 3}
    for entry in pokemon:
        for form in entry["forms"]:
            if form["kind"] == "regional":
                number = entry["id"]
                index = exceptions.get((number, form["key"]), 1)
                assert (number, index) not in indexes
                indexes[number, index] = form["pokemonId"]
    return indexes


def main():
    source = Path(sys.argv[1])
    assert source.name == f"PKHeX-{REVISION}", "Use the pinned GitHub archive"
    pokemon = json.loads((DATA / "pokemon.json").read_text(encoding="utf-8"))["pokemon"]
    form_ids = indexed_forms(pokemon)
    catalog_path = DATA / "games.json"
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    tables = defaultdict(lambda: defaultdict(list))
    skipped = set()

    def record(game, number, index, resource, note):
        pokemon_id = form_ids.get((number, index))
        if pokemon_id is None:
            skipped.add((number, index))
            return
        row = {"status": "catch", "pokemonId": pokemon_id,
               "source": UPSTREAM + resource.as_posix(), "note": note}
        if row not in tables[game][number]:
            tables[game][number].append(row)

    wild = [
        (("brilliant-diamond",), "Gen8", "bd", "sinnoh", "フィールドで つかまえる。"),
        (("shining-pearl",), "Gen8", "sp", "sinnoh", "フィールドで つかまえる。"),
        (("brilliant-diamond",), "Gen8", "bd_underground", "sinnoh", "ちかだいどうくつで つかまえる。"),
        (("shining-pearl",), "Gen8", "sp_underground", "sinnoh", "ちかだいどうくつで つかまえる。"),
        (("legends-arceus",), "Gen8", "la", "hisui", "フィールドで つかまえる。"),
        (("legends-za", "legends-za-switch2"), "Gen9", "za", "kalos", "フィールドで つかまえる。"),
        (("mega-dimension", "mega-dimension-switch2"), "Gen9", "hyperspace_za", "kalos", "いじげんで つかまえる。"),
    ]
    for games, generation, key, layout, note in wild:
        resource = RESOURCE / generation / f"encounter_{key}.pkl"
        for number, form in sorted(set(wild_slots((source / resource).read_bytes(), layout))):
            for game in games:
                record(game, number, form, resource, note)
    for region, pair in [("paldea", ("scarlet", "violet")), ("kitakami", ("teal-scarlet", "teal-violet")),
                         ("blueberry", ("indigo-scarlet", "indigo-violet"))]:
        resource = RESOURCE / "Gen9" / f"encounter_gem_{region}.pkl"
        for number, form, *versions in sorted(set(tera_slots((source / resource).read_bytes()))):
            for game, available in zip(pair, versions):
                if available:
                    record(game, number, form, resource, "このソフトの つうじょうの テラレイドで つかまえる。")

    directory = DATA / "availability" / "extra"
    directory.mkdir(parents=True, exist_ok=True)
    for game, table in sorted(tables.items()):
        target = directory / f"{game}.json"
        target.write_text(json.dumps(dict(sorted(table.items())), ensure_ascii=False, separators=(",", ":")) + "\n",
                          encoding="utf-8")
        write_browser_data(target)
        print(game, len(table))
    catalog["additionalEncounterFiles"] = sorted(tables)
    catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    write_browser_data(catalog_path)
    print("Unmapped species/form pairs skipped:", sorted(skipped))


if __name__ == "__main__":
    main()
