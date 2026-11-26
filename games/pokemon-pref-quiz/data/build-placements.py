"""Build and verify the offline, fixed 1,025-species placement dataset."""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import re

from PIL import Image

DATA = Path(__file__).resolve().parent
ROOT = DATA.parents[2]
DEX = ROOT / "pokedex/data"
REGIONS = {"hokkaido-tohoku": "北海道・東北", "kanto": "関東", "chubu": "中部",
           "kinki": "近畿", "chugoku": "中国", "shikoku": "四国", "kyushu": "九州・沖縄"}
FEATURE = "地域の特徴"
ORDER = "図鑑番号順"
EVENT = "特別イベント"


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def prefectures():
    code_and_name = re.compile(r'\{ code: "(\d{2})", name_ja: "([^"]+)"')
    kanto = (ROOT / "assets/data/prefectures/kanto.js").read_text(encoding="utf-8")
    result = {code: {"name": name, "regionKey": "kanto", "region": REGIONS["kanto"]}
              for code, name in code_and_name.findall(kanto)}
    regional_js = (DATA / "regional-maps.js").read_text(encoding="utf-8")
    regional_maps, _ = json.JSONDecoder().raw_decode(regional_js.split("=", 1)[1].lstrip())
    for region, stage in regional_maps.items():
        for pref in stage["prefectures"]:
            assert pref["code"] not in result
            result[pref["code"]] = {"name": pref["name_ja"], "regionKey": region, "region": REGIONS[region]}
    assert sorted(result) == [f"{number:02}" for number in range(1, 48)]
    return dict(sorted(result.items()))


def evolution_root(number, species):
    seen = set()
    while species[number]["parent"]:
        assert number not in seen, f"Evolution cycle at {number}"
        seen.add(number)
        number = species[number]["parent"]
    return number


def distribute(groups, fixed_counts, total):
    """Partition consecutive, ascending families to minimize count imbalance."""
    prefix = [0]
    for group in groups:
        prefix.append(prefix[-1] + len(group))
    county_count = len(fixed_counts)
    states = {0: (0, [])}
    for fixed in fixed_counts:
        options = {}
        for start, (cost, boundaries) in states.items():
            for stop in range(start, len(prefix)):
                count = fixed + prefix[stop] - prefix[start]
                if count > 23:
                    break
                if count < 17:
                    continue
                score = cost + (county_count * count - total) ** 2
                if stop not in options or score < options[stop][0]:
                    options[stop] = (score, boundaries + [stop])
        states = options
    assert len(groups) in states, "Cannot balance these families between 17 and 23 per prefecture"
    boundaries = [0, *states[len(groups)][1]]
    return [groups[start:stop] for start, stop in zip(boundaries, boundaries[1:])]


def verify_images(species, tree_path):
    audit = read_json(DEX / "image-sources.json")
    audited = {row["number"]: row for row in audit["images"] if row["kind"] == "standard"}
    assert set(audited) == set(range(252, 1026))
    tree = read_json(tree_path) if tree_path else None
    if tree:
        assert not tree.get("truncated"), "The artwork tree must be complete"
    blobs = {row["path"]: row["sha"] for row in tree["tree"] if row["type"] == "blob"} if tree else {}
    unverified = []
    for number, entry in species.items():
        name = f"{number:03}.png"
        path = ROOT / "assets/images/pokemon" / name
        with Image.open(path) as picture:
            assert picture.format == "PNG", path
            picture.verify()
        payload = path.read_bytes()
        blob = hashlib.sha1(f"blob {len(payload)}\0".encode() + payload).hexdigest()
        upstream = f'{entry["pokemonId"]}.png'
        if number in audited:
            record = audited[number]
            assert record["status"] == "ready" and record["pokemonId"] == entry["pokemonId"]
            assert record["key"] == name.removesuffix(".png")
            assert record["url"].endswith("/" + upstream) and blob == record["gitBlobSha"], path
        elif tree and blobs.get(upstream) != blob:
            unverified.append(number)
    return unverified


