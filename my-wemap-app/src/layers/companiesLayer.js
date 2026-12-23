import { fetchTable, rowsToPointFeatureCollection } from '../services/supabaseClient'

const SOURCE_ID = 'companies-source'
const LAYER_ID = 'companies-circle-layer'

const SAMPLE_COMPANIES = [
  { tax_code: '0100000001', name: 'Công ty Công nghệ Mẫu A', industry: 'CNTT', address: 'Cầu Giấy, Hà Nội', area_code: 'HN-SAMPLE-02', lat: 21.035, lon: 105.795 },
  { tax_code: '0100000002', name: 'Công ty Thương mại Mẫu B', industry: 'Thương mại', address: 'Hoàn Kiếm, Hà Nội', area_code: 'HN-SAMPLE-01', lat: 21.031, lon: 105.850 },
]

/**
 * Người 4 phụ trách file này:
 * - Lớp Các công ty trong tỉnh (đã thu thập tọa độ)
 */
export async function registerCompaniesLayer(map) {
  const rows = (await fetchTable('companies', 'select=*')) || SAMPLE_COMPANIES
  const geojson = rowsToPointFeatureCollection(rows)

  if (!map.getSource(SOURCE_ID)) {
    map.addSource(SOURCE_ID, { type: 'geojson', data: geojson })
  }

  if (!map.getLayer(LAYER_ID)) {
    map.addLayer({
      id: LAYER_ID,
      type: 'circle',
      source: SOURCE_ID,
      paint: {
        'circle-radius': 5.5,
        'circle-color': '#0f766e', // Màu xanh ngọc phân biệt với POI
        'circle-stroke-width': 1.5,
        'circle-stroke-color': '#ffffff',
      },
    })
  }

  return rows
}

export function setCompaniesVisibility(map, visible) {
  const value = visible ? 'visible' : 'none'
  if (map.getLayer(LAYER_ID)) map.setLayoutProperty(LAYER_ID, 'visibility', value)
}
