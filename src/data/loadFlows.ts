import { csvParse } from 'd3-dsv';
import type { FlowDatum, LoadResult } from '@/types/flow';

/**
 * フローCSV(origin,dest,count,time)をパースする。
 * count が 0 以下・数値でない行、同一地点間(origin == dest)の行は
 * 警告を残して除外する。
 */
export function parseFlowsCsv(text: string): LoadResult<FlowDatum> {
  const warnings: string[] = [];
  const rows: FlowDatum[] = [];

  csvParse(text).forEach((d, i) => {
    const line = i + 2;
    const origin = d.origin?.trim() ?? '';
    const dest = d.dest?.trim() ?? '';
    const time = d.time?.trim() ?? '';
    const count = Number(d.count);

    if (!origin || !dest || !time) {
      warnings.push(`flows.csv ${line}行目: origin / dest / time のいずれかが空のため除外しました`);
      return;
    }
    if (!Number.isFinite(count) || count <= 0) {
      warnings.push(`flows.csv ${line}行目 (${origin}→${dest}): count が 0 以下または数値でないため除外しました`);
      return;
    }
    if (origin === dest) {
      warnings.push(`flows.csv ${line}行目: 同一地点間 (${origin}) のフローのため除外しました`);
      return;
    }
    rows.push({ origin, dest, count, time });
  });

  return { rows, warnings };
}
