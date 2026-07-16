import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '北海道 人流可視化デモ',
  description:
    '北海道内の市町村間人流(ODデータ)を地図上に可視化する技術デモ。サンプルデータを使用しています。',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
