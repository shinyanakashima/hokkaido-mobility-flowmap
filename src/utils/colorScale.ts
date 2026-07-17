/**
 * 滞留メッシュ用のカラースケール(ColorBrewer Spectral を反転)。
 * t = 0(少)〜1(多)を青→緑→黄→橙→赤に対応させる。
 */

type RGB = [number, number, number];

const STOPS: RGB[] = [
  [50, 136, 189], // #3288bd
  [102, 194, 165], // #66c2a5
  [171, 221, 164], // #abdda4
  [230, 245, 152], // #e6f598
  [254, 224, 139], // #fee08b
  [253, 174, 97], // #fdae61
  [244, 109, 67], // #f46d43
  [213, 62, 79], // #d53e4f
  [158, 1, 66], // #9e0142
];

/** 0〜1 の値をスケール上のRGBに変換する */
export function meshColor(t: number): RGB {
  const clamped = Math.min(1, Math.max(0, t));
  const pos = clamped * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(pos));
  const f = pos - i;
  const [r1, g1, b1] = STOPS[i];
  const [r2, g2, b2] = STOPS[i + 1];
  return [
    Math.round(r1 + (r2 - r1) * f),
    Math.round(g1 + (g2 - g1) * f),
    Math.round(b1 + (b2 - b1) * f),
  ];
}

/** 凡例表示用のCSSグラデーション文字列 */
export const MESH_COLOR_GRADIENT = `linear-gradient(to right, ${STOPS.map(
  ([r, g, b]) => `rgb(${r},${g},${b})`,
).join(', ')})`;
