import wemapgl from 'wemap-gl-js'
import { getCompaniesWithinRadius } from '../layers/companiesLayer'

const STORAGE_KEY = 'cafespot_hanoi_survey_pins_v1'
const PINS_SOURCE_ID = 'survey-pins-source'
const PINS_HALO_LAYER_ID = 'survey-pins-halo-layer'
const PINS_CIRCLE_LAYER_ID = 'survey-pins-circle-layer'
const PINS_LABEL_LAYER_ID = 'survey-pins-label-layer'

// Tâm TP. Hà Nội (Hồ Hoàn Kiếm) làm điểm xuất phát dự phòng khi trình duyệt chưa cấp GPS
const HANOI_DEFAULT_ORIGIN = {
  coords: [105.8521, 21.0285],
  label: 'Trung tâm Hà Nội (Hoàn Kiếm)',
}

let activePinPopup = null
let pinEventsBound = false

export function loadSurveyPins() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((p) => p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon)))
  } catch {
    return []
  }
}

export function saveSurveyPins(pins) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pins))
  } catch (err) {
    console.warn('[SurveyPins] Không lưu được localStorage:', err.message)
  }
}

export function createSurveyPin(input, existingCount = 0) {
  const lat = Number(Number(input.lat).toFixed(6))
  const lon = Number(Number(input.lon).toFixed(6))
  const id = `pin-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  return {
    id,
    name: (input.name || '').trim() || `Điểm khảo sát #${existingCount + 1}`,
    address: (input.address || '').trim(),
    note: (input.note || '').trim(),
    lat,
    lon,
    source: input.source || 'map_click',
    createdAt: new Date().toISOString(),
  }
}

export function removeSurveyPin(pins, pinId) {
  return pins.filter((p) => p.id !== pinId)
}

export function updateSurveyPinNote(pins, pinId, note) {
  return pins.map((p) => (p.id === pinId ? { ...p, note } : p))
}

function pinsToFeatureCollection(pins) {
  return {
    type: 'FeatureCollection',
    features: (pins || []).map((pin, idx) => ({
      type: 'Feature',
      properties: {
        ...pin,
        orderLabel: `#${idx + 1}`,
      },
      geometry: {
        type: 'Point',
        coordinates: [Number(pin.lon), Number(pin.lat)],
      },
    })),
  }
}

/**
 * Đồng bộ danh sách Điểm ghim khảo sát lên bản đồ WeMap với màu cam nổi bật.
 */
export function syncSurveyPinsOnMap(map, pins) {
  if (!map || !map.isStyleLoaded?.()) return
  const geojson = pinsToFeatureCollection(pins)

  if (!map.getSource(PINS_SOURCE_ID)) {
    map.addSource(PINS_SOURCE_ID, { type: 'geojson', data: geojson })
  } else {
    map.getSource(PINS_SOURCE_ID).setData(geojson)
  }

  if (!map.getLayer(PINS_HALO_LAYER_ID)) {
    map.addLayer({
      id: PINS_HALO_LAYER_ID,
      type: 'circle',
      source: PINS_SOURCE_ID,
      paint: {
        'circle-radius': 15,
        'circle-color': 'rgba(234, 88, 12, 0.2)',
        'circle-stroke-width': 1.5,
        'circle-stroke-color': '#ea580c',
      },
    })
  }

  if (!map.getLayer(PINS_CIRCLE_LAYER_ID)) {
    map.addLayer({
      id: PINS_CIRCLE_LAYER_ID,
      type: 'circle',
      source: PINS_SOURCE_ID,
      paint: {
        'circle-radius': 8,
        'circle-color': '#ea580c',
        'circle-stroke-width': 2,
        'circle-stroke-color': '#ffffff',
      },
    })
  }

  if (!map.getLayer(PINS_LABEL_LAYER_ID)) {
    map.addLayer({
      id: PINS_LABEL_LAYER_ID,
      type: 'symbol',
      source: PINS_SOURCE_ID,
      layout: {
        'text-field': ['get', 'orderLabel'],
        'text-size': 11,
        'text-offset': [0, -1.6],
        'text-allow-overlap': true,
      },
      paint: {
        'text-color': '#9a3412',
        'text-halo-color': '#ffffff',
        'text-halo-width': 1.5,
      },
    })
  }
}

