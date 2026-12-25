import { fetchTable, rowsToPolygonFeatureCollection } from '../services/supabaseClient'
import { createCircleGeoJSON, filterPointsWithinRadius } from '../services/spatialQuery'

const SOURCE_ID = 'roads-source'
const MAIN_ROAD_LAYER_ID = 'roads-main-layer'
const ALLEY_LAYER_ID = 'roads-alley-layer'

const RADIUS_SOURCE_ID = 'radius-query-source'
const RADIUS_FILL_LAYER_ID = 'radius-query-fill'
const RADIUS_LINE_LAYER_ID = 'radius-query-line'

// Dữ liệu mẫu trục đường chính & ngõ tiêu biểu tại Hà Nội (dùng khi bảng roads trên DB chưa nạp)
const SAMPLE_ROADS = [
  {
    id: 'sample-road-1',
    name: 'Phố Duy Tân (Trục chính)',
    road_class: 'primary',
    geometry: { type: 'LineString', coordinates: [[105.7805, 21.0312], [105.7885, 21.0312], [105.7928, 21.0315]] },
  },
  {
    id: 'sample-road-2',
    name: 'Đường Xuân Thủy – Cầu Giấy',
    road_class: 'primary',
    geometry: { type: 'LineString', coordinates: [[105.7795, 21.0368], [105.7895, 21.0366], [105.7995, 21.0332]] },
  },
  {
    id: 'sample-road-3',
    name: 'Đường Phạm Hùng',
    road_class: 'primary',
    geometry: { type: 'LineString', coordinates: [[105.7792, 21.022], [105.7802, 21.0368], [105.781, 21.0445]] },
  },
  {
    id: 'sample-road-4',
    name: 'Ngõ 76 Duy Tân (Khu dân cư)',
    road_class: 'alley',
    geometry: { type: 'LineString', coordinates: [[105.7852, 21.0312], [105.7852, 21.0285], [105.787, 21.0282]] },
  },
  {
    id: 'sample-road-5',
    name: 'Ngõ 165 Cầu Giấy (Ngõ ngách)',
    road_class: 'alley',
    geometry: { type: 'LineString', coordinates: [[105.7945, 21.0352], [105.7942, 21.0325], [105.7962, 21.0318]] },
  },
  {
    id: 'sample-road-6',
    name: 'Phố Tràng Tiền – Hàng Bài',
    road_class: 'secondary',
    geometry: { type: 'LineString', coordinates: [[105.8522, 21.0246], [105.8588, 21.0248]] },
  },
]

/**
 * Người 2 (feat/layer-roads/hungtn):
 * - Lớp Hệ thống đường phố & ngõ ngách (phân cấp zoom: đường chính >= 10, ngõ >= 14)
 * - Hỗ trợ vẽ & truy vấn theo Điểm + Bán kính (500m / 1km)
 */
export async function registerRoadsLayer(map) {
  let rows = []
  try {
    const remote = await fetchTable('roads', 'select=id,name,road_class,area_code,geometry&limit=2500')
    if (Array.isArray(remote) && remote.length > 0) {
      rows = remote
    }
  } catch (err) {
    console.warn('[Roads] Không đọc được bảng roads từ Supabase, dùng mẫu fallback:', err.message)
  }

  if (!rows.length) rows = SAMPLE_ROADS
  const geojson = rowsToPolygonFeatureCollection(rows)

  if (!map.getSource(SOURCE_ID)) {
    map.addSource(SOURCE_ID, { type: 'geojson', data: geojson })
  }

  if (!map.getLayer(MAIN_ROAD_LAYER_ID)) {
    map.addLayer({
      id: MAIN_ROAD_LAYER_ID,
      type: 'line',
      source: SOURCE_ID,
      minzoom: 10,
      filter: ['in', ['get', 'road_class'], ['literal', ['primary', 'secondary']]],
      paint: {
        'line-color': '#f59e0b',
        'line-width': 2.6,
        'line-opacity': 0.85,
      },
    })
  }

  if (!map.getLayer(ALLEY_LAYER_ID)) {
    map.addLayer({
      id: ALLEY_LAYER_ID,
      type: 'line',
      source: SOURCE_ID,
      minzoom: 14,
      filter: ['in', ['get', 'road_class'], ['literal', ['residential', 'alley']]],
      paint: {
        'line-color': '#64748b',
        'line-width': 1.5,
        'line-dasharray': [2, 1.5],
      },
    })
  }

  return rows
}

export function drawRadiusCircle(map, centerLon, centerLat, radiusMeters = 500) {
  if (!map) return
  const circleData = createCircleGeoJSON(centerLon, centerLat, radiusMeters)

  if (!map.getSource(RADIUS_SOURCE_ID)) {
    map.addSource(RADIUS_SOURCE_ID, { type: 'geojson', data: circleData })
  } else {
    map.getSource(RADIUS_SOURCE_ID).setData(circleData)
  }

  if (!map.getLayer(RADIUS_FILL_LAYER_ID)) {
    map.addLayer({
      id: RADIUS_FILL_LAYER_ID,
      type: 'fill',
      source: RADIUS_SOURCE_ID,
      paint: {
        'fill-color': '#f97316',
        'fill-opacity': 0.16,
      },
    })
  }

  if (!map.getLayer(RADIUS_LINE_LAYER_ID)) {
    map.addLayer({
      id: RADIUS_LINE_LAYER_ID,
      type: 'line',
      source: RADIUS_SOURCE_ID,
      paint: {
        'line-color': '#ea580c',
        'line-width': 2,
        'line-dasharray': [3, 2],
      },
    })
  }
}

export function clearRadiusCircle(map) {
  if (!map) return
  if (map.getSource(RADIUS_SOURCE_ID)) {
    map.getSource(RADIUS_SOURCE_ID).setData({ type: 'FeatureCollection', features: [] })
  }
}

export function queryPointRadiusStats(centerLon, centerLat, radiusMeters, pois = [], companies = []) {
  const poisInRadius = filterPointsWithinRadius(pois, centerLon, centerLat, radiusMeters)
  const companiesInRadius = filterPointsWithinRadius(companies, centerLon, centerLat, radiusMeters)
  const cafesInRadius = poisInRadius.filter((p) => p.category === 'cafe')
  const amenitiesInRadius = poisInRadius.filter((p) => p.category !== 'cafe')
  return {
    centerLon,
    centerLat,
    radiusMeters,
    cafesInRadius,
    amenitiesInRadius,
    companiesInRadius,
  }
}

export function setRoadsVisibility(map, visible) {
  const value = visible ? 'visible' : 'none'
  if (map.getLayer(MAIN_ROAD_LAYER_ID)) map.setLayoutProperty(MAIN_ROAD_LAYER_ID, 'visibility', value)
  if (map.getLayer(ALLEY_LAYER_ID)) map.setLayoutProperty(ALLEY_LAYER_ID, 'visibility', value)
}
