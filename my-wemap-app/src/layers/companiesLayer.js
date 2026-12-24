import wemapgl from 'wemap-gl-js'
import { fetchTable, rowsToPointFeatureCollection } from '../services/supabaseClient'
import fallbackCompanies from '../data/companiesHanoi.json'

const SOURCE_ID = 'companies-source'
const CLUSTER_LAYER_ID = 'companies-cluster-layer'
const CLUSTER_COUNT_LAYER_ID = 'companies-cluster-count-layer'
const CIRCLE_LAYER_ID = 'companies-circle-layer'
const HIGHLIGHT_SOURCE_ID = 'companies-highlight-source'
const HIGHLIGHT_LAYER_ID = 'companies-highlight-layer'

const ALL_COMPANY_LAYER_IDS = [
  CLUSTER_LAYER_ID,
  CLUSTER_COUNT_LAYER_ID,
  CIRCLE_LAYER_ID,
  HIGHLIGHT_LAYER_ID,
]

const SOURCE_TYPE_LABELS = {
  actual: 'Thực tế',
  estimated: 'Ước tính',
  simulated: 'Dữ liệu mẫu',
  missing: 'Thiếu dữ liệu',
}

let cachedCompanies = []
let activePopup = null
let eventsBound = false

/**
 * Chuẩn hóa nguồn dữ liệu công ty:
 * - Nếu Supabase có dữ liệu thật (> 2 dòng hoặc không phải toàn dữ liệu mẫu), dùng Supabase.
 * - Nếu chưa có .env hoặc Supabase chỉ đang giữ 2 công ty mẫu ban đầu, dùng companiesHanoi.json
 *   để bản đồ hiển thị ngay tệp công ty Hà Nội đã geocode & lọc BBox.
 */
async function loadCompaniesData() {
  try {
    const remoteRows = await fetchTable('companies', 'select=*')
    if (Array.isArray(remoteRows) && remoteRows.length > 0) {
      const hasRealRows = remoteRows.some((r) => r.source_type && r.source_type !== 'simulated')
      if (hasRealRows || remoteRows.length > 2) {
        console.info(`[Companies] Nạp ${remoteRows.length} công ty từ Supabase.`)
        return remoteRows
      }
      console.info(
        `[Companies] Supabase đang chỉ có ${remoteRows.length} bản ghi mẫu — tạm dùng ${fallbackCompanies.length} công ty Hà Nội đã geocode.`
      )
    }
  } catch (err) {
    console.warn('[Companies] Không đọc được bảng companies từ Supabase, dùng fallback local:', err.message)
  }

  return Array.isArray(fallbackCompanies) ? fallbackCompanies : []
}

function createPopupElement(props, callbacks = {}) {
  const container = document.createElement('div')
  container.className = 'company-popup'

  const header = document.createElement('div')
  header.className = 'company-popup-header'

  const title = document.createElement('h4')
  title.className = 'company-popup-title'
  title.textContent = props.name || 'Công ty chưa rõ tên'
  header.appendChild(title)

  const badge = document.createElement('span')
  badge.className = 'company-popup-badge'
  badge.textContent = props.industry || 'Chưa phân loại'
  header.appendChild(badge)

  container.appendChild(header)

  const metaList = document.createElement('div')
  metaList.className = 'company-popup-meta'

  const addRow = (label, value) => {
    const row = document.createElement('p')
    const strong = document.createElement('strong')
    strong.textContent = `${label}: `
    row.appendChild(strong)
    row.appendChild(document.createTextNode(value))
    metaList.appendChild(row)
  }

  addRow('Địa chỉ', props.address || 'Chưa cập nhật trên OSM')
  if (props.tax_code) addRow('Mã số thuế', String(props.tax_code))
  if (props.osm_id) addRow('OSM ID', String(props.osm_id))

  const lat = Number(props.lat)
  const lon = Number(props.lon)
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    addRow('Tọa độ', `${lat.toFixed(5)}, ${lon.toFixed(5)}`)
  }

  const website = typeof props.website === 'string' ? props.website.trim() : ''
  if (/^https?:\/\//i.test(website)) {
    const row = document.createElement('p')
    const strong = document.createElement('strong')
    strong.textContent = 'Website: '
    const link = document.createElement('a')
    link.href = website
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.textContent = website.replace(/^https?:\/\//i, '').slice(0, 36)
    link.style.color = '#0f766e'
    row.appendChild(strong)
    row.appendChild(link)
    metaList.appendChild(row)
  }

  const sourceLabel = props.osm_id
    ? 'OpenStreetMap (Thực tế)'
    : SOURCE_TYPE_LABELS[props.source_type] || props.source_type || 'Không rõ'
  addRow('Nguồn', sourceLabel)
  container.appendChild(metaList)

  const actions = document.createElement('div')
  actions.className = 'company-popup-actions'

  if (typeof callbacks.onPinLocation === 'function' && Number.isFinite(lat) && Number.isFinite(lon)) {
    const pinBtn = document.createElement('button')
    pinBtn.type = 'button'
    pinBtn.className = 'company-popup-btn company-popup-btn--pin'
    pinBtn.textContent = 'Ghim khảo sát'
    pinBtn.addEventListener('click', () => {
      callbacks.onPinLocation({
        name: props.name || 'Điểm gần công ty',
        address: props.address || '',
        note: `Gần cụm ${props.industry || 'văn phòng'}`,
        lat,
        lon,
        source: 'company',
      })
      activePopup?.remove()
    })
    actions.appendChild(pinBtn)
  }

  if (typeof callbacks.onRouteTo === 'function' && Number.isFinite(lat) && Number.isFinite(lon)) {
    const routeBtn = document.createElement('button')
    routeBtn.type = 'button'
    routeBtn.className = 'company-popup-btn company-popup-btn--route'
    routeBtn.textContent = 'Chỉ đường (WeMap)'
    routeBtn.addEventListener('click', () => {
      callbacks.onRouteTo({
        name: props.name || 'Công ty đã chọn',
        lat,
        lon,
      })
      activePopup?.remove()
    })
    actions.appendChild(routeBtn)
  }

  if (actions.childNodes.length > 0) {
    container.appendChild(actions)
  }

  return container
}

