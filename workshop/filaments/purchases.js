const FILAMENT_PURCHASES = [
  ['PLA Basic','ホットピンク','10204','2026-10-25',true],
  ['PLA Basic','パンプキンオレンジ','10301','2026-10-25',false],
  ['PLA Basic','ジェードホワイト','10100','2026-10-25',false],
  ['PLA Basic','イエロー','10400','2026-11-18',true],
  ['PLA Matte','マットラテブラウン','11800','2026-10-25',true],
  ['PLA Matte','マットリラキューパープル','11700','2026-10-25',true],
  ['PLA Matte','マットプラム','11204','2026-11-18',false],
  ['PLA Matte','マットマリンブルー','11600','2026-11-18',false],
  ['PLA Matte','マットアイボリーホワイト','11100','2026-11-18',true],
  ['PLA Silk+','ホワイト','13110','2026-10-25',true],
  ['PLA Silk+','ベビーブルー','13603','2026-10-25',true],
  ['PLA Silk+','ゴールド','13405','2026-10-25',true],
  ['PLA Silk+','ピンク','13207','2026-11-18',true],
  ['PLA Silk+','シルバー','13109','2026-11-18',true],
  ['PLA Pure','ベイビーブルー','17600','2026-11-18',true],
  ['PLA Pure','ミルキーピンク','17200','2026-11-18',true],
  ['PLA Pure','ピュアホワイト','17100','2026-11-18',true],
].map(([name, color, code, date, spool]) => ({
  name, color, code, date, spool, maker: 'Bambu Lab', material: 'PLA', weight: 1, count: 1,
})).concat([
  {name: 'PETGベーシック', color: 'ブラック', maker: 'Bambu Lab', material: 'PETG', date: '2026-11-18', count: 1},
  {name: 'PETG半透明', color: 'ピンク', maker: 'Bambu Lab', material: 'PETG', date: '2026-11-18', count: 1},
]);
