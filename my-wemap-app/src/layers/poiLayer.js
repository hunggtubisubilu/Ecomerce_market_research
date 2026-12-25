import wemapgl from 'wemap-gl-js'
import { fetchTable, rowsToPointFeatureCollection } from '../services/supabaseClient'

const SOURCE_ID = 'pois-source'
const CLUSTER_LAYER_ID = 'pois-cluster-layer'
const CLUSTER_COUNT_LAYER_ID = 'pois-cluster-count-layer'
const CIRCLE_LAYER_ID = 'pois-circle-layer'

const SAMPLE_POIS = [
  { osm_id: 'sample-poi-1', name: 'Highlands Coffee (Hoàn Kiếm)', category: 'cafe', lat: 21.029, lon: 105.852, source_type: 'simulated' },
  { osm_id: 'sample-poi-2', name: 'ĐH Quốc Gia Hà Nội', category: 'university', lat: 21.037, lon: 105.782, source_type: 'actual' },
  { osm_id: 'sample-poi-3', name: 'The Coffee House (Đống Đa)', category: 'cafe', lat: 21.018, lon: 105.827, source_type: 'simulated' },
  { osm_id: 'sample-poi-4', name: 'ĐH Bách Khoa Hà Nội', category: 'university', lat: 21.005, lon: 105.843, source_type: 'actual' },
  { osm_id: 'sample-poi-5', name: 'Bệnh viện Bạch Mai', category: 'hospital', lat: 21.002, lon: 105.841, source_type: 'actual' },
  { osm_id: 'sample-poi-6', name: 'Chợ Đồng Xuân', category: 'market', lat: 21.038, lon: 105.849, source_type: 'actual' },
]

const CATEGORY_LABELS = {
  cafe: 'Đối thủ (Quán cà phê)',
  university: 'Tiện ích (Trường ĐH/CĐ)',
  school: 'Tiện ích (Trường học)',
  hospital: 'Tiện ích (Bệnh viện)',
  market: 'Tiện ích (Chợ / TTTM)',
  office: 'Tiện ích (Văn phòng)',
}

let allPoisCache = []
let activePopup = null
let eventsBound = false

/**
 * Người 3 (feat/layer-poi/hungtn):
 * - Lớp Hệ thống POI (Clustering + Phân màu Đối thủ vs Tiện ích + Bộ lọc + Popup)
 */
export async function registerPoiLayer(map) {
  let rows = []
  try {
    const remote = await fetchTable('pois', 'select=*&limit=3000')
    if (Array.isArray(remote) && remote.length > 3) {
      rows = remote
    }
  } catch (err) {
    console.warn('[POI] Không đọc được bảng pois từ Supabase, dùng mẫu:', err.message)
  }

  if (!rows.length) rows = SAMPLE_POIS
  allPoisCache = rows
  const geojson = rowsToPointFeatureCollection(rows)

  if (!map.getSource(SOURCE_ID)) {
    map.addSource(SOURCE_ID, {
      type: 'geojson',
      data: geojson,
      cluster: true,
      clusterMaxZoom: 14,
      clusterRadius: 45,
    })
  }

  if (!map.getLayer(CLUSTER_LAYER_ID)) {
    map.addLayer({
      id: CLUSTER_LAYER_ID,
      type: 'circle',
      source: SOURCE_ID,
      filter: ['has', 'point_count'],
      paint: {
        'circle-color': ['step', ['get', 'point_count'], '#f97316', 20, '#ea580c', 50, '#dc2626'],
        'circle-radius': ['step', ['get', 'point_count'], 15, 20, 20, 50, 25],
        'circle-stroke-width': 2,
        'circle-stroke-color': '#ffffff',
      },
    })
  }

  if (!map.getLayer(CLUSTER_COUNT_LAYER_ID)) {
    map.addLayer({
      id: CLUSTER_COUNT_LAYER_ID,
      type: 'symbol',
      source: SOURCE_ID,
      filter: ['has', 'point_count'],
      layout: {
        'text-field': ['get', 'point_count_abbreviated'],
        'text-size': 12,
      },
      paint: { 'text-color': '#ffffff' },
    })
  }

  if (!map.getLayer(CIRCLE_LAYER_ID)) {
    map.addLayer({
      id: CIRCLE_LAYER_ID,
      type: 'circle',
      source: SOURCE_ID,
      filter: ['!', ['has', 'point_count']],
      paint: {
        'circle-radius': 6,
        'circle-color': [
          'match',
          ['get', 'category'],
          'cafe', '#dc2626',
          'university', '#7c3aed',
          'school', '#7c3aed',
          'hospital', '#db2777',
          'market', '#16a34a',
          '#2563eb',
        ],
        'circle-stroke-width': 1.5,
        'circle-stroke-color': '#ffffff',
      },
    })
  }

  if (!eventsBound) {
    eventsBound = true
    map.on('mouseenter', CIRCLE_LAYER_ID, () => {
      map.getCanvas().style.cursor = 'pointer'
    })
    map.on('mouseleave', CIRCLE_LAYER_ID, () => {
      map.getCanvas().style.cursor = ''
    })
    map.on('click', CIRCLE_LAYER_ID, (e) => {
      const feature = e.features?.[0]
      if (!feature) return
      const props = feature.properties || {}
      const label = CATEGORY_LABELS[props.category] || props.category || 'POI'
      const html = `
        <div style="font: 12px/1.4 system-ui, sans-serif; color: #1e293b; max-width: 220px;">
          <strong style="display:block; margin-bottom:2px;">${props.name || 'Điểm POI'}</strong>
          <div>Nhóm: ${label}</div>
          <div>Nguồn: ${props.source_type || 'OSM'}</div>
        </div>
      `
      if (activePopup) activePopup.remove()
      activePopup = new wemapgl.Popup({ closeButton: true, maxWidth: '240px' })
        .setLngLat(feature.geometry.coordinates)
        .setHTML(html)
        .addTo(map)
    })
  }

  return rows
}

export function filterPoisByCategory(map, filterType = 'ALL') {
  if (!map?.getSource(SOURCE_ID)) return allPoisCache.length
  let filtered = allPoisCache
  if (filterType === 'COMPETITOR') {
    filtered = allPoisCache.filter((p) => p.category === 'cafe')
  } else if (filterType === 'AMENITY') {
    filtered = allPoisCache.filter((p) => p.category !== 'cafe')
  } else if (filterType !== 'ALL') {
    filtered = allPoisCache.filter((p) => p.category === filterType)
  }
  map.getSource(SOURCE_ID).setData(rowsToPointFeatureCollection(filtered))
  return filtered.length
}

export function setPoiVisibility(map, visible) {
  const value = visible ? 'visible' : 'none'
  if (map.getLayer(CLUSTER_LAYER_ID)) map.setLayoutProperty(CLUSTER_LAYER_ID, 'visibility', value)
  if (map.getLayer(CLUSTER_COUNT_LAYER_ID)) map.setLayoutProperty(CLUSTER_COUNT_LAYER_ID, 'visibility', value)
  if (map.getLayer(CIRCLE_LAYER_ID)) map.setLayoutProperty(CIRCLE_LAYER_ID, 'visibility', value)
}
