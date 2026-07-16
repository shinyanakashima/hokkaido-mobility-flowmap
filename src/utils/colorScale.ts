/**
 * 滞留メッシュ用のカラースケール(YlOrRd系)。
 * t = 0(少)〜1(多)を黄→橙→赤→暗赤に対応させる。
 */

type RGB = [number, number, number];

const STOPS: RGB[] = [
  [255, 255, 178], // #ffffb2
  [254, 217, 118], // #fed976
  [254, 178, 76], // #feb24c
  [253, 141, 60], // #fd8d3c
  [240, 59, 32], // #f03b20
  [189, 0, 38], // #bd0026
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
