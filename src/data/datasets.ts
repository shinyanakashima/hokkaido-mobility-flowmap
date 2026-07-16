import { withBasePath } from '@/utils/basePath';

/** 切替可能なデータセットの定義 */
export interface DatasetConfig {
  id: string;
  /** パネルに表示する名称 */
  label: string;
  /** public 配下のデータディレクトリ */
  dir: string;
  /** 架空のサンプルデータかどうか(バナーの文言・色に影響) */
  isSample: boolean;
  /** 地図上部に常時表示する注記 */
  notice: string;
}

export const DATASETS: DatasetConfig[] = [
  {
    id: 'sample',
    label: 'サンプルデータ(架空)',
    dir: '/data',
    isSample: true,
    notice: '本デモで使用している人流データは、技術検証用のサンプルデータです。',
  },
  {
    id: 'census2020',
    label: '実データ(国勢調査・人流オープンデータ)',
    dir: '/data/census2020',
    isSample: false,
    notice:
      '出典: 「令和2年国勢調査」(総務省統計局)、「全国の人流オープンデータ」(国土交通省)を加工して作成',
  },
];

export const DEFAULT_DATASET_ID = 'sample';

export function getDataset(id: string): DatasetConfig {
  return DATASETS.find((d) => d.id === id) ?? DATASETS[0];
}

/** データセットのCSV配置ディレクトリ(basePath解決済み)を返す */
export function datasetBaseDir(dataset: DatasetConfig): string {
  return withBasePath(dataset.dir);
}
