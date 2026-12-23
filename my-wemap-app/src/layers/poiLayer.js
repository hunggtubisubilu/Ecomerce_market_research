import { fetchTable, rowsToPointFeatureCollection } from '../services/supabaseClient'

const SOURCE_ID = 'pois-source'
const LAYER_ID = 'pois-circle-layer'

const SAMPLE_POIS = [
  { osm_id: 'sample-poi-1', name: 'Highlands Coffee Mẫu', category: 'cafe', area_code: 'HN-SAMPLE-01', lat: 21.029, lon: 105.852 },
  { osm_id: 'sample-poi-2', name: 'ĐH Quốc Gia Mẫu', category: 'university', area_code: 'HN-SAMPLE-02', lat: 21.037, lon: 105.792 },
  { osm_id: 'sample-poi-3', name: 'The Coffee House Mẫu', category: 'cafe', area_code: 'HN-SAMPLE-03', lat: 21.018, lon: 105.827 },
]

/**
 * Người 3 phụ trách file này:
 * - Lớp Hệ thống POI (Quán cà phê đối thủ & Tiện ích: trường học, chợ, bệnh viện...)
 */
export async function registerPoiLayer(map) {
  const rows = (await fetchTable('pois', 'select=*')) || SAMPLE_POIS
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
        'circle-radius': 6,
        'circle-color': [
          'match',
          ['get', 'category'],
          'cafe', '#dc2626',       // Đối thủ cà phê: Đỏ
          'university', '#7c3aed', // Trường học: Tím
          'office', '#2563eb',     // Văn phòng: Xanh dương
          '#16a34a',               // Tiện ích khác: Xanh lá
        ],
        'circle-stroke-width': 1.5,
        'circle-stroke-color': '#ffffff',
      },
    })
  }

  return rows
}

export function setPoiVisibility(map, visible) {
  const value = visible ? 'visible' : 'none'
  if (map.getLayer(LAYER_ID)) map.setLayoutProperty(LAYER_ID, 'visibility', value)
}
