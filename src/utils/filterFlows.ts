import type { FlowDatum, FlowDirection } from '@/types/flow';

export interface FlowFilterOptions {
  /** 対象年(flows.csv の time 列と一致させる) */
  year: string;
  /** 流動人数の下限。これ未満のフローは表示しない */
  minCount: number;
  /** count 降順で上位N件のみ表示。null は全件 */
  topN: number | null;
  /** 選択中の市町村に対する流入・流出・両方 */
  direction: FlowDirection;
  /** 選択中の市町村コード。null は未選択 */
  selectedId: string | null;
}

/** 対象年・下限値・方向・選択地点でフローを絞り込み、count 降順で返す */
export function filterFlows(flows: FlowDatum[], options: FlowFilterOptions): FlowDatum[] {
  const { year, minCount, topN, direction, selectedId } = options;

  let result = flows.filter((f) => f.time === year && f.count >= minCount);

  if (selectedId) {
    result = result.filter((f) => {
      if (direction === 'in') return f.dest === selectedId;
      if (direction === 'out') return f.origin === selectedId;
      return f.origin === selectedId || f.dest === selectedId;
    });
  }

  result = [...result].sort((a, b) => b.count - a.count);
  if (topN !== null) {
    result = result.slice(0, topN);
  }
  return result;
}
