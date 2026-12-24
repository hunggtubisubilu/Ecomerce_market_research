import { fetchTable, rowsToPolygonFeatureCollection } from '../services/supabaseClient'
import {
  filterPointsInPolygon,
  getGeometryBounds,
  normalizeVietnamese,
} from '../services/spatialQuery'

const SOURCE_ID = 'wards-source'
const PROVINCE_LAYER_ID = 'province-line-layer'
const FILL_LAYER_ID = 'wards-fill-layer'
const LINE_LAYER_ID = 'wards-line-layer'
const SELECTED_LAYER_ID = 'wards-selected-layer'

export const POPULATION_LEGEND = [
  { label: 'Thiếu dữ liệu (NULL)', color: '#cbd5e1' },
  { label: '< 15.000 dân', color: '#bae6fd' },
  { label: '15.000 – 30.000', color: '#38bdf8' },
  { label: '30.000 – 45.000', color: '#0284c7' },
  { label: '> 45.000 dân', color: '#0369a1' },
]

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
 * - Tìm kiếm phường/xã (có dấu & không dấu) + flyTo/fitBounds
 * - Truy vấn theo Polygon phường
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
          'case',
          ['==', ['get', 'population_total'], null],
          '#cbd5e1',
          [
            'step',
            ['get', 'population_total'],
            '#bae6fd',
            15000, '#38bdf8',
            30000, '#0284c7',
            45000, '#0369a1',
          ],
        ],
        'fill-opacity': 0.55,
      },
    })
  }

  if (!map.getLayer(PROVINCE_LAYER_ID)) {
    map.addLayer({
      id: PROVINCE_LAYER_ID,
      type: 'line',
      source: SOURCE_ID,
      paint: {
        'line-color': '#0f172a',
        'line-width': 2.2,
        'line-opacity': 0.35,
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

  if (!map.getLayer(SELECTED_LAYER_ID)) {
    map.addLayer({
      id: SELECTED_LAYER_ID,
      type: 'line',
      source: SOURCE_ID,
      filter: ['==', ['get', 'area_code'], ''],
      paint: {
        'line-color': '#f59e0b',
        'line-width': 3.5,
      },
    })
  }

  map.on('mouseenter', FILL_LAYER_ID, () => {
    map.getCanvas().style.cursor = 'pointer'
  })
  map.on('mouseleave', FILL_LAYER_ID, () => {
    map.getCanvas().style.cursor = ''
  })

  if (typeof onSelectWard === 'function') {
    map.on('click', FILL_LAYER_ID, (e) => {
      const feature = e.features?.[0]
      if (!feature?.properties?.area_code) return
      const fullWard = rows.find((w) => w.area_code === feature.properties.area_code) || {
        ...feature.properties,
        geometry: feature.geometry,
      }
      highlightWard(map, fullWard.area_code)
      onSelectWard(fullWard)
    })
  }

  return rows
}

export function highlightWard(map, areaCode) {
  if (map?.getLayer(SELECTED_LAYER_ID)) {
    map.setFilter(SELECTED_LAYER_ID, ['==', ['get', 'area_code'], areaCode || ''])
  }
}

export function focusWardOnMap(map, ward) {
  if (!map || !ward) return
  highlightWard(map, ward.area_code)
  const bounds = getGeometryBounds(ward.geometry)
  if (bounds) {
    map.fitBounds(bounds, { padding: 60, maxZoom: 15, duration: 800 })
  }
}

export function searchWards(wards, keyword) {
  const q = normalizeVietnamese(keyword)
  if (!q) return []
  return (wards || [])
    .filter((w) => normalizeVietnamese(w.name).includes(q) || normalizeVietnamese(w.area_code).includes(q))
    .slice(0, 8)
}

/**
 * Truy vấn theo Polygon: Thống kê toàn bộ POI & Công ty nằm trong ranh giới phường.
 */
export function queryWardEntities(ward, pois = [], companies = []) {
  if (!ward?.geometry) {
    return { poisInside: [], cafesInside: [], amenitiesInside: [], companiesInside: [] }
  }
  const poisInside = filterPointsInPolygon(pois, ward.geometry)
  const companiesInside = filterPointsInPolygon(companies, ward.geometry)
  const cafesInside = poisInside.filter((p) => p.category === 'cafe')
  const amenitiesInside = poisInside.filter((p) => p.category !== 'cafe')
  return { poisInside, cafesInside, amenitiesInside, companiesInside }
}

export function setProvinceVisibility(map, visible) {
  const value = visible ? 'visible' : 'none'
  if (map.getLayer(PROVINCE_LAYER_ID)) map.setLayoutProperty(PROVINCE_LAYER_ID, 'visibility', value)
}

export function setWardsVisibility(map, visible) {
  const value = visible ? 'visible' : 'none'
  if (map.getLayer(LINE_LAYER_ID)) map.setLayoutProperty(LINE_LAYER_ID, 'visibility', value)
  if (map.getLayer(SELECTED_LAYER_ID)) map.setLayoutProperty(SELECTED_LAYER_ID, 'visibility', value)
}

export function setPopulationVisibility(map, visible) {
  const value = visible ? 'visible' : 'none'
  if (map.getLayer(FILL_LAYER_ID)) map.setLayoutProperty(FILL_LAYER_ID, 'visibility', value)
}
