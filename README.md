# 北海道 人流可視化デモ

北海道内の市町村間における人の移動(OD: Origin-Destination データ)を
地図上に可視化する技術デモです。社内説明・顧客説明・技術検証を目的として
おり、商用サービスではありません。

> 初期表示の人流データは**技術検証用のサンプルデータ(架空の値)**です。
> 操作パネルの「データセット」から、実データである
> **令和2年国勢調査の市町村間通勤・通学流動(全179市町村)** に切り替えられます。
> どちらを表示しているかは地図上部の注記に常時表示されます。

本リポジトリは [FlowmapBlue](https://www.flowmap.blue/) の公式プロジェクト
ではありません。描画には FlowmapBlue が公開しているライブラリ
[flowmap.gl](https://github.com/FlowmapBlue/flowmap.gl)(Apache-2.0)を
使用しています。

## 画面イメージ

![スクリーンショット](docs/screenshot.png)

## 主な機能

- 北海道全域を初期表示し、市町村間のフローを人数に応じた太さの線で表示
- 市町村の選択(パネルまたは地図上のクリック)と、流入・流出・両方の切替
- 流動人数の下限値によるフィルタ、上位N件のみの表示
- 市町村名・流動人数のツールチップ表示
- データセットの切替(架空のサンプルデータ / 令和2年国勢調査の通勤・通学流動)
- 対象年の切替(サンプルは 2025 / 2026 の2年分)
- 滞留(滞在人口)レイヤー・滞留メッシュ(1km)レイヤーの重ね合わせ表示
- 背景地図の切替(淡色地図・ダーク・標準地図・衛星/航空写真)。
  ダークは淡色地図タイルを MapLibre のラスタ描画調整で減光したもの
- 滞留メッシュのカラースケール表示(対数スケール・凡例つき)
- CSV読込エラー・不正行の警告を画面に表示

## 使用技術

- TypeScript / React / Next.js(静的書き出し)
- [deck.gl](https://deck.gl/) + [flowmap.gl](https://github.com/FlowmapBlue/flowmap.gl)(FlowmapLayer)
- MapLibre GL JS + react-map-gl(背景地図は[地理院タイル](https://maps.gsi.go.jp/development/ichiran.html)。APIキー不要)
- d3-dsv(CSVパース)

実装方針の詳細は [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) を参照してください。

## セットアップ

```bash
git clone https://github.com/shinyanakashima/hokkaido-mobility-flowmap.git
cd hokkaido-mobility-flowmap
yarn install
yarn dev
```

http://localhost:3000 をブラウザで開いてください(PC推奨。スマホ表示にも
対応しています)。

背景地図は MapLibre GL + 地理院タイル(淡色地図・標準地図・
衛星/航空写真シームレス)を使用しており、**APIキーやアクセストークンの
設定は不要**です。背景地図は操作パネルから切り替えられます。

## GitHub Pages へのデプロイ

`main` ブランチへの push で `.github/workflows/deploy.yml` がビルドと
デプロイを行います。リポジトリの Settings > Pages で Source を
「GitHub Actions」にしてください。Secret の設定は不要です。

## データセット

| データセット | 配置 | 内容 |
| --- | --- | --- |
| サンプルデータ(初期表示) | `public/data/` | 主要12市の架空OD・滞留・滞留メッシュ。`scripts/generate-sample-data.mjs` で生成 |
| 実データ(国勢調査・人流オープンデータ) | `public/data/census2020/` | 下記2つの公的データによる実データ |

実データの内訳:

- **フロー**: 令和2年国勢調査「従業地・通学地による人口・就業状態等集計」
  (総務省統計局)による全179市町村間の通勤・通学者数(2020年)。
  e-Stat 公開の統計表(統計表ID: 000032214148)から
  `scripts/convert_census_od.py` で変換。count は「就業者・通学者数 総数」、
  市町村の代表点座標は国土地理院の住所検索APIで取得
- **滞留メッシュ**: 「全国の人流オープンデータ」(国土交通省、G空間情報センターで
  配布)の1kmメッシュ別滞在人口(北海道)。平日・昼の滞在人口を年平均
  (2019〜2021年)したものを `scripts/convert_mlit_mesh.py` で変換。
  対象年を 2019 / 2021 にするとフローは無くメッシュのみ表示されます

## データ形式

データは `public/data/` 配下の CSV から読み込みます。

### locations.csv(地点マスタ)

地点IDには総務省の市町村コード5桁を使用します。

```csv
id,name,lat,lon
01100,札幌市,43.0618,141.3545
01202,函館市,41.7687,140.7288
```

### flows.csv(ODフロー)

`time` は対象年です。

```csv
origin,dest,count,time
01100,01204,2068,2026
01100,01207,966,2026
```

### stays.csv(滞留・任意)

地点ごとの滞在人口です。ファイルが無い場合、滞留レイヤーは表示されません。

```csv
id,count,time
01100,217654,2026
```

### stay_mesh.csv(滞留メッシュ・任意)

地域メッシュ(JIS X 0410)別の滞在人口です。1次(4桁)〜1km(8桁)・
500m(9桁)のメッシュコードに対応し、滞在人口に応じた濃さで塗り分けます。
ファイルが無い場合、滞留メッシュレイヤーは表示されません。

```csv
meshcode,count,time
64412238,4685,2026
```

国土交通省「[全国の人流オープンデータ](https://www.geospatial.jp/ckan/dataset/mlit-1km-fromto)」
(1kmメッシュ別滞在人口 monthly_mdp_mesh1km)を使う場合は、
`mesh1kmid` 列 → `meshcode`、`population` 列 → `count`、対象年月 → `time`
に対応付けて変換してください(`time` の値は flows.csv の `time` と揃えると
対象年セレクタで連動します)。

### 読込時の検証

- 緯度経度・地点IDが不正な行は警告して除外
- `count` が 0 以下の行、同一地点間(origin = dest)の行は除外
- 地点マスタに無いIDを参照する行は除外
- 除外した行は画面左下の「データ読込の警告」に表示

## QGIS での利用

地点・フロー・滞留メッシュは QGIS でそのまま開ける GeoJSON としても
`public/data/qgis/` に用意しています(公開サイトのURLを直接指定して
読み込むことも可能)。手順は [docs/QGIS.md](docs/QGIS.md) を参照してください。

## データの差し替え方法

`public/data/` の CSV を同じ列構成のファイルに置き換えるだけで表示が
切り替わります。アプリ側の変更は不要です。

サンプルデータは `scripts/generate-sample-data.mjs` で生成しています
(人口と距離から機械的に算出した架空の値で、乱数は使っていません)。

```bash
yarn generate-data
```

### 実データへの切り替え

将来、実際の北海道市町村間ODデータへ切り替える場合:

- **国勢調査(従業地・通学地集計)や e-Stat のデータ**: 市町村コードを
  キーに `origin,dest,count,time` 形式へ変換して `flows.csv` を置き換える
- **携帯電話位置情報由来のOD表**: 同様に列をマッピングして変換する
- **API・データベースから配信する場合**: `src/data/dataSource.ts` の
  `FlowDataSource` インターフェースを実装したクラス(外部API・
  PostgreSQL/PostGIS API・S3互換ストレージ等)を追加し、
  `src/components/FlowMapApp.tsx` での生成箇所を差し替える

## ライセンスと Attribution

- 国勢調査データは「令和2年国勢調査 従業地・通学地による人口・就業状態等
  集計」(総務省統計局)を加工して作成しています(画面内にも表示)

- **Powered by [FlowmapBlue](https://www.flowmap.blue/)** — 本デモの
  可視化表現は FlowmapBlue に基づいています(画面内にも表記)
- 描画ライブラリ [flowmap.gl](https://github.com/FlowmapBlue/flowmap.gl)
  は Apache-2.0 ライセンスです
- FlowmapBlue 本体アプリ(FlowmapBlue/FlowmapBlue)は CC BY-NC 4.0 で
  公開されていますが、本リポジトリはそのコードを含みません
- 本リポジトリは FlowmapBlue の公式プロジェクトではありません
- 背景地図は国土地理院の[地理院タイル](https://maps.gsi.go.jp/development/ichiran.html)
  を使用しています(出典表記は地図右下に表示されます。利用にあたっては
  [国土地理院コンテンツ利用規約](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html)
  が適用されます)
