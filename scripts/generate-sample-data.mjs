// 架空のODフロー・滞留・滞留メッシュ(サンプルデータ)を生成するスクリプト。
// 実データではないことを担保するため、人口と距離から機械的に算出した
// 決定的な値を使う(乱数なし)。
// 出力先: public/data/flows.csv, stays.csv, stay_mesh.csv
//
// 使い方: node scripts/generate-sample-data.mjs

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// 地点マスタ(市町村コード, 名称, 緯度, 経度, 概算人口[千人])
const CITIES = [
  { id: '01100', name: '札幌市', lat: 43.0618, lon: 141.3545, pop: 1960 },
  { id: '01202', name: '函館市', lat: 41.7687, lon: 140.7288, pop: 240 },
  { id: '01203', name: '小樽市', lat: 43.1907, lon: 140.9947, pop: 106 },
  { id: '01204', name: '旭川市', lat: 43.7706, lon: 142.365, pop: 320 },
  { id: '01205', name: '室蘭市', lat: 42.3152, lon: 140.9736, pop: 76 },
  { id: '01206', name: '釧路市', lat: 42.9849, lon: 144.3818, pop: 156 },
  { id: '01207', name: '帯広市', lat: 42.9239, lon: 143.1961, pop: 164 },
  { id: '01208', name: '北見市', lat: 43.8029, lon: 143.8907, pop: 112 },
  { id: '01211', name: '網走市', lat: 44.0206, lon: 144.2735, pop: 33 },
  { id: '01213', name: '苫小牧市', lat: 42.6343, lon: 141.6055, pop: 168 },
  { id: '01214', name: '稚内市', lat: 45.4157, lon: 141.673, pop: 31 },
  { id: '01224', name: '千歳市', lat: 42.8210, lon: 141.6510, pop: 98 },
];

const YEARS = ['2025', '2026'];
const MIN_COUNT = 30; // これ未満のペアは出力しない(CSVを読みやすく保つ)

// 2点間の概算距離 [km](ヒュベニの簡易版で十分)
function distanceKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// 重力モデル: count = k * (pop_o^0.8 * pop_d^0.8) / dist^0.8
// 係数は「札幌→苫小牧で 2,200 人程度」になるよう調整
const K = 2.33;
const DIST_EXP = 0.8;

const rows = [['origin', 'dest', 'count', 'time']];

for (const year of YEARS) {
  // 年による微差を付けて対象年セレクタの動作確認をしやすくする
  const yearFactor = year === '2025' ? 0.93 : 1.0;
  for (const o of CITIES) {
    for (const d of CITIES) {
      if (o.id === d.id) continue;
      const dist = distanceKm(o, d);
      const base = (K * (o.pop ** 0.8 * d.pop ** 0.8)) / dist ** DIST_EXP;
      // 往路と復路を非対称にする(小都市→大都市をやや多めに)
      const asym = o.pop < d.pop ? 1.15 : 0.9;
      const count = Math.round(base * asym * yearFactor);
      if (count < MIN_COUNT) continue;
      rows.push([o.id, d.id, String(count), year]);
    }
  }
}

const here = dirname(fileURLToPath(import.meta.url));
const flowsPath = join(here, '..', 'public', 'data', 'flows.csv');
writeFileSync(flowsPath, rows.map((r) => r.join(',')).join('\n') + '\n');
console.log(`${flowsPath} に ${rows.length - 1} 行を書き出しました`);

// 滞留(滞在人口)のサンプル。人口に係数を掛けた概算値
const stayRows = [['id', 'count', 'time']];
for (const year of YEARS) {
  const yearFactor = year === '2025' ? 0.96 : 1.0;
  for (const c of CITIES) {
    // 都市規模が大きいほど滞在率が高い、という仮定の架空値
    const rate = 0.052 + 0.018 * Math.log10(c.pop);
    stayRows.push([c.id, String(Math.round(c.pop * 1000 * rate * yearFactor)), year]);
  }
}
const staysPath = join(here, '..', 'public', 'data', 'stays.csv');
writeFileSync(staysPath, stayRows.map((r) => r.join(',')).join('\n') + '\n');
console.log(`${staysPath} に ${stayRows.length - 1} 行を書き出しました`);

// 滞留メッシュ(1km・3次メッシュ)のサンプル。
// 各都市の中心から距離減衰する架空の滞在人口を市街地規模ぶんだけ並べる
function latLonToMesh1km(lat, lon) {
  const lat1 = Math.floor(lat * 1.5);
  const lon1 = Math.floor(lon) - 100;
  const latMin = lat * 60 - lat1 * 40;
  const lonMin = (lon - Math.floor(lon)) * 60;
  const lat2 = Math.floor(latMin / 5);
  const lon2 = Math.floor(lonMin / 7.5);
  const lat3 = Math.floor((latMin - lat2 * 5) / 0.5);
  const lon3 = Math.floor((lonMin - lon2 * 7.5) / 0.75);
  return `${lat1}${String(lon1).padStart(2, '0')}${lat2}${lon2}${lat3}${lon3}`;
}

const MESH_LAT = 0.5 / 60; // 3次メッシュの緯度幅
const MESH_LON = 0.75 / 60;
const meshRows = [['meshcode', 'count', 'time']];

for (const year of YEARS) {
  const yearFactor = year === '2025' ? 0.96 : 1.0;
  for (const c of CITIES) {
    // 市街地の広がり(人口が多いほど広い): 半径をメッシュ数で決める
    const radius = Math.max(3, Math.round(2.2 * Math.log10(c.pop) ** 2));
    const sigma = radius / 2.2;
    const peak = c.pop * 28 * yearFactor; // 中心メッシュの滞在人口(架空)
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const dist2 = dx * dx + dy * dy;
        if (dist2 > radius * radius) continue;
        const count = Math.round(peak * Math.exp(-dist2 / (2 * sigma * sigma)));
        if (count < 50) continue;
        const code = latLonToMesh1km(c.lat + dy * MESH_LAT, c.lon + dx * MESH_LON);
        meshRows.push([code, String(count), year]);
      }
    }
  }
}

const meshPath = join(here, '..', 'public', 'data', 'stay_mesh.csv');
writeFileSync(meshPath, meshRows.map((r) => r.join(',')).join('\n') + '\n');
console.log(`${meshPath} に ${meshRows.length - 1} 行を書き出しました`);
