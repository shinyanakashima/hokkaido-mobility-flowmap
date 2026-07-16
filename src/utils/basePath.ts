/**
 * GitHub Pages などサブパス配信時に public/ 配下のURLを解決する。
 * NEXT_PUBLIC_BASE_PATH はビルド時に固定値として埋め込まれる。
 */
export function withBasePath(path: string): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
  return `${base}${path}`;
}
