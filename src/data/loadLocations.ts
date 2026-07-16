import { csvParse } from 'd3-dsv';
import type { LoadResult, LocationDatum } from '@/types/flow';

/**
 * 地点CSV(id,name,lat,lon)をパースする。
 * 緯度経度や地点IDが不正な行、重複IDの行は警告を残して除外する。
 */
export function parseLocationsCsv(text: string): LoadResult<LocationDatum> {
  const warnings: string[] = [];
  const rows: LocationDatum[] = [];
  const seen = new Set<string>();

  csvParse(text).forEach((d, i) => {
    const line = i + 2; // 1行目はヘッダー
    const id = d.id?.trim() ?? '';
    const name = d.name?.trim() ?? '';
    const lat = Number(d.lat);
    const lon = Number(d.lon);

    if (!id || !name) {
      warnings.push(`locations.csv ${line}行目: id または name が空のため除外しました`);
      return;
    }
    if (
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lon) ||
      lon < -180 ||
      lon > 180
    ) {
      warnings.push(`locations.csv ${line}行目 (${name}): 緯度経度が不正のため除外しました`);
      return;
    }
    if (seen.has(id)) {
      warnings.push(`locations.csv ${line}行目: 地点ID ${id} が重複しているため除外しました`);
      return;
    }
    seen.add(id);
    rows.push({ id, name, lat, lon });
  });

  return { rows, warnings };
}
