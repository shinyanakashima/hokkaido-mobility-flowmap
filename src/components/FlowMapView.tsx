'use client';

import { useMemo, useState } from 'react';
import DeckGL from '@deck.gl/react';
import type { Layer, MapViewState, PickingInfo } from '@deck.gl/core';
import { PolygonLayer, ScatterplotLayer } from '@deck.gl/layers';
import { FlowmapLayer, PickingType } from '@flowmap.gl/layers';
import type { FlowmapLayerPickingInfo } from '@flowmap.gl/layers';
import { Map as MapGL } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { FlowDatum, LocationDatum, StayDatum, StayMeshDatum } from '@/types/flow';
import { meshToBounds } from '@/utils/meshCode';
import { MESH_COLOR_GRADIENT, meshColor } from '@/utils/colorScale';
import { getBasemap } from './basemaps';

// 北海道全域が収まる初期ビュー
const INITIAL_VIEW_STATE: MapViewState = {
  latitude: 43.5,
  longitude: 142.9,
  zoom: 5.8,
  pitch: 0,
  bearing: 0,
};

interface StayPoint extends StayDatum {
  name: string;
  lat: number;
  lon: number;
}

interface MeshCell {
  meshcode: string;
  count: number;
  polygon: [number, number][];
}

type TooltipState =
  | { kind: 'location'; x: number; y: number; name: string; incoming: number; outgoing: number }
  | { kind: 'flow'; x: number; y: number; originName: string; destName: string; count: number }
  | { kind: 'stay'; x: number; y: number; name: string; count: number }
  | { kind: 'mesh'; x: number; y: number; meshcode: string; count: number };

interface Props {
  locations: LocationDatum[];
  flows: FlowDatum[];
  stays: StayDatum[];
  stayMesh: StayMeshDatum[];
  showFlows: boolean;
  showStays: boolean;
  showStayMesh: boolean;
  animationEnabled: boolean;
  basemapId: string;
  selectedId: string | null;
  onSelectLocation: (id: string | null) => void;
}