function bindCompanyInteractions(map, callbacks = {}) {
  if (eventsBound) return
  eventsBound = true

  // Click cụm cluster -> zoom mượt vào cụm
  map.on('click', CLUSTER_LAYER_ID, (e) => {
    const features = map.queryRenderedFeatures(e.point, { layers: [CLUSTER_LAYER_ID] })
    const clusterFeature = features?.[0]
    if (!clusterFeature) return
    const clusterId = clusterFeature.properties?.cluster_id
    const source = map.getSource(SOURCE_ID)
    if (!source || typeof source.getClusterExpansionZoom !== 'function') return

    source.getClusterExpansionZoom(clusterId, (err, zoom) => {
      if (err) return
      map.easeTo({
        center: clusterFeature.geometry.coordinates,
        zoom: Math.min(zoom + 0.5, 16),
      })
    })
  })

  // Click từng điểm công ty -> mở Popup thông tin + nút Ghim & Chỉ đường
  map.on('click', CIRCLE_LAYER_ID, (e) => {
    const feature = e.features?.[0]
    if (!feature?.properties || !feature?.geometry?.coordinates) return

    const coords = feature.geometry.coordinates.slice()
    const popupContent = createPopupElement(feature.properties, callbacks)

    activePopup?.remove()
    activePopup = new wemapgl.Popup({ offset: 12, maxWidth: '300px', closeButton: true })
      .setLngLat(coords)
      .setDOMContent(popupContent)
      .addTo(map)
  })

  for (const layerId of [CLUSTER_LAYER_ID, CIRCLE_LAYER_ID]) {
    map.on('mouseenter', layerId, () => {
      map.getCanvas().style.cursor = 'pointer'
    })
    map.on('mouseleave', layerId, () => {
      map.getCanvas().style.cursor = ''
    })
  }
}

/**
 * Người 4 phụ trách file này:
 * - Lớp Các công ty trong tỉnh (đã thu thập tọa độ, geocode & lọc BBox Hà Nội)
 * - Hỗ trợ clustering, Popup chi tiết, lọc theo ngành nghề và truy vấn bán kính Haversine
 */
