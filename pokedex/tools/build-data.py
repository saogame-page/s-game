"""Build the local Pokédex from the pinned PokéAPI repository checkout."""
import csv
import json
import re
import shutil
import sys
from pathlib import Path
from browser_data import write_browser_data

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(sys.argv[1])
CSV = SOURCE / "data/v2/csv"
DATA = ROOT / "data"
REVISION = "de6760be38b60a3024f1d9054330ff265f0dc619"
UPSTREAM = f"https://github.com/PokeAPI/pokeapi/tree/{REVISION}/data/v2/csv"


def read(name):
    with (CSV / f"{name}.csv").open(encoding="utf-8-sig", newline="") as file:
        return list(csv.DictReader(file))


def japanese(file, key, value="name"):
    return {int(row[key]): row[value] for row in read(file)
            if row["local_language_id"] in ("1", "11") and row[value]}


def write(name, data):
    path = DATA / f"{name}.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n",
                    encoding="utf-8")
    write_browser_data(path)


names = japanese("pokemon_species_names", "pokemon_species_id")
types = japanese("type_names", "type_id")
regions = japanese("region_names", "region_id")
form_names = japanese("pokemon_form_names", "pokemon_form_id", "form_name")
items = japanese("item_names", "item_id")
moves = japanese("move_names", "move_id")
locations = japanese("location_names", "location_id")
group_names = {int(row["id"]): row["identifier"] for row in read("version_groups")}
group_generations = {int(row["id"]): int(row["generation_id"]) for row in read("version_groups")}
species = {}
for row in read("pokemon_species"):
    number = int(row["id"])
    if not 1 <= number <= 1025:
        continue
    generation = int(row["generation_id"])
    origin = [1, 2, 3, 4, 5, 6, 7, 8, 10][generation - 1]
    if 899 <= number <= 905:
        origin = 9  # Hisui, introduced in Legends: Arceus
    if number in (1011, 1012, 1013, 1014, 1015, 1016, 1017, 1025):
        origin = 11  # Overridden with Kitakami label below
    if number in (808, 809):
        origin = None  # Neither species debuted in a named in-game region.
    category = next((label for key, label in [
        ("is_mythical", "まぼろし"), ("is_legendary", "でんせつ"), ("is_baby", "ベイビィ")
    ] if row[key] == "1"), "ふつう")
    if number in {*range(793, 800), 803, 804, 805, 806}:
        category = "ウルトラビースト"
    if number in {*range(984, 996), 1005, 1006, 1007, 1008, 1009, 1010, 1020, 1021, 1022, 1023}:
        category = "パラドックス"
    if number in (1007, 1008):
        category = "でんせつ・パラドックス"
    species[number] = dict(id=number, name=names[number], generation=generation,
                           region="キタカミ" if origin == 11 else regions.get(origin),
                           category=category, parent=int(row["evolves_from_species_id"] or 0),
                           forms=[])

pokemon = {int(r["id"]): r for r in read("pokemon")}
pokemon_types = {}
form_types = {}
for table, key, target in [("pokemon_types", "pokemon_id", pokemon_types),
                           ("pokemon_form_types", "pokemon_form_id", form_types)]:
    for row in sorted(read(table), key=lambda item: int(item["slot"])):
        target.setdefault(int(row[key]), []).append(int(row["type_id"]))

forms = read("pokemon_forms")
form_labels = {int(row["id"]): form_names.get(int(row["id"])) or row["identifier"] for row in forms}
regional = {"alola": "アローラのすがた", "galar": "ガラルのすがた",
            "hisui": "ヒスイのすがた", "paldea": "パルデアのすがた"}
