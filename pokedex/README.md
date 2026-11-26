# 全国ポケモン図鑑

`pokedex/index.html` をブラウザで直接開くか、S-GAMEのルートを静的HTTPサーバーで開いて `/pokedex/` にアクセスします。例として、リポジトリのルートで `python -m http.server 8767 --bind 127.0.0.1` を実行し、`http://127.0.0.1:8767/pokedex/` を開きます。iPhone・iPadでは、信頼できるローカルネットワーク内のプレビューまたはWebサイトをブラウザで開きます。

編集元はJSONです。ブラウザは同じ内容を生成済みのクラシックJavaScriptから読み込みます。JSONを手で更新した場合は `python pokedex/tools/browser_data.py` を実行して隣のJSも更新してください。基本データ生成・画像変換ツールは対応するJSも生成します。

## データと確認状況

- 基本データは [PokéAPI の固定版 CSV](https://github.com/PokeAPI/pokeapi/tree/de6760be38b60a3024f1d9054330ff265f0dc619/data/v2/csv) から2026年11月24日に生成。全国図鑑 No.001〜1025の連続性・タイプ表・進化参照を生成時に検査します。ライセンスは `data/POKEAPI-LICENSE.txt` に収録しています。基本データ全件の公式資料との個別照合は未実施です。
- タイプ相性は現行の18タイプで、重複タイプの相性は掛け合わせます。特性・わざ固有の例外や旧作のタイプ表は対象外です。地方は初登場世代と舞台を基準とし、ヒスイ、キタカミなどを補正しています。進化条件はバージョングループ単位で、原典の特殊な条件式の一部は「かくにん中」と表示します。
- ソフト台帳の出典は [ポケットモンスターオフィシャルサイトのゲーム一覧](https://www.pokemon.co.jp/game/) と各作品の公式情報です。台帳は日本の本編・主要関連作とDLCを中心とした初期版です。
- `data/availability/<ソフトID>.json` は固定版の `encounters.csv` に肯定的な出現記録があるものから、判別できる捕獲・贈り物・ゲーム内NPC交換のみを生成しています。各作品の全入手経路の網羅や個別の公式照合は未実施です。ふつうの捕獲と区別が難しいイベント・特殊レイドなどは自動追加の対象から外しています。
- `data/availability/verified.json` は公式発表で個別に確認した記録です。ポケモン番号ごとに `status`、必要に応じて `pokemonId`（PokéAPIの個体データID）、`note`、根拠の `source`、確認日 `checked` を記録します。同じポケモンに複数の記録を持てます。
- `data/availability/extra/` は [PKHeXの固定版の出現テーブル](https://github.com/kwsch/PKHeX/tree/a5311f9f55a84376fd2e2499b25d9fb9640d9f2d/PKHeX.Core/Resources/legality/wild) に基づきます。BD/SP、LEGENDS アルセウス、LEGENDS Z-AとM次元ラッシュのフィールド捕獲、スカーレット・バイオレットとDLCの通常テラレイドを収録しています。通常テラレイドでは、各版でホストできる枠を登録しています。版共通の野生テーブルから版ごとの出現を推定する処理はありません。色や模様など今回の表示対象外のフォーム、対応を特定できないフォーム、配信レイドは自動取り込みの対象外です。再生成は `python pokedex/tools/import-encounters.py <固定コミットの展開先>` です。
- 移植・再発売版には、公式資料で対応を確認できた元の版の捕獲・ゲーム内入手の記録を参照させています。版固有のイベントは版ごとに明示します。各ソフトの登録済み件数・未確認件数は [ソフト別集計](availability-report.md) にまとめています。
- `status` は `catch`（捕獲）、`obtain`（進化・受け取りなど）、`trade`（プレイヤー間の通信交換）、`transfer`（他ソフトから転送）、`dlc`（DLCで入手）、`event`（期間限定）、`unavailable`（登場するが仲間にできない）、`absent`（登場しない）です。既知の経路がDLCを要する場合は `requiresDlc` も併記できます。DLCのデータは対応する本編にも表示します。データの欠落は未確認です。`absent` と `unavailable` は、状態を明記した根拠が得られたときにだけ登録します。
- 登場が確認でき、仲間にできるかが未確認の場合は `present` を使います。検索では同じフォームの現行タイプ、初登場世代、選択したソフトの記録を照合します。ソフトを選んだ検索結果には、フォームIDまで一致した記録を使います。

データ更新には、固定版のPokéAPIリポジトリを用意し、リポジトリのルートから `python pokedex/tools/build-data.py <PokéAPIの展開先>` を実行します。公開用データを別バージョンに更新するときは、スクリプトの固定コミットと根拠URLも更新します。

## 画像

| 範囲 | 出典と確認状況 |
|---|---|
| No.001〜251 | S-GAMEの既存PNG。既存の取得手順は [PokéAPI Sprites](https://github.com/PokeAPI/sprites) を出典とし、家庭内・個人利用を前提としています。ローカルプレビューに再利用し、元画像には手を加えていません。 |
| No.252〜1025、メガシンカ、リージョンフォーム | [PokéAPI Sprites の固定版 official-artwork](https://github.com/PokeAPI/sprites/tree/c0542f7c51215d9672439012838c99f520596cbd/sprites/pokemon/other/official-artwork) の透過PNGを家庭内利用向けに取得し、ローカルのWebPに変換します。 |

2026年11月25日に利用条件を確認しました。[PokéAPI Sprites の利用条件](https://github.com/PokeAPI/sprites/blob/c0542f7c51215d9672439012838c99f520596cbd/LICENCE.txt) はリポジトリにCC0を掲げると同時に、画像の著作権は The Pokémon Company にあると明記しています。権利者から公開サイトでの画像配信・WebP加工・再配布を認める許諾は確認できていません。[文化庁の私的使用の説明](https://www.bunka.go.jp/seisaku/chosakuken/seidokaisetsu/seminar/2025/pdf/94270801_01.pdf) を参照し、今回の保存は家庭内利用を前提としています。[ポケモン公式サイトの利用条件](https://www.pokemon.co.jp/rules/) にも掲載データの複製・配布等の制限があります。画像付きで公開する場合は、既存のNo.001〜251を含め、利用範囲を示して権利者に許諾を確認するか、公開と加工の許可が確認できる素材を用意してください。

Pillowを使い、`python pokedex/tools/prepare-images.py` で既存PNGから一覧180px・詳細420pxのローカルWebPを作ります。追加素材は利用条件と出典を記録してから、`252.png` や `form-10134.png` の名前で別のフォルダに用意し、同じコマンドの最後にそのフォルダのパスを指定します。画像ファイルとマニフェストの生成先は `pokedex/images/` です。生成物はローカル用途としてGitの対象から除外されています。

追加分の再取得には `tools/fetch-artwork.py` を使えます。引数は固定コミット、GitHub Git Trees APIで取得したその版の `official-artwork` ディレクトリの非再帰JSON、ローカルの取得先フォルダの順です。通常の姿は図鑑データの `pokemonId`、追加フォームはフォームの `pokemonId` から取得先を決め、保存時は画面側の図鑑番号・フォームIDに変換します。PNGのGit blobハッシュ、透過、完全一致のピクセルを検査し、画像ごとの対応・出典URL・検証結果を `audit.json` に記録します。この図鑑の取得結果は `data/image-sources.json` にあります。

No.252〜1025の774種と、登録済みのメガシンカ97件・リージョンフォーム58件に、対応する透過PNGが揃っています。完全一致の画像は、No.678メガニャオニクスのオス・メス用の2件です。元の図鑑データのフォームIDを維持して、どちらでも同じ絵柄を表示します。[公式図鑑 No.678](https://zukan.pokemon.co.jp/detail/0678-2)
