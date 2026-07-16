'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { StaticCsvDataSource } from '@/data/dataSource';
import { DEFAULT_DATASET_ID, datasetBaseDir, getDataset } from '@/data/datasets';
import type {
  FlowDatum,
  FlowDirection,
  LocationDatum,
  StayDatum,
  StayMeshDatum,
} from '@/types/flow';
import { filterFlows } from '@/utils/filterFlows';
import { DEFAULT_BASEMAP_ID } from './basemaps';
import ControlPanel from './ControlPanel';
import FlowMapView from './FlowMapView';

/** アプリ全体の状態(データ読込・フィルタ)を持つコンテナ */
export default function FlowMapApp() {
  const [locations, setLocations] = useState<LocationDatum[]>([]);
  const [flows, setFlows] = useState<FlowDatum[]>([]);
  const [stays, setStays] = useState<StayDatum[]>([]);
  const [stayMesh, setStayMesh] = useState<StayMeshDatum[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  // 操作パネルの状態
  const [datasetId, setDatasetId] = useState(DEFAULT_DATASET_ID);
  const [year, setYear] = useState('');
  const [minCount, setMinCount] = useState(0);
  const [topN, setTopN] = useState<number | null>(null);
  const [direction, setDirection] = useState<FlowDirection>('both');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showFlows, setShowFlows] = useState(true);
  const [showStays, setShowStays] = useState(false);
  const [showStayMesh, setShowStayMesh] = useState(false);
  const [animationEnabled, setAnimationEnabled] = useState(false);
  const [basemapId, setBasemapId] = useState(DEFAULT_BASEMAP_ID);
  // モバイル表示でのパネル開閉(PCでは常時表示)
  const [panelOpen, setPanelOpen] = useState(false);

  const dataset = getDataset(datasetId);

  useEffect(() => {
    // データソースはここで生成する。CSV以外(API等)へ切り替える場合は
    // FlowDataSource の別実装に差し替える
    const source = new StaticCsvDataSource(datasetBaseDir(getDataset(datasetId)));
    let cancelled = false;
    setLoaded(false);
    setLoadError(null);
    setSelectedId(null);

    (async () => {
      try {
        const [loc, flo, sta, mesh] = await Promise.all([
          source.loadLocations(),
          source.loadFlows(),
          source.loadStays(),
          source.loadStayMesh(),
        ]);
        if (cancelled) return;

        // 地点マスタに存在しないIDを参照する行を除外する
        const ids = new Set(loc.rows.map((l) => l.id));
        const refWarnings: string[] = [];
        const validFlows = flo.rows.filter((f) => {
          if (!ids.has(f.origin) || !ids.has(f.dest)) {
            refWarnings.push(
              `flows.csv: 地点マスタに無いID (${f.origin}→${f.dest}) のため除外しました`,
            );
            return false;
          }
          return true;
        });
        const validStays = sta.rows.filter((s) => {
          if (!ids.has(s.id)) {
            refWarnings.push(`stays.csv: 地点マスタに無いID (${s.id}) のため除外しました`);
            return false;
          }
          return true;
        });

        setLocations(loc.rows);
        setFlows(validFlows);
        setStays(validStays);
        setStayMesh(mesh.rows);
        setWarnings([
          ...loc.warnings,
          ...flo.warnings,
          ...sta.warnings,
          ...mesh.warnings,
          ...refWarnings,
        ]);

        // 対象年の初期値は「フローが存在する最新の年」。フローが無い年しか
        // ないデータでは全データの最新年にフォールバックする
        const flowYears = Array.from(new Set(validFlows.map((f) => f.time))).sort();
        const allYears = Array.from(
          new Set([
            ...flowYears,
            ...validStays.map((s) => s.time),
            ...mesh.rows.map((m) => m.time),
          ]),
        ).sort();
        setYear(flowYears[flowYears.length - 1] ?? allYears[allYears.length - 1] ?? '');
        setLoaded(true);
      } catch (e) {
        if (!cancelled) {
          setLoadError(e instanceof Error ? e.message : 'データの読み込みに失敗しました');
          setLoaded(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [datasetId]);

  // 対象年の選択肢はフロー・滞留・滞留メッシュに含まれる年の和集合
  const years = useMemo(
    () =>
      Array.from(
        new Set([
          ...flows.map((f) => f.time),
          ...stays.map((s) => s.time),
          ...stayMesh.map((m) => m.time),
        ]),
      ).sort(),
    [flows, stays, stayMesh],
  );

  const defaultYear = useMemo(() => {
    const flowYears = Array.from(new Set(flows.map((f) => f.time))).sort();
    return flowYears[flowYears.length - 1] ?? years[years.length - 1] ?? '';
  }, [flows, years]);

  // 下限値スライダーの上限として、対象年の最大流動人数を使う
  const maxCount = useMemo(() => {
    const counts = flows.filter((f) => f.time === year).map((f) => f.count);
    return counts.length > 0 ? Math.max(...counts) : 0;
  }, [flows, year]);

  const visibleFlows = useMemo(
    () => filterFlows(flows, { year, minCount, topN, direction, selectedId }),
    [flows, year, minCount, topN, direction, selectedId],
  );

  const visibleStays = useMemo(
    () => stays.filter((s) => s.time === year),
    [stays, year],
  );

  const visibleStayMesh = useMemo(
    () => stayMesh.filter((m) => m.time === year),
    [stayMesh, year],
  );

  // データセット切替時にフィルタを初期化する
  const handleDatasetChange = useCallback((id: string) => {
    setDatasetId(id);
    setMinCount(0);
    setTopN(null);
    setDirection('both');
    setSelectedId(null);
  }, []);

  const handleReset = useCallback(() => {
    setYear(defaultYear);
    setMinCount(0);
    setTopN(null);
    setDirection('both');
    setSelectedId(null);
    setShowFlows(true);
    setShowStays(false);
    setShowStayMesh(false);
    setAnimationEnabled(false);
    setBasemapId(DEFAULT_BASEMAP_ID);
  }, [defaultYear]);

  return (
    <div className="app">
      <div className="map-area">
        {loaded && !loadError && (
          <FlowMapView
            locations={locations}
            flows={visibleFlows}
            stays={visibleStays}
            stayMesh={visibleStayMesh}
            showFlows={showFlows}
            showStays={showStays}
            showStayMesh={showStayMesh}
            animationEnabled={animationEnabled}
            basemapId={basemapId}
            selectedId={selectedId}
            onSelectLocation={setSelectedId}
          />
        )}
        <div className={dataset.isSample ? 'sample-banner' : 'source-banner'}>
          {dataset.notice}
        </div>
        {loadError && (
          <div className="load-error">
            <strong>データを読み込めませんでした</strong>
            <div>{loadError}</div>
          </div>
        )}
        {loaded && !loadError && showFlows && visibleFlows.length === 0 && (
          <div className="empty-notice">条件に一致するフローがありません</div>
        )}
        {warnings.length > 0 && (
          <details className="data-warnings">
            <summary>データ読込の警告 ({warnings.length}件)</summary>
            <ul>
              {warnings.slice(0, 20).map((w, i) => (
                <li key={i}>{w}</li>
              ))}
              {warnings.length > 20 && <li>ほか {warnings.length - 20} 件</li>}
            </ul>
          </details>
        )}
        <button
          type="button"
          className="panel-toggle"
          onClick={() => setPanelOpen(true)}
          aria-label="操作パネルを開く"
        >
          ☰ 設定
        </button>
      </div>
      <ControlPanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        datasetId={datasetId}
        onDatasetChange={handleDatasetChange}
        locations={locations}
        years={years}
        maxCount={maxCount}
        visibleFlowCount={visibleFlows.length}
        staysAvailable={stays.length > 0}
        stayMeshAvailable={stayMesh.length > 0}
        year={year}
        minCount={minCount}
        topN={topN}
        direction={direction}
        selectedId={selectedId}
        showFlows={showFlows}
        showStays={showStays}
        showStayMesh={showStayMesh}
        animationEnabled={animationEnabled}
        basemapId={basemapId}
        onBasemapChange={setBasemapId}
        onShowStayMeshChange={setShowStayMesh}
        onYearChange={setYear}
        onMinCountChange={setMinCount}
        onTopNChange={setTopN}
        onDirectionChange={setDirection}
        onSelectLocation={setSelectedId}
        onShowFlowsChange={setShowFlows}
        onShowStaysChange={setShowStays}
        onAnimationChange={setAnimationEnabled}
        onReset={handleReset}
      />
    </div>
  );
}
