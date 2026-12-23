import { fetchTable, rowsToPolygonFeatureCollection } from '../services/supabaseClient'

const SOURCE_ID = 'roads-source'
const MAIN_ROAD_LAYER_ID = 'roads-main-layer'
const ALLEY_LAYER_ID = 'roads-alley-layer'

/**
 * Người 2 phụ trách file này:
 * - Lớp Hệ thống đường phố & ngõ ngách
 * - Lưu ý: Ngõ ngách ('alley' / 'residential') dùng minzoom: 14 để không lag bản đồ
 */
export async function registerRoadsLayer(map) {
  const rows = (await fetchTable('roads', 'select=id,name,road_class,area_code,geometry')) || []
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
        'line-width': 2,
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
        'line-color': '#94a3b8',
        'line-width': 1,
        'line-dasharray': [2, 1],
      },
    })
  }

  return rows
}

export function setRoadsVisibility(map, visible) {
  const value = visible ? 'visible' : 'none'
  if (map.getLayer(MAIN_ROAD_LAYER_ID)) map.setLayoutProperty(MAIN_ROAD_LAYER_ID, 'visibility', value)
  if (map.getLayer(ALLEY_LAYER_ID)) map.setLayoutProperty(ALLEY_LAYER_ID, 'visibility', value)
}
