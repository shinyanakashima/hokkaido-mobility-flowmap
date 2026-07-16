# 実装計画: 北海道 人流可視化デモ

## 1. 事前調査の結果

### FlowmapBlue/FlowmapBlue(アプリ本体)

- Next.js 12 + React 17 + deck.gl 8 + `@flowmap.gl/*` v7 構成の Web アプリ
- データ読込は Google Sheets を前提とした作りになっており、スプレッドシートの
  URL/キーを起点にデータを取得する処理がアプリ全体に組み込まれている
- ライセンスは **CC BY-NC 4.0(非商用限定)**。コードを流用したデモを業務利用
  (顧客説明など)する場合、ライセンス上の懸念が残る

### flowmap.gl(描画ライブラリ)

- FlowmapBlue の描画コアは [flowmap.gl](https://github.com/FlowmapBlue/flowmap.gl)
  として独立したライブラリになっている
- `@flowmap.gl/layers` / `@flowmap.gl/data` v9.4 は **Apache-2.0** ライセンス
- deck.gl v9 用の `FlowmapLayer` を提供し、フロー描画・クラスタリング・
  ホバー時のピッキングなど FlowmapBlue と同等の表現がそのまま使える
- 公式サンプル(examples/react-app)は DeckGL + react-map-gl の素直な構成

## 2. 実装方針

**FlowmapBlue 本体はフォークせず、公式描画ライブラリ `@flowmap.gl/layers` を
使った最小構成の Next.js アプリを新規に作る。**

理由:

1. **ライセンス**: 本体は CC BY-NC 4.0(非商用)だが、ライブラリは Apache-2.0。
   業務デモとして安全に使える組み合わせを選ぶ
2. **Google Sheets 依存の排除**: 本体は Sheets 前提の作りで、ローカル CSV 化には
   広範囲の改修が必要。要件の「既存コードへの変更を最小限に」は、本体を改造する
   より、描画コアだけを利用する方が実態として最小になる
3. **描画品質は同等**: FlowmapLayer は FlowmapBlue と同じ見た目・挙動を提供する

Attribution として画面内と README に「Powered by FlowmapBlue」を明記する。

## 3. 技術スタック

| 項目 | 採用 |
| --- | --- |
| フレームワーク | Next.js 15(App Router, `output: 'export'` で静的書き出し) |
| 言語 | TypeScript |
| 描画 | deck.gl 9.3 + @flowmap.gl/layers 9.4 |
| ベースマップ | MapLibre GL JS + react-map-gl 8(地理院タイル: 淡色・標準・衛星写真。APIキー不要) |
| CSV パース | d3-dsv |
| デプロイ | GitHub Pages(GitHub Actions で静的書き出しを配信) |

当初は Mapbox GL(トークンを `NEXT_PUBLIC_MapboxAccessToken` で管理)で
構築したが、デプロイ時のトークン管理を不要にするため MapLibre GL +
地理院タイル(淡色地図・標準地図・全国最新写真シームレス)へ切り替えた。
タイル取得に失敗した場合も警告表示のみで、フロー描画は継続する。

## 4. ディレクトリ構成

```
public/data/
  locations.csv      # 地点マスタ(市町村コード, 名称, 緯度, 経度)
  flows.csv          # ODフロー(origin, dest, count, time)
scripts/
  generate-sample-data.mjs  # サンプルフロー生成スクリプト(重力モデル・決定的)
src/
  app/               # Next.js App Router(layout / page)
  components/        # FlowMap, ControlPanel, Tooltip, 注意書きバナー等
  data/
    dataSource.ts    # データソースの抽象インターフェース
    loadLocations.ts # 地点CSVの取得・検証
    loadFlows.ts     # フローCSVの取得・検証
  types/
    flow.ts          # LocationDatum / FlowDatum 型定義
  utils/
    filterFlows.ts   # 年・下限値・上位N・方向・地点によるフィルタ
```

## 5. データ設計

- 地点 ID は総務省の市町村コード5桁(例: 札幌市 `01100`)
- フローは `origin,dest,count,time` の4列。`time` は年(2025 / 2026 の2年分を用意し、
  対象年セレクタが機能することを確認できるようにする)
- 滞留(滞在人口)は `id,count,time` の3列(`stays.csv`)。地点ごとの滞留人数を
  円の大きさで表すレイヤーとして重ね、パネルからフロー/滞留の表示を切り替える。
  `stays.csv` が無い場合は滞留レイヤーを自動的に非表示にする
- 滞留メッシュは `meshcode,count,time` の3列(`stay_mesh.csv`)。地域メッシュ
  コード(JIS X 0410、1次〜500m)を矩形に変換し、滞在人口に応じた濃さの
  コロプレスで表示する。国土交通省「全国の人流オープンデータ」の1kmメッシュ
  滞在人口をこの形式に変換して差し替えられる。ファイルが無い場合は非表示
- 読込時の検証:
  - 緯度経度・地点IDが不正な行は警告して除外
  - `count <= 0` の行は除外
  - 同一地点間(origin == dest)のフローは除外
  - 存在しない地点IDを参照するフローは除外
  - 警告は画面上に件数と内容を表示する
- データソースは `FlowDataSource` インターフェースで抽象化し、静的 CSV 実装
  (`StaticCsvDataSource`)を差し替えれば外部 API / e-Stat 変換データ /
  PostgreSQL API / S3 互換ストレージへ移行できる構造にする

## 6. 画面構成

- 地図: 北海道全域を初期表示(中心 43.4N / 142.7E, zoom 6 目安)
- 右側: 操作パネル(対象年 / 流動人数の下限 / 表示件数 / 流入・流出・両方 /
  市町村選択 / 表示リセット)
- 地図上部: 「本デモで使用している人流データは、技術検証用のサンプルデータです。」
- ホバーで市町村名・流動人数のツールチップ、クリックで市町村を選択し関連フローを強調
- パネル下部に Powered by FlowmapBlue と Attribution を表示

## 7. デプロイ

- GitHub Actions で `next build`(静的書き出し)→ GitHub Pages へ配信
- `NEXT_PUBLIC_BASE_PATH` でリポジトリ名のサブパスに対応
- MapLibre + OpenFreeMap 構成のため Secret や APIキーの設定は不要

## 8. 将来の実データ移行

`public/data/*.csv` を同じ列構成の実データ(国勢調査の従業地・通学地集計、
携帯電話位置情報由来の OD 表など)に差し替えるだけで表示を切り替えられる。
API 化する場合は `FlowDataSource` の実装を追加し、`page.tsx` での生成箇所を
差し替える。
