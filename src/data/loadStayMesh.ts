import { csvParse } from 'd3-dsv';
import type { LoadResult, StayMeshDatum } from '@/types/flow';
import { meshToBounds } from '@/utils/meshCode';

/**
 * 滞留メッシュCSV(meshcode,count,time)をパースする。
 * メッシュコードが不正な行、count が 0 以下・数値でない行は
 * 警告を残して除外する。
 */
export function parseStayMeshCsv(text: string): LoadResult<StayMeshDatum> {
  const warnings: string[] = [];
  const rows: StayMeshDatum[] = [];

  csvParse(text).forEach((d, i) => {
    const line = i + 2;
    const meshcode = d.meshcode?.trim() ?? '';
    const time = d.time?.trim() ?? '';
    const count = Number(d.count);

    if (!meshcode || !time) {
      warnings.push(`stay_mesh.csv ${line}行目: meshcode または time が空のため除外しました`);
      return;
    }
    if (meshToBounds(meshcode) === null) {
      warnings.push(`stay_mesh.csv ${line}行目: メッシュコード ${meshcode} が不正のため除外しました`);
      return;
    }
    if (!Number.isFinite(count) || count <= 0) {
      warnings.push(
        `stay_mesh.csv ${line}行目 (${meshcode}): count が 0 以下または数値でないため除外しました`,
      );
      return;
    }
    rows.push({ meshcode, count, time });
  });

  return { rows, warnings };
}
