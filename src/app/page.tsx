'use client';

import dynamic from 'next/dynamic';

// 地図描画は WebGL / window に依存するため SSR を無効にする
const FlowMapApp = dynamic(() => import('@/components/FlowMapApp'), {
  ssr: false,
  loading: () => <div className="app-loading">読み込み中…</div>,
});

export default function Home() {
  return <FlowMapApp />;
}
