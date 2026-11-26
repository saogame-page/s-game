"""Convert the pinned amCharts japanLow source to offline regional SVG paths."""
import json
import math
import sys
from pathlib import Path

NAMES = (
    "北海道:ほっかいどう 青森県:あおもりけん 岩手県:いわてけん 宮城県:みやぎけん "
    "秋田県:あきたけん 山形県:やまがたけん 福島県:ふくしまけん 茨城県:いばらきけん "
    "栃木県:とちぎけん 群馬県:ぐんまけん 埼玉県:さいたまけん 千葉県:ちばけん 東京都:とうきょうと "
    "神奈川県:かながわけん 新潟県:にいがたけん 富山県:とやまけん 石川県:いしかわけん "
    "福井県:ふくいけん 山梨県:やまなしけん 長野県:ながのけん 岐阜県:ぎふけん "
    "静岡県:しずおかけん 愛知県:あいちけん 三重県:みえけん 滋賀県:しがけん "
    "京都府:きょうとふ 大阪府:おおさかふ 兵庫県:ひょうごけん 奈良県:ならけん "
    "和歌山県:わかやまけん 鳥取県:とっとりけん 島根県:しまねけん 岡山県:おかやまけん "
    "広島県:ひろしまけん 山口県:やまぐちけん 徳島県:とくしまけん 香川県:かがわけん "
    "愛媛県:えひめけん 高知県:こうちけん 福岡県:ふくおかけん 佐賀県:さがけん "
    "長崎県:ながさきけん 熊本県:くまもとけん 大分県:おおいたけん 宮崎県:みやざきけん "
    "鹿児島県:かごしまけん 沖縄県:おきなわけん"
).split()
REGIONS = {"hokkaido-tohoku": (1, 7), "chubu": (15, 23), "kinki": (24, 30),
           "chugoku": (31, 35), "shikoku": (36, 39), "kyushu": (40, 47)}


def projector(polygons, width, height, top=0):
    points = [point for polygon in polygons for ring in polygon for point in ring]
    left, right = min(p[0] for p in points), max(p[0] for p in points)
    bottom, ceiling = min(p[1] for p in points), max(p[1] for p in points)
    cosine = math.cos(math.radians((bottom + ceiling) / 2))
    scale = min((width - 80) / ((right - left) * cosine), (height - 80) / (ceiling - bottom))
    actual_height = round((ceiling - bottom) * scale + 80)

    def project(point):
        lon, lat = point
        return (round(width / 2 + (lon - (left + right) / 2) * cosine * scale, 1),
                round(top + 40 + (ceiling - lat) * scale, 1))

    return project, actual_height


def ring_distance(x, y, ring):
    inside = False
    distance = math.inf
    for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1]):
        if (ay > y) != (by > y) and x < ax + (bx - ax) * (y - ay) / (by - ay):
            inside = not inside
        dx, dy = bx - ax, by - ay
        if dx or dy:
            fraction = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
            distance = min(distance, math.hypot(x - ax - fraction * dx, y - ay - fraction * dy))
    return distance if inside else -distance


def label_point(polygons):
    def area(ring):
        return abs(sum(ax * by - bx * ay for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1])))

    exterior, *holes = max(polygons, key=lambda polygon: area(polygon[0]))
    left, right = min(x for x, _ in exterior), max(x for x, _ in exterior)
    top, bottom = min(y for _, y in exterior), max(y for _, y in exterior)
    candidates = ((left + (right - left) * i / 26, top + (bottom - top) * j / 26)
                  for i in range(1, 26) for j in range(1, 26))

    def score(point):
        x, y = point
        return min([ring_distance(x, y, exterior), *(-ring_distance(x, y, hole) for hole in holes)])

    point = max(candidates, key=score)
    assert score(point) > 0
    return [round(value, 1) for value in point], score(point) < 29


def shape(number, polygons, project):
    rings = [[[project(point) for point in ring] for ring in polygon] for polygon in polygons]
    anchor, small = label_point(rings)
    name, reading = NAMES[number - 1].split(":")
    commands = ["M" + "L".join(f"{x:g},{y:g}" for x, y in ring) + "Z"
                for polygon in rings for ring in polygon]
    return dict(code=f"{number:02}", name_ja=name, name_hiragana=reading,
                d="".join(commands), anchor=anchor, small=small)


source = Path(sys.argv[1]).read_text(encoding="utf-8-sig")
data, _ = json.JSONDecoder().raw_decode(source[source.index("=") + 1:].lstrip())
features = {}
for entry in data["features"]:
    geometry = entry["geometry"]
    features[int(entry["id"][3:])] = ([geometry["coordinates"]] if geometry["type"] == "Polygon"
                                      else geometry["coordinates"])
assert set(features) == set(range(1, 48))

stages = {}
for region, (start, end) in REGIONS.items():
    main = range(start, min(end, 46) + 1)
    project, height = projector([polygon for code in main for polygon in features[code]], 750, 820)
    prefectures = [shape(number, features[number], project) for number in main]
    stage = {"prefectures": prefectures}
    if end == 47:
        # Present the entire Okinawa island chain as a separately scaled inset.
        inset, inset_height = projector(features[47], 530, 270, height + 16)
        prefectures.append(shape(47, features[47], inset))
        stage["inset"] = [18, height, 510, inset_height + 19]
        height += inset_height + 24
    stage["viewBox"] = f"0 0 750 {height}"
    stages[region] = stage

target = Path(__file__).with_name("regional-maps.js")
target.write_text("// Generated from amCharts japanLow 4.1.31. See README.md.\n"
                  + "const PREF_QUIZ_REGIONAL_MAPS = "
                  + json.dumps(stages, ensure_ascii=False, separators=(",", ":")) + ";\n",
                  encoding="utf-8")
