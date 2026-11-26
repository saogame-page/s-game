"""Summarize the effective browser search data for each software edition."""
from functools import cache
import json

from browser_data import ROOT

DATA = ROOT / "data"


def load(path):
    return json.loads((DATA / path).read_text(encoding="utf-8"))


catalog = load("games.json")
games = {game["id"]: game for game in catalog["games"]}
manual = load("availability/verified.json")
pokemon = load("pokemon.json")["pokemon"]
form_ids = {str(entry["id"]): {entry["pokemonId"], *(form["pokemonId"] for form in entry["forms"])}
            for entry in pokemon}
total_forms = sum(map(len, form_ids.values()))


@cache
def registrations(game_id):
    game = games[game_id]
    edition = game.get("sameContentAs", game_id)
    tables = [manual.get(game_id, {})]
    if edition in catalog["encounterFiles"]:
        tables.append(load(f"availability/{edition}.json"))
    for lookup in dict.fromkeys((edition, game_id)):
        if lookup in catalog.get("additionalEncounterFiles", []):
            tables.append(load(f"availability/extra/{lookup}.json"))
    tables.extend(registrations(option["id"]) for option in games.values() if option.get("dlc") == game_id)
    result = {}
    for table in tables:
        for number, records in table.items():
            result.setdefault(number, []).extend(records)
    return result


lines = [
    "# ソフト別の登場情報登録状況", "",
    "1作品につき全国図鑑1,025種を集計しています。登録済みは根拠付きの記録が1件以上ある種の数です。",
    f"フォーム集計の母数は通常の姿・登録済みメガシンカ・リージョンフォームの計{total_forms:,}件です。",
    "同じ種・フォームの複数経路は1件と数えます。本編には対応DLCの情報も含めます。",
    "集計対象外の別フォームに限った記録は種の集計に含まれます。未確認は記録のない組み合わせです。", "",
    "| ソフト | ゲーム機 | 登録済み（種） | 未確認（種） | 登録済み（フォーム） | 未確認（フォーム） |",
    "|---|---|---:|---:|---:|---:|",
]
sums = [0, 0, 0, 0]
for game in catalog["games"]:
    table = registrations(game["id"])
    form_count = sum(len({row.get("pokemonId") for row in rows} & form_ids[number])
                     for number, rows in table.items())
    counts = [len(table), len(pokemon) - len(table), form_count, total_forms - form_count]
    sums = [total + count for total, count in zip(sums, counts)]
    platform = catalog["platforms"][game["platform"]]
    lines.append(f"| {game['name']} | {platform} | " + " | ".join(f"{count:,}" for count in counts) + " |")
lines.append("| **合計** | | " + " | ".join(f"**{count:,}**" for count in sums) + " |")
lines.extend(["", "再集計するにはリポジトリのルートで `python pokedex/tools/report-availability.py` を実行します。"])
(ROOT / "availability-report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
