import { csvParse } from 'd3-dsv';
import type { LoadResult, StayDatum } from '@/types/flow';

/**
 * 滞留CSV(id,count,time)をパースする。
 * count が 0 以下・数値でない行は警告を残して除外する。
 */
export function parseStaysCsv(text: string): LoadResult<StayDatum> {
  const warnings: string[] = [];
  const rows: StayDatum[] = [];

  csvParse(text).forEach((d, i) => {
    const line = i + 2;
    const id = d.id?.trim() ?? '';
    const time = d.time?.trim() ?? '';
    const count = Number(d.count);

    if (!id || !time) {
      warnings.push(`stays.csv ${line}行目: id または time が空のため除外しました`);
      return;
    }
    if (!Number.isFinite(count) || count <= 0) {
      warnings.push(`stays.csv ${line}行目 (${id}): count が 0 以下または数値でないため除外しました`);
      return;
    }
    rows.push({ id, count, time });
  });

  return { rows, warnings };
}