export function registerSurveyPinClick(map, { getCompanies, onRouteTo } = {}) {
  if (!map || pinEventsBound) return
  pinEventsBound = true

  map.on('click', PINS_CIRCLE_LAYER_ID, (e) => {
    const feature = e.features?.[0]
    if (!feature?.properties || !feature?.geometry?.coordinates) return

    const props = feature.properties
    const lat = Number(props.lat)
    const lon = Number(props.lon)
    const companies = typeof getCompanies === 'function' ? getCompanies() : []
    const nearby500 = getCompaniesWithinRadius(companies, lon, lat, 500).length
    const nearby1000 = getCompaniesWithinRadius(companies, lon, lat, 1000).length

    const box = document.createElement('div')
    box.className = 'company-popup'

    const title = document.createElement('h4')
    title.className = 'company-popup-title'
    title.textContent = `${props.orderLabel || ''} ${props.name || 'Điểm khảo sát'}`.trim()
    box.appendChild(title)

    const meta = document.createElement('div')
    meta.className = 'company-popup-meta'

    const addMeta = (label, value) => {
      const p = document.createElement('p')
      const strong = document.createElement('strong')
      strong.textContent = `${label}: `
      p.appendChild(strong)
      p.appendChild(document.createTextNode(value))
      meta.appendChild(p)
    }

    if (props.note) addMeta('Ghi chú', props.note)
    addMeta('Tọa độ', `${lat.toFixed(5)}, ${lon.toFixed(5)}`)
    addMeta('Công ty quanh 500m / 1km', `${nearby500} / ${nearby1000}`)
    box.appendChild(meta)

    if (typeof onRouteTo === 'function') {
      const actions = document.createElement('div')
      actions.className = 'company-popup-actions'
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'company-popup-btn company-popup-btn--route'
      btn.textContent = 'Chỉ đường (WeMap)'
      btn.addEventListener('click', () => {
        onRouteTo({ name: props.name || 'Điểm khảo sát', lat, lon })
        activePinPopup?.remove()
      })
      actions.appendChild(btn)
      box.appendChild(actions)
    }

    activePinPopup?.remove()
    activePinPopup = new wemapgl.Popup({ offset: 12, maxWidth: '280px', closeButton: true })
      .setLngLat([lon, lat])
      .setDOMContent(box)
      .addTo(map)
  })

  map.on('mouseenter', PINS_CIRCLE_LAYER_ID, () => {
    map.getCanvas().style.cursor = 'pointer'
  })
  map.on('mouseleave', PINS_CIRCLE_LAYER_ID, () => {
    map.getCanvas().style.cursor = ''
  })
}

export function resetSurveyPinEvents() {
  pinEventsBound = false
}

/**
 * Kích hoạt chỉ đường trên WeMap WeRouting tới 1 điểm ghim / công ty.
 * Nếu chưa có điểm xuất phát, ưu tiên vị trí hiện tại của trình duyệt (hoặc dùng tâm Hà Nội làm mặc định).
 */
export async function routeToLocation(routingControl, map, target) {
  if (!target || !Number.isFinite(Number(target.lat)) || !Number.isFinite(Number(target.lon))) {
    return { ok: false, message: 'Tọa độ điểm đến không hợp lệ.' }
  }

  const destCoords = [Number(target.lon), Number(target.lat)]
  const destLabel = target.name || `${destCoords[1].toFixed(4)}, ${destCoords[0].toFixed(4)}`

  if (!routingControl) {
    map?.flyTo({ center: destCoords, zoom: 15 })
    return { ok: false, message: 'Chưa sẵn sàng điều khiển WeRouting.' }
  }

  try {
    routingControl.show()
    routingControl.setDestination(destCoords, destLabel)

    const hasOrigin =
      routingControl._from &&
      Array.isArray(routingControl._from.coords) &&
      routingControl._from.coords.length === 2

    if (!hasOrigin) {
      routingControl.setOrigin(HANOI_DEFAULT_ORIGIN.coords, HANOI_DEFAULT_ORIGIN.label)
    }

    if (typeof routingControl._tryRoute === 'function') {
      await routingControl._tryRoute()
    }

    map?.flyTo({ center: destCoords, zoom: Math.max(map.getZoom?.() || 12, 13.5) })
    return { ok: true, message: `Đang chỉ đường tới "${destLabel}" bằng WeMap.` }
  } catch (err) {
    return { ok: false, message: `Không thể tính đường đi: ${err.message}` }
  }
}

export function formatPinsAsText(pins, companies = []) {
  if (!pins.length) return 'Chưa có điểm ghim khảo sát nào.'
  const lines = [
    `DANH SÁCH ĐIỂM GHIM KHẢO SÁT — CAFESPOT HANOI (${pins.length} điểm)`,
    `Xuất lúc: ${new Date().toLocaleString('vi-VN')}`,
    '',
  ]
  pins.forEach((pin, idx) => {
    const c500 = getCompaniesWithinRadius(companies, pin.lon, pin.lat, 500).length
    const c1000 = getCompaniesWithinRadius(companies, pin.lon, pin.lat, 1000).length
    lines.push(`${idx + 1}. ${pin.name}`)
    lines.push(`   Tọa độ: ${pin.lat}, ${pin.lon}`)
    if (pin.address) lines.push(`   Địa chỉ: ${pin.address}`)
    if (pin.note) lines.push(`   Ghi chú: ${pin.note}`)
    lines.push(`   Công ty lân cận: ${c500} (500m) | ${c1000} (1km)`)
    lines.push('')
  })
  return lines.join('\n')
}
