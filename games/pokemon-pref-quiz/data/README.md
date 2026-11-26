# 全国ステージの地図と出題データ

関東7都県は従来の `assets/data/prefectures/kanto.js` を参照します。他の40道府県は [amCharts japanLow 4.1.31](https://unpkg.com/@amcharts/amcharts4-geodata@4.1.31/japanLow.js) の行政境界を元に、地方ごとの簡易正距円筒図法でSVGパスへ変換しています。元データのポリゴンを維持し、座標はSVG用に丸めています。簡略化済みの地図なので、細かい海岸線やすべての小島を表す用途には向きません。沖縄は島々を見やすい縮尺で別枠に表示します。

地図データ © amCharts / Antanas Marcelionis。[配布元](https://github.com/amcharts/amcharts4-geodata)と[同梱のライセンス原文](AMCHARTS-LICENSE.txt)を参照してください。ゲームにはクレジットリンクを表示し、地図データはローカルファイルから読み込みます。

再生成は `python games/pokemon-pref-quiz/data/build-maps.py <japanLow.jsのローカルパス>` です。

`regional-stages.js` は地方設定です。`pokemon-encounters.js` の通常出現候補から、問題を表示する時点で1種を選びます。未捕獲が残っていればそちらを優先し、全種捕獲済みの県では前回の捕獲種を除いた候補から選びます。旧データに前回捕獲の欄がない場合は、捕獲リストの末尾を使います。

進捗は既存の `sgame.pref-quiz.progress.v1` に保存します。地方ごとの `cleared`、`captures[県コード]`（重複のない図鑑番号一覧）、連続出現を避けるための `lastCaptured[県コード]` を使います。旧 `captureDetails` は県と図鑑番号を `captures` に引き継いでから除去します。`PREF_CAPTURE_PROGRESS.totals(進捗)` は県別・地方別・全国の種類数を計算し、集計単位ごとに同じ図鑑番号を1種として数えます。種類数は保存しません。

## 全国図鑑の固定配置データ

- [pokemon-placements.json](pokemon-placements.json) は全国図鑑No.001〜1025の固定割り当てです。同じ生成処理が [pokemon-encounters.js](pokemon-encounters.js) に通常出現番号だけを書き出します。クイズはこれをローカルスクリプトとして読み込みます。
- [placement-priorities.json](placement-priorities.json) は優先配置の基点、理由、参考資料です。基点の通常出現の進化系統全体を同じ県に置きます。例としてガーディは今回の指定に沿って秋田県に置いています。
- [placement-report.md](placement-report.md) で47都道府県の配置数、ポケモン名、特別イベント枠を確認できます。伝説・幻のイベント枠は今後のイベント設計に備え、都道府県と地方を未設定にしています。

残りの通常出現は各進化系統に含まれる最小の図鑑番号で並べ、都道府県コード順に連続したグループを配分します。県ごとの合計をできるだけ均等にする位置で区切るため、後から進化したポケモンの番号は隣の県の番号より大きくなることがあります。各レコードの `evolutionFamily` は進化系統の起点の全国図鑑番号、`evolvesFrom` は直接の進化前です。画像は既存PNGへのリポジトリルートからの相対パスです。

Pillowを用意し、`python games/pokemon-pref-quiz/data/build-placements.py` でデータを再生成できます。全PNGを検証し、No.252〜1025は既存の取得記録とハッシュを照合します。No.001〜251も出典と照合する場合は、`--sprite-tree` に [固定版の official-artwork ディレクトリの Git Trees JSON](https://api.github.com/repos/PokeAPI/sprites/git/trees/a8a8f6e6e36c83ca4538b5a95257ead5d02a7a8f) を指定します。