def write_report(pref_names, entries, priorities, image_check):
    by_pref = defaultdict(list)
    for row in entries:
        by_pref[row["prefectureCode"]].append(row)
    events = by_pref[None]
    totals = Counter(row["placementReason"] for row in entries)
    amounts = [len(by_pref[code]) for code in pref_names]
    lines = ["# 都道府県別ポケモン配置一覧", "",
             f"全国図鑑1,025種。通常出現 {sum(amounts)}種（地域の特徴 {totals[FEATURE]}、図鑑番号順 {totals[ORDER]}）、"
             f"特別イベント {len(events)}種。通常出現は1都道府県あたり {min(amounts)}〜{max(amounts)}種です。", "",
             "地域配置はクイズ用です。参考資料は地域との関連性を示します。", "",
             "## 都道府県別の配置数", "",
             "| コード | 都道府県 | 地方 | 地域の特徴 | 図鑑番号順 | 計 |",
             "|---|---|---|---:|---:|---:|"]
    for code, pref in pref_names.items():
        rows = by_pref[code]
        count = sum(row["placementReason"] == FEATURE for row in rows)
        lines.append(f'| {code} | {pref["name"]} | {pref["region"]} | {count} | {len(rows) - count} | {len(rows)} |')
    lines.extend(["", "## 都道府県別のポケモン", ""])
    for code, pref in pref_names.items():
        lines.extend([f'### {code} {pref["name"]}（{len(by_pref[code])}種）', ""])
        if code in priorities:
            priority = priorities[code]
            links = " · ".join(f"[参考資料{i}]({url})" for i, url in enumerate(priority["sources"], 1))
            lines.extend([f'{priority["reason"]} {links}', ""])
        for label in (FEATURE, ORDER):
            rows = [row for row in by_pref[code] if row["placementReason"] == label]
            if rows:
                names = "、".join(f'No.{row["nationalNumber"]:03} {row["name"]}' for row in rows)
                lines.extend([f"**{label}**　{names}", ""])
    lines.extend(["## 特別イベント枠", "",
                  "図鑑で「でんせつ」または「まぼろし」と分類される種です。所属都道府県・地方は未設定です。", ""])
    for row in events:
        lines.append(f'- No.{row["nationalNumber"]:03} {row["name"]}（{row["category"]}）')
    lines.extend(["", "## 検証", "", "図鑑番号001〜1025の一意性、47都道府県の網羅、優先配置、"
                  "全通常出現系統の同一県配置、PNG形式と番号を検証しました。",
                  image_check])
    (DATA / "placement-report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sprite-tree", type=Path, help="Pinned PokéAPI official-artwork directory tree JSON")
    args = parser.parse_args()
    source = read_json(DEX / "pokemon.json")
    species = {row["id"]: row for row in source["pokemon"]}
    assert len(source["pokemon"]) == len(species) == 1025
    assert sorted(species) == list(range(1, 1026))
    pref_names = prefectures()
    roots = {number: evolution_root(number, species) for number in species}
    families = defaultdict(list)
    for number, root in sorted(roots.items()):
        families[root].append(number)
    events = {number for number, row in species.items()
              if {"でんせつ", "まぼろし"}.intersection(row["category"].split("・"))}
    normal_families = {root: [number for number in numbers if number not in events]
                       for root, numbers in families.items() if any(number not in events for number in numbers)}

    priorities = {}
    fixed_roots = {}
    allocation = {}
    for rule in read_json(DATA / "placement-priorities.json"):
        code = rule["prefecture"]
        assert code in pref_names and code not in priorities and rule["sources"]
        priorities[code] = rule
        for anchor in rule["anchors"]:
            assert anchor not in events
            root = roots[anchor]
            assert root not in fixed_roots, f"Priority conflict for evolution family {root}"
            fixed_roots[root] = code
            allocation.update({number: (code, FEATURE) for number in normal_families[root]})
    fixed_counts = Counter(code for code, _ in allocation.values())
    open_families = sorted((members for root, members in normal_families.items() if root not in fixed_roots),
                           key=lambda members: members[0])
    partition = distribute(open_families, [fixed_counts[code] for code in pref_names], len(species) - len(events))
    for code, groups in zip(pref_names, partition):
        for members in groups:
            for number in members:
                assert number not in allocation
                allocation[number] = (code, ORDER)
    assert set(allocation).isdisjoint(events)
    assert set(allocation) | events == set(species)
    assert {code for code, _ in allocation.values()} == set(pref_names)
    assert all(len({allocation[number][0] for number in members}) == 1 for members in normal_families.values())
    assert all(allocation[anchor] == (code, FEATURE) for code, rule in priorities.items() for anchor in rule["anchors"])

    entries = []
    for number in sorted(species):
        code, reason = allocation.get(number, (None, EVENT))
        pref = pref_names.get(code, {})
        entries.append({"nationalNumber": number, "name": species[number]["name"],
                        "prefectureCode": code, "prefecture": pref.get("name"),
                        "regionKey": pref.get("regionKey"), "region": pref.get("region"),
                        "placementReason": reason, "evolutionFamily": roots[number],
                        "evolvesFrom": species[number]["parent"] or None, "category": species[number]["category"],
                        "encounterType": "event" if reason == EVENT else "normal",
                        "image": f"assets/images/pokemon/{number:03}.png"})
    unmatched = verify_images(species, args.sprite_tree)
    image_check = "No.252〜1025は取得時の公式アートのGit blobハッシュと一致しました。"
    if args.sprite_tree:
        image_check += f" No.001〜251は固定版の同番号と {251 - len(unmatched)}/251 枚が一致しました。"
        if unmatched:
            image_check += " バイト列が異なる既存番号は " + "、".join(f"{n:03}" for n in unmatched) + " です。"
    payload = {"schemaVersion": 1, "pokedexSource": "pokedex/data/pokemon.json",
               "imagePathsRelativeTo": "repository-root", "entries": entries}
    (DATA / "pokemon-placements.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    pools = {code: [] for code in pref_names}
    for row in entries:
        if row["encounterType"] == "normal":
            pools[row["prefectureCode"]].append(row["nationalNumber"])
    pool_script = "// Generated by build-placements.py from the fixed placements.\n"
    pool_script += "const PREF_QUIZ_ENCOUNTERS = " + json.dumps(pools, separators=(",", ":")) + ";\n"
    (DATA / "pokemon-encounters.js").write_text(pool_script, encoding="utf-8")
    write_report(pref_names, entries, priorities, image_check)
    print(f"{len(entries)} total; {len(allocation)} normal; {len(events)} event")
    print(f"{sum(fixed_counts.values())} regional-priority species; {len(pref_names)} prefectures")
    print(image_check)


if __name__ == "__main__":
    main()
