import { fetchTable, rowsToPolygonFeatureCollection } from '../services/supabaseClient'

const SOURCE_ID = 'wards-source'
const FILL_LAYER_ID = 'wards-fill-layer'
const LINE_LAYER_ID = 'wards-line-layer'

const SAMPLE_WARDS = [
  {
    area_code: 'HN-SAMPLE-01',
    name: 'Phường Mẫu A (Hoàn Kiếm)',
    unit_type: 'ward',
    area_km2: 1.2,
    population_total: 24000,
    age18_35_count: 8200,
    competitor_count: 18,
    amenity_count: 12,
    source_type: 'simulated',
    geometry: {
      type: 'Polygon',
      coordinates: [[[105.845, 21.025], [105.858, 21.025], [105.858, 21.035], [105.845, 21.035], [105.845, 21.025]]],
    },
  },
  {
    area_code: 'HN-SAMPLE-02',
    name: 'Phường Mẫu B (Cầu Giấy)',
    unit_type: 'ward',
    area_km2: 2.5,
    population_total: 45000,
    age18_35_count: 18500,
    competitor_count: 12,
    amenity_count: 22,
    source_type: 'simulated',
    geometry: {
      type: 'Polygon',
      coordinates: [[[105.785, 21.03], [105.802, 21.03], [105.802, 21.044], [105.785, 21.044], [105.785, 21.03]]],
    },
  },
  {
    area_code: 'HN-SAMPLE-03',
    name: 'Phường Mẫu C (Đống Đa)',
    unit_type: 'ward',
    area_km2: 1.8,
    population_total: 36000,
    age18_35_count: 14000,
    competitor_count: 25,
    amenity_count: 16,
    source_type: 'simulated',
    geometry: {
      type: 'Polygon',
      coordinates: [[[105.82, 21.012], [105.835, 21.012], [105.835, 21.024], [105.82, 21.024], [105.82, 21.012]]],
    },
  },
]

/**
 * Người 1 phụ trách file này:
 * - Lớp Địa giới Tỉnh + 126 Xã/Phường + Tô màu Dân số (Choropleth)
 */
export async function registerWardsLayer(map, onSelectWard) {
  const rows = (await fetchTable('wards', 'select=*')) || SAMPLE_WARDS
  const geojson = rowsToPolygonFeatureCollection(rows)

  if (!map.getSource(SOURCE_ID)) {
    map.addSource(SOURCE_ID, { type: 'geojson', data: geojson })
  }

  if (!map.getLayer(FILL_LAYER_ID)) {
    map.addLayer({
      id: FILL_LAYER_ID,
      type: 'fill',
      source: SOURCE_ID,
      paint: {
        'fill-color': [
          'interpolate',
          ['linear'],
          ['coalesce', ['get', 'population_total'], 0],
          0, '#e5e7eb',
          15000, '#bae6fd',
          30000, '#38bdf8',
          45000, '#0284c7',
          60000, '#0369a1',
        ],
        'fill-opacity': 0.55,
      },
    })
  }

  if (!map.getLayer(LINE_LAYER_ID)) {
    map.addLayer({
      id: LINE_LAYER_ID,
      type: 'line',
      source: SOURCE_ID,
      paint: {
        'line-color': '#1e293b',
        'line-width': 1.2,
      },
    })
  }

  if (typeof onSelectWard === 'function') {
    map.on('click', FILL_LAYER_ID, (e) => {
      const feature = e.features?.[0]
      if (feature?.properties) {
        onSelectWard(feature.properties)
      }
    })
  }

  return rows
}

export function setWardsVisibility(map, visible) {
  const value = visible ? 'visible' : 'none'
  if (map.getLayer(FILL_LAYER_ID)) map.setLayoutProperty(FILL_LAYER_ID, 'visibility', value)
  if (map.getLayer(LINE_LAYER_ID)) map.setLayoutProperty(LINE_LAYER_ID, 'visibility', value)
}
