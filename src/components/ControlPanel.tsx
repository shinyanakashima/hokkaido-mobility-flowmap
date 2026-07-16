'use client';

import type { FlowDirection, LocationDatum } from '@/types/flow';
import { DATASETS } from '@/data/datasets';
import { BASEMAPS } from './basemaps';

interface Props {
  /** モバイル表示でのパネル開閉状態(PCでは常時表示) */
  open: boolean;
  onClose: () => void;
  datasetId: string;
  onDatasetChange: (id: string) => void;
  locations: LocationDatum[];
  years: string[];
  maxCount: number;
  visibleFlowCount: number;
  staysAvailable: boolean;
  stayMeshAvailable: boolean;
  year: string;
  minCount: number;
  topN: number | null;
  direction: FlowDirection;
  selectedId: string | null;
  showFlows: boolean;
  showStays: boolean;
  showStayMesh: boolean;
  animationEnabled: boolean;
  basemapId: string;
  onBasemapChange: (id: string) => void;
  onShowStayMeshChange: (show: boolean) => void;
  onYearChange: (year: string) => void;
  onMinCountChange: (min: number) => void;
  onTopNChange: (topN: number | null) => void;
  onDirectionChange: (direction: FlowDirection) => void;
  onSelectLocation: (id: string | null) => void;
  onShowFlowsChange: (show: boolean) => void;
  onShowStaysChange: (show: boolean) => void;
  onAnimationChange: (enabled: boolean) => void;
  onReset: () => void;
}

const TOP_N_OPTIONS = [10, 20, 50, 100];

/** 画面右側の操作パネル */
export default function ControlPanel(props: Props) {
  const {
    open,
    datasetId,
    locations,
    years,
    maxCount,
    visibleFlowCount,
    staysAvailable,
    stayMeshAvailable,
    year,
    minCount,
    topN,
    direction,
    selectedId,
    showFlows,
    showStays,
    showStayMesh,
    animationEnabled,
    basemapId,
  } = props;

  const sortedLocations = [...locations].sort((a, b) => a.id.localeCompare(b.id));

  return (
    <aside className={`control-panel${open ? ' open' : ''}`}>
      <div className="panel-header">
        <h1>北海道 人流可視化デモ</h1>
        <button
          type="button"
          className="panel-close"
          onClick={props.onClose}
          aria-label="操作パネルを閉じる"
        >
          ×
        </button>
      </div>

      <div className="panel-section">
        <label htmlFor="dataset-select">データセット</label>
        <select
          id="dataset-select"
          value={datasetId}
          onChange={(e) => props.onDatasetChange(e.target.value)}
        >
          {DATASETS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
      </div>

      <div className="panel-section">
        <label htmlFor="year-select">対象年</label>
        <select
          id="year-select"
          value={year}
          onChange={(e) => props.onYearChange(e.target.value)}
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}年
            </option>
          ))}
        </select>
      </div>

      <div className="panel-section">
        <label htmlFor="min-count">流動人数の下限: {minCount.toLocaleString()}人</label>
        <input
          id="min-count"
          type="range"
          min={0}
          max={maxCount}
          step={Math.max(1, Math.round(maxCount / 100))}
          value={Math.min(minCount, maxCount)}
          onChange={(e) => props.onMinCountChange(Number(e.target.value))}
        />
        <span className="hint">これ未満のフローを非表示にします</span>
      </div>

      <div className="panel-section">
        <label htmlFor="top-n">表示件数</label>
        <select
          id="top-n"
          value={topN === null ? 'all' : String(topN)}
          onChange={(e) =>
            props.onTopNChange(e.target.value === 'all' ? null : Number(e.target.value))
          }
        >
          <option value="all">すべて</option>
          {TOP_N_OPTIONS.map((n) => (
            <option key={n} value={n}>
              上位{n}件
            </option>
          ))}
        </select>
      </div>

      <div className="panel-section">
        <span className="section-label">流入・流出・両方</span>
        <div className="radio-group">
          {(
            [
              ['both', '両方'],
              ['in', '流入のみ'],
              ['out', '流出のみ'],
            ] as const
          ).map(([value, label]) => (
            <label key={value}>
              <input
                type="radio"
                name="direction"
                value={value}
                checked={direction === value}
                onChange={() => props.onDirectionChange(value)}
                disabled={!selectedId}
              />
              {label}
            </label>
          ))}
        </div>
        {!selectedId && <span className="hint">市町村を選択すると切り替えられます</span>}
      </div>

      <div className="panel-section">
        <label htmlFor="location-select">市町村選択</label>
        <select
          id="location-select"
          value={selectedId ?? ''}
          onChange={(e) => props.onSelectLocation(e.target.value || null)}
        >
          <option value="">指定なし</option>
          {sortedLocations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name} ({l.id})
            </option>
          ))}
        </select>
        <span className="hint">地図上の地点クリックでも選択できます</span>
      </div>

      <div className="panel-section">
        <label htmlFor="basemap-select">背景地図</label>
        <select
          id="basemap-select"
          value={basemapId}
          onChange={(e) => props.onBasemapChange(e.target.value)}
        >
          {BASEMAPS.map((b) => (
            <option key={b.id} value={b.id}>
              {b.label}
            </option>
          ))}
        </select>
      </div>

      <div className="panel-section">
        <span className="section-label">表示レイヤー</span>
        <div className="checkbox-group">
          <label>
            <input
              type="checkbox"
              checked={showFlows}
              onChange={(e) => props.onShowFlowsChange(e.target.checked)}
            />
            フロー(市町村間の移動)
          </label>
          {staysAvailable && (
            <label>
              <input
                type="checkbox"
                checked={showStays}
                onChange={(e) => props.onShowStaysChange(e.target.checked)}
              />
              滞留(滞在人口)
            </label>
          )}
          {stayMeshAvailable && (
            <label>
              <input
                type="checkbox"
                checked={showStayMesh}
                onChange={(e) => props.onShowStayMeshChange(e.target.checked)}
              />
              滞留メッシュ(1km)
            </label>
          )}
          <label>
            <input
              type="checkbox"
              checked={animationEnabled}
              onChange={(e) => props.onAnimationChange(e.target.checked)}
            />
            フローをアニメーション表示
          </label>
        </div>
      </div>

      <div className="panel-section">
        <button type="button" className="reset-button" onClick={props.onReset}>
          表示リセット
        </button>
      </div>

      <div className="flow-stats">表示中のフロー: {visibleFlowCount.toLocaleString()}件</div>

      <div className="panel-footer">
        <div>
          Powered by{' '}
          <a href="https://www.flowmap.blue/" target="_blank" rel="noreferrer">
            FlowmapBlue
          </a>
        </div>
        <div>
          描画には{' '}
          <a
            href="https://github.com/FlowmapBlue/flowmap.gl"
            target="_blank"
            rel="noreferrer"
          >
            flowmap.gl
          </a>{' '}
          (Apache-2.0) を使用しています。
        </div>
        <div>本デモは FlowmapBlue の公式プロジェクトではありません。</div>
        <div>
          {DATASETS.find((d) => d.id === datasetId)?.isSample
            ? '人流データは技術検証用のサンプルデータです。'
            : '人流データの出典は地図上部の注記のとおりです。'}
        </div>
      </div>
    </aside>
  );
}
