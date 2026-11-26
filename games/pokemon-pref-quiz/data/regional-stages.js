const PREF_QUIZ_STAGES = [
  {key: "kanto", label: "関東", reading: "かんとう", map: PREFECTURE_SHAPES_KANTO},
  {key: "hokkaido-tohoku", label: "北海道・東北", reading: "ほっかいどう・とうほく"},
  {key: "chubu", label: "中部", reading: "ちゅうぶ"},
  {key: "kinki", label: "近畿", reading: "きんき"},
  {key: "chugoku", label: "中国", reading: "ちゅうごく"},
  {key: "shikoku", label: "四国", reading: "しこく"},
  {key: "kyushu", label: "九州・沖縄", reading: "きゅうしゅう・おきなわ"},
].map(stage => ({...stage, map: stage.map ?? PREF_QUIZ_REGIONAL_MAPS[stage.key]}));

// Temporary test candidates. Keys are JIS prefecture codes and values are National Pokédex numbers.
const PREF_QUIZ_TEST_CANDIDATES = {
  "01": [4], "02": [16], "03": [19], "04": [23], "05": [27], "06": [29], "07": [32],
  "15": [35], "16": [37], "17": [39], "18": [41], "19": [43], "20": [46],
  "21": [48], "22": [50], "23": [52], "24": [54], "25": [56], "26": [58],
  "27": [60], "28": [63], "29": [66], "30": [69], "31": [72], "32": [74],
  "33": [77], "34": [79], "35": [81], "36": [84], "37": [86], "38": [88],
  "39": [90], "40": [92], "41": [95], "42": [96], "43": [98], "44": [100],
  "45": [102], "46": [104], "47": [108],
};
