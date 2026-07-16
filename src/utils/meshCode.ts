/**
 * 地域メッシュコード(JIS X 0410)を緯度経度の矩形に変換する。
 * 対応桁数: 4桁(1次: 約80km) / 6桁(2次: 約10km) / 8桁(3次: 約1km) /
 * 9桁(2分の1地域メッシュ: 約500m)
 */

export interface MeshBounds {
  /** 西端の経度 */
  west: number;
  /** 南端の緯度 */
  south: number;
  east: number;
  north: number;
}

/** メッシュコードを矩形に変換する。不正なコードは null を返す */
export function meshToBounds(code: string): MeshBounds | null {
  if (!/^\d{4}(\d{2}(\d{2}(\d)?)?)?$/.test(code)) return null;

  // 1次メッシュ(緯度2桁 + 経度2桁)
  const lat1 = Number(code.slice(0, 2));
  const lon1 = Number(code.slice(2, 4));
  let south = lat1 / 1.5;
  let west = lon1 + 100;
  let height = 40 / 60; // 緯度40分
  let width = 1; // 経度1度

  if (code.length >= 6) {
    // 2次メッシュ(8等分)
    const lat2 = Number(code[4]);
    const lon2 = Number(code[5]);
    if (lat2 > 7 || lon2 > 7) return null;
    south += (lat2 * 5) / 60;
    west += (lon2 * 7.5) / 60;
    height = 5 / 60;
    width = 7.5 / 60;
  }

  if (code.length >= 8) {
    // 3次メッシュ(10等分・約1km)
    const lat3 = Number(code[6]);
    const lon3 = Number(code[7]);
    south += (lat3 * 0.5) / 60;
    west += (lon3 * 0.75) / 60;
    height = 0.5 / 60;
    width = 0.75 / 60;
  }

  if (code.length === 9) {
    // 2分の1地域メッシュ(1=南西, 2=南東, 3=北西, 4=北東)
    const q = Number(code[8]);
    if (q < 1 || q > 4) return null;
    height /= 2;
    width /= 2;
    if (q === 2 || q === 4) west += width;
    if (q === 3 || q === 4) south += height;
  }

  return { west, south, east: west + width, north: south + height };
}
