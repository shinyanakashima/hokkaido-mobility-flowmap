// public/data 配下のCSVを QGIS で直接読み込める GeoJSON に変換する。
//
// 出力(データセットごと):
//   public/data/qgis/<dataset>/locations.geojson  地点(ポイント)
//   public/data/qgis/<dataset>/flows.geojson      フロー(起点→終点のライン)
//   public/data/qgis/<dataset>/stay_mesh.geojson  滞留メッシュ(ポリゴン)
//
// 使い方: node scripts/export-qgis-geojson.mjs

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATASETS = [
  { id: 'sample', dir: 'public/data' },
  { id: 'census2020', dir: 'public/data/census2020' },
];

// 単純なCSV(クォートなし前提)をオブジェクト配列にする。CRLFにも対応
function readCsv(path) {
  const lines = readFileSync(path, 'utf-8').trim().split(/\r?\n/);
  const header = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = line.split(',').map((c) => c.trim());
    return Object.fromEntries(header.map((h, i) => [h, cells[i]]));
  });
}

// 地域メッシュコード(JIS X 0410)→ 矩形。src/utils/meshCode.ts と同じロジック
function meshToBounds(code) {
  if (!/^\d{4}(\d{2}(\d{2}(\d)?)?)?$/.test(code)) return null;
  let south = Number(code.slice(0, 2)) / 1.5;
  let west = Number(code.slice(2, 4)) + 100;
  let height = 40 / 60;
  let width = 1;
  if (code.length >= 6) {
    const lat2 = Number(code[4]);
    const lon2 = Number(code[5]);
    if (lat2 > 7 || lon2 > 7) return null;
    south += (lat2 * 5) / 60;
    west += (lon2 * 7.5) / 60;
    height = 5 / 60;
    width = 7.5 / 60;
  }
  if (code.length >= 8) {
    south += (Number(code[6]) * 0.5) / 60;
    west += (Number(code[7]) * 0.75) / 60;
    height = 0.5 / 60;
    width = 0.75 / 60;
  }
  if (code.length === 9) {
    const q = Number(code[8]);
    if (q < 1 || q > 4) return null;
    height /= 2;
    width /= 2;
    if (q === 2 || q === 4) west += width;
    if (q === 3 || q === 4) south += height;
  }
  return { west, south, east: west + width, north: south + height };
}

const r6 = (v) => Math.round(v * 1e6) / 1e6;

function featureCollection(features) {
  return JSON.stringify({ type: 'FeatureCollection', features });
}

for (const ds of DATASETS) {
  const srcDir = join(ROOT, ds.dir);
  const outDir = join(ROOT, 'public/data/qgis', ds.id);
  mkdirSync(outDir, { recursive: true });

  // 地点(ポイント)
  const locations = readCsv(join(srcDir, 'locations.csv'));
  const locById = new Map(locations.map((l) => [l.id, l]));
  writeFileSync(
    join(outDir, 'locations.geojson'),
    featureCollection(
      locations.map((l) => ({
        type: 'Feature',
        properties: { id: l.id, name: l.name },
        geometry: { type: 'Point', coordinates: [Number(l.lon), Number(l.lat)] },
      })),
    ),
  );

  // フロー(起点→終点のライン)
  const flows = readCsv(join(srcDir, 'flows.csv'));
  writeFileSync(
    join(outDir, 'flows.geojson'),
    featureCollection(
      flows.flatMap((f) => {
        const o = locById.get(f.origin);
        const d = locById.get(f.dest);
        if (!o || !d) return [];
        return [
          {
            type: 'Feature',
            properties: {
              origin: f.origin,
              origin_name: o.name,
              dest: f.dest,
              dest_name: d.name,
              count: Number(f.count),
              time: f.time,
            },
            geometry: {
              type: 'LineString',
              coordinates: [
                [Number(o.lon), Number(o.lat)],
                [Number(d.lon), Number(d.lat)],
              ],
            },
          },
        ];
      }),
    ),
  );

  // 滞留メッシュ(ポリゴン)
  const meshPath = join(srcDir, 'stay_mesh.csv');
  if (existsSync(meshPath)) {
    const mesh = readCsv(meshPath);
    writeFileSync(
      join(outDir, 'stay_mesh.geojson'),
      featureCollection(
        mesh.flatMap((m) => {
          const b = meshToBounds(m.meshcode);
          if (!b) return [];
          const { west: w, south: s, east: e, north: n } = b;
          return [
            {
              type: 'Feature',
              properties: { meshcode: m.meshcode, count: Number(m.count), time: m.time },
              geometry: {
                type: 'Polygon',
                coordinates: [
                  [
                    [r6(w), r6(s)],
                    [r6(e), r6(s)],
                    [r6(e), r6(n)],
                    [r6(w), r6(n)],
                    [r6(w), r6(s)],
                  ],
                ],
              },
            },
          ];
        }),
      ),
    );
  }

  console.log(`${outDir} に書き出しました(地点${locations.length} / フロー${flows.length})`);
}