for form in forms:
    pokemon_id, form_id = int(form["pokemon_id"]), int(form["id"])
    entry = species.get(int(pokemon[pokemon_id]["species_id"]))
    if not entry:
        continue
    if pokemon[pokemon_id]["is_default"] == "1" and form["is_default"] == "1":
        entry["types"] = form_types.get(form_id, pokemon_types[pokemon_id])
        entry["defaultForm"] = form_id
        entry["pokemonId"] = pokemon_id
        form_labels[form_id] = entry["name"]
        continue
    tag = form["form_identifier"]
    area = regional.get(tag.split("-")[0]) if tag != "alola-cap" else None
    if not area and form["is_mega"] != "1":
        continue
    fallback = area or "メガシンカ"
    if tag in ("mega-x", "mega-y", "mega-z"):
        fallback += tag[-1].upper()
    name = form_names.get(form_id) or fallback
    if name == area and tag in ("paldea-combat-breed", "paldea-blaze-breed", "paldea-aqua-breed"):
        name += {"paldea-combat-breed": "（コンバット）", "paldea-blaze-breed": "（ブレイズ）",
                 "paldea-aqua-breed": "（ウォーター）"}[tag]
    form_labels[form_id] = name
    entry["forms"].append(dict(id=form_id, pokemonId=pokemon_id, name=name, key=tag,
                               generation=group_generations[int(form["introduced_in_version_group_id"] or 0)],
                               kind="mega" if form["is_mega"] == "1" else "regional",
                               types=form_types.get(form_id, pokemon_types[pokemon_id])))

triggers = ["", "レベルアップ", "つうしんこうかん", "どうぐをつかう", "とくべつなしんか",
            "そのばでまわる", "あくのとうで かけじくをみる", "みずのとうで かけじくをみる",
            "1かいのバトルで きゅうしょに3かいあてる", "ダメージをうけて とくべつなばしょへ",
            "バトルちゅうにレベルアップ", "はやわざをつかう", "ちからわざをつかう",
            "はんどうダメージをうける", "わざをつかう", "とくべつなキリキザンを3ひきたおす",
            "コレクレーのコインを999まいあつめる", "メルタンのアメを400こつかう",
            "とくべつなしんか"]
detailed = {4: "ツチニンがしんかするとき、てもちにあきとモンスターボールがあるとあらわれる"}
evolutions = {}
for row in read("pokemon_evolution"):
    number = int(row["evolved_species_id"])
    if number not in species:
        continue
    trigger = int(row["evolution_trigger_id"])
    conditions = [detailed.get(trigger, triggers[trigger])]
    if row["minimum_level"]:
        conditions.append(f'レベル {row["minimum_level"]} いじょう')
    for key, labels, template in [
        ("trigger_item_id", items, "{}をつかう"), ("held_item_id", items, "{}をもたせる"),
        ("known_move_id", moves, "{}をおぼえている"), ("used_move_id", moves, "{}をつかう"),
        ("known_move_type_id", types, "{}タイプのわざをおぼえている"),
        ("party_species_id", names, "{}がてもちにいる"), ("party_type_id", types, "{}タイプがてもちにいる"),
        ("trade_species_id", names, "{}とこうかんする"), ("location_id", locations, "{}で"),
        ("required_pokemon_form_id", form_labels, "{}から"), ("evolved_pokemon_form_id", form_labels, "{}になる"),
        ("region_id", regions, "{}で"),
    ]:
        if row[key]:
            conditions.append(template.format(labels.get(int(row[key]), "くわしい条件をかくにん中")))
    for key, label in [("minimum_happiness", "なかよし"), ("minimum_affection", "なかよし"),
                       ("minimum_beauty", "うつくしさ"), ("minimum_steps", "あるいた歩数"),
                       ("minimum_damage_taken", "うけたダメージ"), ("minimum_move_count", "わざをつかった回数")]:
        if row[key]:
            conditions.append(f'{label} {row[key]} いじょう')
    for key, label in [("needs_overworld_rain", "あめのとき"), ("turn_upside_down", "ゲーム機をさかさにする"),
                       ("needs_multiplayer", "マルチプレイ中"), ("near_special_rock", "とくべつないわの近く")]:
        if row[key] == "1":
            conditions.append(label)
    if row["time_of_day"]:
        conditions.append({"day": "ひる", "night": "よる", "dusk": "ゆうがた", "morning": "あさ"}.get(
            row["time_of_day"], "じかんの条件をかくにん中"))
    if row["gender_id"]:
        conditions.append({"1": "メス", "2": "オス"}.get(row["gender_id"], "性別の条件をかくにん中"))
    if row["relative_physical_stats"]:
        conditions.append({"-1": "こうげき ＜ ぼうぎょ", "0": "こうげき ＝ ぼうぎょ",
                           "1": "こうげき ＞ ぼうぎょ"}[row["relative_physical_stats"]])
    if row["condition_expression"] or row["nature_bitmask"] or row["percentage_chance"]:
        conditions.append("このすがたのくわしい条件はかくにん中")
    record = {"group": group_names[int(row["version_group_id"])], "conditions": conditions}
    if row["required_pokemon_form_id"]:
        record["fromForm"] = int(row["required_pokemon_form_id"])
    if row["evolved_pokemon_form_id"]:
        record["toForm"] = int(row["evolved_pokemon_form_id"])
    if record not in evolutions.setdefault(number, []):
        evolutions[number].append(record)

