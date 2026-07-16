import type { StyleSpecification } from 'maplibre-gl';

/** 地理院タイルの出典表記(地図右下に表示される) */
const GSI_ATTRIBUTION =
  '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noreferrer">地理院タイル</a>';

/** 地理院タイル(ラスタXYZ)をMapLibreのスタイルに変換する */
function gsiRasterStyle(id: string, url: string, maxzoom: number): StyleSpecification {
  return {
    version: 8,
    sources: {
      [id]: {
        type: 'raster',
        tiles: [url],
        tileSize: 256,
        attribution: GSI_ATTRIBUTION,
        maxzoom,
      },
    },
    layers: [{ id, type: 'raster', source: id }],
  };
}

export interface Basemap {
  id: string;
  label: string;
  style: StyleSpecification;
}

/** 切替可能なベースマップ一覧(すべて地理院タイル・APIキー不要) */
export const BASEMAPS: Basemap[] = [
  {
    id: 'pale',
    label: '淡色地図(地理院)',
    style: gsiRasterStyle('pale', 'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', 18),
  },
  {
    id: 'std',
    label: '標準地図(地理院)',
    style: gsiRasterStyle('std', 'https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png', 18),
  },
  {
    id: 'photo',
    label: '衛星・航空写真(シームレス)',
    style: gsiRasterStyle(
      'photo',
      'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg',
      18,
    ),
  },
];

export const DEFAULT_BASEMAP_ID = 'pale';

export function getBasemap(id: string): Basemap {
  return BASEMAPS.find((b) => b.id === id) ?? BASEMAPS[0];
}