export async function registerCompaniesLayer(map, callbacks = {}) {
  eventsBound = false
  const rows = await loadCompaniesData()
  cachedCompanies = rows
  const geojson = rowsToPointFeatureCollection(rows)

  if (!map.getSource(SOURCE_ID)) {
    map.addSource(SOURCE_ID, {
      type: 'geojson',
      data: geojson,
      cluster: true,
      clusterMaxZoom: 13,
      clusterRadius: 42,
    })
  } else {
    map.getSource(SOURCE_ID).setData(geojson)
  }

  if (!map.getLayer(CLUSTER_LAYER_ID)) {
    map.addLayer({
      id: CLUSTER_LAYER_ID,
      type: 'circle',
      source: SOURCE_ID,
      filter: ['has', 'point_count'],
      paint: {
        'circle-color': [
          'step',
          ['get', 'point_count'],
          '#14b8a6',
          10, '#0d9488',
          30, '#0f766e',
          80, '#115e59',
        ],
        'circle-radius': [
          'step',
          ['get', 'point_count'],
          15,
          10, 19,
          30, 23,
          80, 28,
        ],
        'circle-stroke-width': 2,
        'circle-stroke-color': '#ffffff',
        'circle-opacity': 0.92,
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
        'text-field': '{point_count_abbreviated}',
        'text-size': 12,
        'text-allow-overlap': true,
      },
      paint: {
        'text-color': '#ffffff',
      },
    })
  }

  if (!map.getLayer(CIRCLE_LAYER_ID)) {
    map.addLayer({
      id: CIRCLE_LAYER_ID,
      type: 'circle',
      source: SOURCE_ID,
      filter: ['!', ['has', 'point_count']],
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 5, 14, 7.5, 16, 9],
        'circle-color': '#0f766e', // Màu xanh ngọc phân biệt rõ với POI cà phê (đỏ) và xã/phường (xanh dương)
        'circle-stroke-width': 2,
        'circle-stroke-color': '#ffffff',
      },
    })
  }

  // Lớp highlight công ty nằm trong vùng truy vấn bán kính / khảo sát
  if (!map.getSource(HIGHLIGHT_SOURCE_ID)) {
    map.addSource(HIGHLIGHT_SOURCE_ID, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    })
  }

  if (!map.getLayer(HIGHLIGHT_LAYER_ID)) {
    map.addLayer({
      id: HIGHLIGHT_LAYER_ID,
      type: 'circle',
      source: HIGHLIGHT_SOURCE_ID,
      paint: {
        'circle-radius': 11,
        'circle-color': 'rgba(20, 184, 166, 0.22)',
        'circle-stroke-width': 2,
        'circle-stroke-color': '#0d9488',
      },
    })
  }

  bindCompanyInteractions(map, callbacks)
  return rows
}

export function setCompaniesVisibility(map, visible) {
  const value = visible ? 'visible' : 'none'
  for (const layerId of ALL_COMPANY_LAYER_IDS) {
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(layerId, 'visibility', value)
    }
  }
}

/**
 * Lọc công ty theo ngành nghề và cập nhật lại nguồn GeoJSON để cluster tính lại chính xác.
 */
export function filterCompaniesByIndustry(map, industry = 'ALL') {
  const filtered =
    !industry || industry === 'ALL'
      ? cachedCompanies
      : cachedCompanies.filter((c) => (c.industry || 'Chưa phân loại') === industry)

  const source = map?.getSource(SOURCE_ID)
  if (source) {
    source.setData(rowsToPointFeatureCollection(filtered))
  }
  return filtered.length
}

/**
 * Đánh dấu nổi bật danh sách công ty (phục vụ truy vấn bán kính từ Điểm ghim khảo sát).
 */
export function highlightCompanies(map, companies = []) {
  const source = map?.getSource(HIGHLIGHT_SOURCE_ID)
  if (!source) return
  source.setData(rowsToPointFeatureCollection(companies))
}

/**
 * Trả về danh sách ngành nghề kèm số lượng công ty để hiển thị trên bộ lọc UI.
 */
export function getCompanyIndustries(companies = cachedCompanies) {
  const counts = new Map()
  for (const c of companies) {
    const label = (c.industry || '').trim() || 'Chưa phân loại'
    counts.set(label, (counts.get(label) || 0) + 1)
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'vi'))
}

/**
 * Tính khoảng cách Haversine (mét) giữa 2 tọa độ WGS84.
 */
export function haversineDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000
  const toRad = (deg) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

/**
 * Truy vấn các công ty nằm trong bán kính (m) quanh 1 điểm mặt bằng khảo sát.
 */
export function getCompaniesWithinRadius(companies, centerLon, centerLat, radiusMeters = 500) {
  if (!Array.isArray(companies) || !Number.isFinite(centerLat) || !Number.isFinite(centerLon)) {
    return []
  }

  return companies
    .filter((c) => Number.isFinite(Number(c.lat)) && Number.isFinite(Number(c.lon)))
    .map((c) => ({
      ...c,
      distanceMeters: Math.round(haversineDistanceMeters(centerLat, centerLon, Number(c.lat), Number(c.lon))),
    }))
    .filter((c) => c.distanceMeters <= radiusMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
}