chart = {}
for row in read("type_efficacy"):
    attack, defend = int(row["damage_type_id"]), int(row["target_type_id"])
    if attack in range(1, 19) and defend in range(1, 19):
        chart.setdefault(attack, {})[defend] = int(row["damage_factor"])

assert list(species) == list(range(1, 1026))
assert all(entry["types"] and (not entry["parent"] or entry["parent"] in species)
           for entry in species.values())
assert len(chart) == 18 and all(len(row) == 18 for row in chart.values())
write("pokemon", dict(source=UPSTREAM, pokemon=list(species.values()), evolutions=evolutions,
                      typeNames={key: types[key] for key in range(1, 19)}, chart=chart))
shutil.copyfile(SOURCE / "LICENSE.md", DATA / "POKEAPI-LICENSE.txt")

catalog = json.loads((DATA / "games.json").read_text(encoding="utf-8"))
version_ids = {int(version): game for game in catalog["games"] for version in game.get("versions", [])}
slots = {int(row["id"]): int(row["encounter_method_id"]) for row in read("encounter_slots")}
methods = {int(row["id"]): row["identifier"] for row in read("encounter_methods")}
wild = {"walk", "old-rod", "good-rod", "super-rod", "surf", "rock-smash", "headbutt",
        "dark-grass", "grass-spots", "cave-spots", "bridge-spots", "super-rod-spots",
        "surf-spots", "yellow-flowers", "purple-flowers", "red-flowers", "rough-terrain",
        "headbutt-low", "headbutt-normal", "headbutt-high", "seaweed", "roaming-grass", "roaming-water",
        "sos", "horde", "snag", "snag-rematch", "pokespot", "hidden-grotto", "honey-tree", "overworld"}
availability = {game["id"]: {} for game in catalog["games"] if game.get("versions")}
for row in read("encounters"):
    game = version_ids.get(int(row["version_id"]))
    if not game:
        continue
    pokemon_id = int(row["pokemon_id"])
    entry = species.get(int(pokemon[pokemon_id]["species_id"]))
    if not entry:
        continue
    method = methods[slots[int(row["encounter_slot_id"])]]
    if method not in wild | {"gift", "gift-egg", "npc-trade"}:
        continue
    records = availability[game["id"]].setdefault(entry["id"], [])
    record = {"status": "catch" if method in wild else "obtain", "pokemonId": pokemon_id,
              "method": "catch" if method in wild else "npc" if method == "npc-trade" else "gift",
              "source": f"{UPSTREAM}/encounters.csv"}
    if game.get("dlc"):
        record["requiresDlc"] = True
    if record not in records:
        records.append(record)

catalog["encounterFiles"] = sorted(game for game, entries in availability.items() if entries)
write("games", catalog)
for game, entries in availability.items():
    if entries:
        write(f"availability/{game}", entries)
