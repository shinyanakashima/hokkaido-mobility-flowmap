/** 地点(市町村)。id は総務省の市町村コード5桁 */
export interface LocationDatum {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

/** ODフロー。time は対象年(例: "2026") */
export interface FlowDatum {
  origin: string;
  dest: string;
  count: number;
  time: string;
}

/** 滞留(地点ごとの滞在人口)。time は対象年 */
export interface StayDatum {
  id: string;
  count: number;
  time: string;
}

/** 滞留メッシュ(地域メッシュ別の滞在人口)。meshcode は JIS X 0410 */
export interface StayMeshDatum {
  meshcode: string;
  count: number;
  time: string;
}

/** フローの表示方向(選択中の市町村に対する流入・流出・両方) */
export type FlowDirection = 'both' | 'in' | 'out';

/** CSV読込の結果。不正な行はスキップし warnings に理由を残す */
export interface LoadResult<T> {
  rows: T[];
  warnings: string[];
}
