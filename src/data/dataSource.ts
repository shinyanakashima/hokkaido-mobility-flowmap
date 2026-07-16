import type {
  FlowDatum,
  LoadResult,
  LocationDatum,
  StayDatum,
  StayMeshDatum,
} from '@/types/flow';
import { parseFlowsCsv } from './loadFlows';
import { parseLocationsCsv } from './loadLocations';
import { parseStaysCsv } from './loadStays';
import { parseStayMeshCsv } from './loadStayMesh';
import { withBasePath } from '@/utils/basePath';

/**
 * データ取得の抽象インターフェース。
 * 静的CSV以外のデータソース(外部API・e-Stat変換データ・
 * PostgreSQL/PostGIS API・S3互換オブジェクトストレージ等)へ
 * 切り替える場合は、このインターフェースの実装を追加して
 * FlowMapApp での生成箇所を差し替える。
 */
export interface FlowDataSource {
  loadLocations(): Promise<LoadResult<LocationDatum>>;
  loadFlows(): Promise<LoadResult<FlowDatum>>;
  /** 滞留データ。ファイルが存在しない場合は空の結果を返してよい */
  loadStays(): Promise<LoadResult<StayDatum>>;
  /** 滞留メッシュデータ。ファイルが存在しない場合は空の結果を返してよい */
  loadStayMesh(): Promise<LoadResult<StayMeshDatum>>;
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`${url} の取得に失敗しました (HTTP ${res.status})`);
  }
  return res.text();
}

/** public/data 配下の静的CSVを読み込むデータソース */
export class StaticCsvDataSource implements FlowDataSource {
  constructor(private readonly baseDir: string = withBasePath('/data')) {}

  async loadLocations(): Promise<LoadResult<LocationDatum>> {
    return parseLocationsCsv(await fetchText(`${this.baseDir}/locations.csv`));
  }

  async loadFlows(): Promise<LoadResult<FlowDatum>> {
    return parseFlowsCsv(await fetchText(`${this.baseDir}/flows.csv`));
  }

  async loadStays(): Promise<LoadResult<StayDatum>> {
    // 滞留データは任意。無い場合は滞留レイヤーを非表示にするだけで
    // エラーにはしない
    const res = await fetch(`${this.baseDir}/stays.csv`);
    if (!res.ok) {
      return { rows: [], warnings: [] };
    }
    return parseStaysCsv(await res.text());
  }

  async loadStayMesh(): Promise<LoadResult<StayMeshDatum>> {
    // 滞留メッシュも任意。無い場合はレイヤーを非表示にする
    const res = await fetch(`${this.baseDir}/stay_mesh.csv`);
    if (!res.ok) {
      return { rows: [], warnings: [] };
    }
    return parseStayMeshCsv(await res.text());
  }
}
