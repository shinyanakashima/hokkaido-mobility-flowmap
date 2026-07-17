# QGIS でのデータ利用方法

本デモのデータ(地点・フロー・滞留メッシュ)を QGIS で利用する方法です。
いずれも QGIS 3.x で動作します。

## 方法1: 生成済み GeoJSON を使う(推奨)

`public/data/qgis/` 配下に QGIS でそのまま開ける GeoJSON を用意しています。

| ファイル | ジオメトリ | 属性 |
| --- | --- | --- |
| `locations.geojson` | ポイント(市町村代表点) | id(市町村コード), name |
| `flows.geojson` | ライン(起点→終点) | origin, origin_name, dest, dest_name, count, time |
| `stay_mesh.geojson` | ポリゴン(地域メッシュ) | meshcode, count, time |

データセットごとにディレクトリが分かれています。

- `qgis/sample/` — 架空のサンプルデータ
- `qgis/census2020/` — 実データ(国勢調査2020のOD、国交省人流オープンデータの
  メッシュ滞在人口 2019〜2021)

### 読み込み方(3通り)

1. **ドラッグ&ドロップ**: リポジトリを clone し、`.geojson` ファイルを
   QGIS のマップキャンバスへドロップする
2. **URL 指定**(clone 不要): メニューの
   「レイヤ → レイヤを追加 → ベクタレイヤを追加」で
   ソースタイプを「プロトコル: HTTP(S)」にし、URL に公開サイトのパスを指定する

   ```text
   https://shinyanakashima.github.io/hokkaido-mobility-flowmap/data/qgis/census2020/flows.geojson
   https://shinyanakashima.github.io/hokkaido-mobility-flowmap/data/qgis/census2020/locations.geojson
   https://shinyanakashima.github.io/hokkaido-mobility-flowmap/data/qgis/census2020/stay_mesh.geojson
   ```

3. **GeoPackage に変換して使う**(属性テーブルの操作が多い場合):

   ```bash
   ogr2ogr -f GPKG hokkaido_od.gpkg public/data/qgis/census2020/flows.geojson -nln flows
   ogr2ogr -update -f GPKG hokkaido_od.gpkg public/data/qgis/census2020/locations.geojson -nln locations
   ogr2ogr -update -f GPKG hokkaido_od.gpkg public/data/qgis/census2020/stay_mesh.geojson -nln stay_mesh
   ```

### スタイル設定の目安

- **フロー**: シンボロジーを「連続値による定義(Graduated)」にし、
  カラム `count`、シンボルはライン幅を 0.2〜3mm 程度で段階分けする。
  `time` でフィルタ(例: `"time" = '2020'`)
- **滞留メッシュ**: 「連続値による定義」でカラム `count`、モードを
  「自然分類(Jenks)」または対数的な手動区分にし、配色に Spectral を
  反転で適用するとデモ画面と同じ見た目になる。
  年でフィルタ(例: `"time" = '2020'`)しないと複数年が重なる点に注意

## 方法2: CSV を直接読み込む

GeoJSON を使わず `public/data/` の CSV から組み立てることもできます。

1. **地点**: 「レイヤ → レイヤを追加 → CSVテキストレイヤを追加」で
   `locations.csv` を選び、X=lon / Y=lat、CRS は EPSG:4326 を指定
2. **フローのライン化**: `flows.csv` をジオメトリなしで読み込んだ後、
   「レイヤ → レイヤを追加 → 仮想レイヤを追加」で次のSQLを実行する

   ```sql
   SELECT f.origin, f.dest, f.count, f.time,
          make_line(o.geometry, d.geometry) AS geometry
   FROM flows AS f
   JOIN locations AS o ON f.origin = o.id
   JOIN locations AS d ON f.dest = d.id
   ```

3. **滞留メッシュ**: メッシュコード→ポリゴン変換が必要なため、
   方法1の `stay_mesh.geojson` を使うのが簡単。プラグイン
   「Japanese Grid Mesh」等でメッシュポリゴンを生成して
   `meshcode` で結合する方法もある

## 方法3: 元データを直接使う

- 国勢調査OD: e-Stat の統計表(ID: 000032214148)。本リポジトリの
  `scripts/convert_census_od.py` が変換仕様
- 人流オープンデータ: G空間情報センターの配布ページに
  「QGISを利用した『人流』データ利用マニュアル」が同梱されている

## 更新方法

CSV(`public/data/**.csv`)を差し替えた後、次を実行すると GeoJSON が
再生成されます。

```bash
node scripts/export-qgis-geojson.mjs
```
