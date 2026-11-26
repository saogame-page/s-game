// Add confirmedAdoptedStl only when the owner confirms a successful print and identifies the STL used.
const PRINT_PROJECTS = [
  {
    name: 'コの字棚', size: '幅180 × 高さ200 × 奥行200 mm', status: '印刷成功',
    specs: '天板5 mm、左右の側板は設計厚3 mm。',
    outcome: '印刷成功。天板5 mmで、実物は今回の用途に十分だった。実際に印刷した側板の柄は未確認。',
    estimate: '直前にひし形窓版のスライス結果を確認。見積もり時間・使用量はメモに記載なし。',
    history: '補強版、中空リブ版、側面ひし形窓版、側面ハニカム版のSTLあり。ひし形窓版はスライス確認済みの再印刷候補。',
    candidates: ['u_rack_180x200x200_reinforced.stl', 'u_rack_180x200x200_hollow_ribs.stl', 'u_rack_180x200x200_side_diamonds.stl', 'u_rack_180x200x200_side_honeycomb.stl'],
  },
  {
    name: '波模様の収納ボックス', size: '幅100 × 奥行130 × 高さ66 mm', status: '印刷成功',
    confirmedAdoptedStl: 'Body1_100x130x66_R3_uniform_waves.stl',
    specs: '四隅R3、上のフチに軽い丸み。波は4面とも深さ約0.44 mm、間隔は前後4.70 mm・左右4.77 mm。前後に直径15 mmの取っ手穴を各1個、左右に直径16 mmの穴を各8個（横4個 × 2段）。',
    settings: '再印刷の参考設定。Bambu Lab P2S、ノズル0.4 mm、積層0.28 mm、壁面2層、壁生成器Arachne、充填10%、インフィルと壁面の重なり15%。',
    outcome: '2026年11月26日に実物の印刷成功を確認。実際に使用したフィラメントと所要時間は未確認。',
    estimate: '標準PLA設定で3時間18分・73.85 g。PLA Silk設定では見積もり時間が延びた。',
    history: '角の処理、溝の位置合わせ、縁の調整などの候補あり。均等な波模様のSTLを再印刷用として確認。',
    candidates: ['Body1_100x130x66_R3_even_flutes.stl', 'Body1_100x130x66_R3_matched_flutes.stl', 'Body1_100x130x66_R3_clean_corners.stl', 'Body1_100x130x66_R3_soft_rim.stl'],
  },
  {
    name: 'モンコレ棚（SKÅDIS・小型）', size: '50 mm仕様（設計名）', status: '印刷結果未確認',
    history: '試作版、フックを隠した版、軽量リブと5.5 mmのフックすき間を記した版のSTLあり。',
    candidates: ['moncolle_skadis_shelf_50mm_trial.stl', 'moncolle_skadis_shelf_50mm_revised_hidden_hooks_honeycomb.stl', 'moncolle_skadis_shelf_50mm_light_ribs_hook_gap5p5.stl'],
  },
  {
    name: 'モンコレ棚（SKÅDIS・5フック）', size: '200 × 110 mm（設計名）', status: '印刷結果未確認',
    history: '5フック版と、65 mmの補強をファイル名に記した派生版のSTLあり。',
    candidates: ['moncolle_skadis_200x110_five_hooks.stl', 'moncolle_skadis_200x110_5hooks_verified_profile_65mm_ribs.stl', 'moncolle_skadis_200x110_5hooks_5honeycomb_braces_65mm.stl'],
  },
  {
    name: 'おままごと フライパン', size: '120 mm仕様（設計名）', status: '印刷結果未確認',
    history: '取っ手の丸み、内側の曲面、縁の形状を調整した複数のSTLあり。',
    candidates: ['omamagoto_frying_pan_120mm_rounded_fixed.stl', 'omamagoto_frying_pan_120mm_rim_grip_v2.stl', 'omamagoto_frying_pan_120mm_inner_curve_thinner_v4.stl'],
  },
  {
    name: 'おままごと スプーン・フォーク', size: '140 mm仕様（設計名）', status: '印刷結果未確認',
    history: '両方ともファイル名に v6_approved とある。実際の造形成功と採用版は未確認。',
    candidates: ['omamagoto_spoon_140mm_v6_approved.stl', 'omamagoto_fork_140mm_v6_approved.stl'],
  },
  {
    name: 'LEGO互換 1×1 パーツ', size: '1×1・19.2 mm仕様（設計名）', status: '試作データあり',
    history: '角形の底面寸法4.8、4.9、5.0、5.15 mmの試作候補あり。はめ合いの結果は未確認。',
    candidates: ['lego_1x1_19p2_square_4p9_and_4p8_two_test.stl', 'lego_1x1_19p2_square_bottom_4p9_tighter.stl', 'lego_1x1_19p2_square_bottom_5p0.stl', 'lego_1x1_19p2_square_bottom_5p15.stl'],
  },
  {
    name: 'LEGO互換 ミニフィグ棚（SKÅDIS）', size: '20 mm表記（設計名）', status: '試作データあり',
    history: '3段棚の中空フック試作と、スタッド径を4.8、4.9、5.0 mmに変えた比較版のSTLあり。',
    candidates: ['lego_skadis_three_tier_20mm_test_hollow_hook.stl', 'lego_skadis_3tier_20mm_studs_front4p8_mid4p9_back5p0.stl'],
  },
];