/** deck.gl + FlowmapLayer による地図描画 */
export default function FlowMapView(props: Props) {
  const {
    locations,
    flows,
    stays,
    stayMesh,
    showFlows,
    showStays,
    showStayMesh,
    animationEnabled,
    basemapId,
    selectedId,
    onSelectLocation,
  } = props;

  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [mapError, setMapError] = useState(false);
  const [mapLoaded, setMapLoaded] = useState(false);
  const basemap = getBasemap(basemapId);

  const locationById = useMemo(
    () => new Map(locations.map((l) => [l.id, l])),
    [locations],
  );

  // 滞留データに座標と名称を付与する
  const stayPoints = useMemo<StayPoint[]>(
    () =>
      stays.flatMap((s) => {
        const loc = locationById.get(s.id);
        return loc ? [{ ...s, name: loc.name, lat: loc.lat, lon: loc.lon }] : [];
      }),
    [stays, locationById],
  );

  // 滞留人数の最大値が半径約36kmの円になるようスケールを決める
  const stayRadiusScale = useMemo(() => {
    const max = Math.max(0, ...stayPoints.map((s) => s.count));
    return max > 0 ? 36000 / Math.sqrt(max) : 1;
  }, [stayPoints]);

  // メッシュコードを矩形ポリゴンに変換する(不正コードは読込時に除外済み)
  const meshCells = useMemo<MeshCell[]>(
    () =>
      stayMesh.flatMap((m) => {
        const b = meshToBounds(m.meshcode);
        if (!b) return [];
        return [
          {
            meshcode: m.meshcode,
            count: m.count,
            polygon: [
              [b.west, b.south],
              [b.east, b.south],
              [b.east, b.north],
              [b.west, b.north],
            ] as [number, number][],
          },
        ];
      }),
    [stayMesh],
  );

  const meshMaxCount = useMemo(
    () => Math.max(0, ...meshCells.map((m) => m.count)),
    [meshCells],
  );

  const layers = useMemo(() => {
    const result: Layer[] = [];

    if (showStayMesh && meshCells.length > 0 && meshMaxCount > 0) {
      result.push(
        new PolygonLayer<MeshCell>({
          id: 'stay-mesh',
          data: meshCells,
          getPolygon: (d) => d.polygon,
          // 滞在人口は裾の広い分布のため対数スケールで色分けする
          getFillColor: (d) => {
            const t = Math.log10(1 + d.count) / Math.log10(1 + meshMaxCount);
            return [...meshColor(t), Math.round(90 + 130 * t)];
          },
          // ズーム時にセル境界が分かるよう薄い枠線を付ける
          stroked: true,
          getLineColor: basemap.dark ? [0, 0, 0, 70] : [255, 255, 255, 90],
          lineWidthMinPixels: 0.5,
          pickable: true,
          onHover: (info: PickingInfo<MeshCell>) => {
            if (info.object) {
              setTooltip({
                kind: 'mesh',
                x: info.x,
                y: info.y,
                meshcode: info.object.meshcode,
                count: info.object.count,
              });
            } else {
              setTooltip(null);
            }
          },
        }),
      );
    }

    if (showStays && stayPoints.length > 0) {
      result.push(
        new ScatterplotLayer<StayPoint>({
          id: 'stays',
          data: stayPoints,
          getPosition: (d) => [d.lon, d.lat],
          getRadius: (d) => Math.sqrt(d.count) * stayRadiusScale,
          radiusUnits: 'meters',
          getFillColor: [242, 140, 40, 70],
          getLineColor: [220, 110, 20, 180],
          stroked: true,
          lineWidthMinPixels: 1,
          pickable: true,
          onHover: (info: PickingInfo<StayPoint>) => {
            if (info.object) {
              setTooltip({
                kind: 'stay',
                x: info.x,
                y: info.y,
                name: info.object.name,
                count: info.object.count,
              });
            } else {
              setTooltip(null);
            }
          },
        }),
      );
    }

    if (showFlows) {
      result.push(
        new FlowmapLayer<LocationDatum, FlowDatum>({
          id: 'flowmap',
          data: { locations, flows },
          pickable: true,
          // 暗い背景(ダーク・衛星写真)ではダーク配色に切り替える
          darkMode: basemap.dark,
          colorScheme: 'Teal',
          clusteringEnabled: false,
          locationTotalsEnabled: true,
          // 弱いフローは色を沈めるのではなく透明にする(高密度データ対策)
          fadeOpacityEnabled: true,
          flowLinesRenderingMode: animationEnabled ? 'animated-straight' : 'curved',
          getLocationId: (l) => l.id,
          getLocationLat: (l) => l.lat,
          getLocationLon: (l) => l.lon,
          getLocationName: (l) => l.name,
          getFlowOriginId: (f) => f.origin,
          getFlowDestId: (f) => f.dest,
          getFlowMagnitude: (f) => f.count,
          onHover: (info: FlowmapLayerPickingInfo<LocationDatum, FlowDatum> | undefined) => {
            const obj = info?.object;
            if (!obj) {
              setTooltip(null);
              return;
            }
            if (obj.type === PickingType.LOCATION) {
              setTooltip({
                kind: 'location',
                x: info.x,
                y: info.y,
                name: obj.name,
                incoming: obj.totals.incomingCount,
                outgoing: obj.totals.outgoingCount,
              });
            } else {
              const origin = obj.origin as LocationDatum;
              const dest = obj.dest as LocationDatum;
              setTooltip({
                kind: 'flow',
                x: info.x,
                y: info.y,
                originName: origin.name ?? String(origin.id),
                destName: dest.name ?? String(dest.id),
                count: obj.count,
              });
            }
          },
          onClick: (info: FlowmapLayerPickingInfo<LocationDatum, FlowDatum>) => {
            // 地点クリックで選択をトグルする
            if (info.object?.type === PickingType.LOCATION) {
              const id = String(info.object.id);
              onSelectLocation(id === selectedId ? null : id);
            }
          },
        }) as unknown as Layer,
      );
    }

    // 選択中の地点にリングを表示する
    const selected = selectedId ? locationById.get(selectedId) : undefined;
    if (selected) {
      result.push(
        new ScatterplotLayer<LocationDatum>({
          id: 'selected-ring',
          data: [selected],
          getPosition: (d) => [d.lon, d.lat],
          getRadius: 20,
          radiusUnits: 'pixels',
          filled: false,
          stroked: true,
          getLineColor: [230, 80, 60, 220],
          lineWidthMinPixels: 2.5,
        }),
      );
    }

    return result;
  }, [
    locations,
    flows,
    stayPoints,
    stayRadiusScale,
    meshCells,
    meshMaxCount,
    showFlows,
    showStays,
    showStayMesh,
    animationEnabled,
    basemap.dark,
    selectedId,
    locationById,
    onSelectLocation,
  ]);

  return (
    <>
      <DeckGL
        initialViewState={INITIAL_VIEW_STATE}
        controller={true}
        layers={layers}
        onClick={(info) => {
          // 何もない場所のクリックで選択を解除する
          if (!info.layer) {
            onSelectLocation(null);
          }
        }}
        style={{ position: 'absolute', inset: '0' }}
      >
        <MapGL
          mapStyle={basemap.style}
          reuseMaps
          // タイル取得失敗時もフロー描画は継続する(初回読込前のみ通知)
          onLoad={() => setMapLoaded(true)}
          onError={() => setMapError(true)}
        />
      </DeckGL>
      {mapError && !mapLoaded && (
        <div className="no-token-notice">
          背景地図の読み込みに失敗しました(フロー表示は動作します)
        </div>
      )}
      {showStayMesh && meshCells.length > 0 && meshMaxCount > 0 && (
        <div className="mesh-legend">
          <div className="mesh-legend-title">滞留人数(対数スケール)</div>
          <div className="mesh-legend-bar" style={{ background: MESH_COLOR_GRADIENT }} />
          <div className="mesh-legend-labels">
            <span>少</span>
            <span>{meshMaxCount.toLocaleString()}人</span>
          </div>
        </div>
      )}
      {tooltip && (
        <div className="map-tooltip" style={{ left: tooltip.x + 12, top: tooltip.y + 12 }}>
          {tooltip.kind === 'location' && (
            <>
              <div className="tooltip-title">{tooltip.name}</div>
              <div>流入: {tooltip.incoming.toLocaleString()}人</div>
              <div>流出: {tooltip.outgoing.toLocaleString()}人</div>
            </>
          )}
          {tooltip.kind === 'flow' && (
            <>
              <div className="tooltip-title">
                {tooltip.originName} → {tooltip.destName}
              </div>
              <div>流動人数: {tooltip.count.toLocaleString()}人</div>
            </>
          )}
          {tooltip.kind === 'stay' && (
            <>
              <div className="tooltip-title">{tooltip.name}</div>
              <div>滞留人数: {tooltip.count.toLocaleString()}人</div>
            </>
          )}
          {tooltip.kind === 'mesh' && (
            <>
              <div className="tooltip-title">メッシュ {tooltip.meshcode}</div>
              <div>滞留人数: {tooltip.count.toLocaleString()}人</div>
            </>
          )}
        </div>
      )}
    </>
  );
}
