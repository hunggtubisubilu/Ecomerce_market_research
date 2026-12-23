<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import wemapgl from 'wemap-gl-js'

const mapElement = ref(null)
const mapError = ref('')
const mapStatus = ref('Đang tải bản đồ...')
const geocoderEngine = ref('wemap')
const routingEngine = ref('wemap')
let map
let geocoder
let routing
let styleSelector
let navigationControl
let fullscreenControl
let geolocateControl
let scaleControl

function removeSearchControls() {
  if (!map) return

  if (routing) {
    map.removeControl(routing)
    routing = undefined
  }
  if (geocoder) {
    map.removeControl(geocoder)
    geocoder = undefined
  }
}

function getGeocoderProvider(engine) {
  if (engine === 'nominatim') {
    return wemapgl.nominatim()
  }
  if (engine === 'photon') {
    return wemapgl.photon()
  }

  return wemapgl.weGeoCoderProvider({
    version: 2,
    apiKey: import.meta.env.VITE_WEMAP_ACCESS_TOKEN,
  })
}

function getRoutingProvider(engine) {
  if (engine === 'graphhopper') {
    return wemapgl.graphhopper({
      apiKey: import.meta.env.VITE_GRAPHHOPPER_API_KEY,
    })
  }
  if (engine === 'valhalla') {
    return wemapgl.valhalla({
      apiKey: import.meta.env.VITE_VALHALLA_API_KEY,
    })
  }

  return wemapgl.weRoutingProvider({
    version: 2,
    apiKey: import.meta.env.VITE_WEMAP_ACCESS_TOKEN,
  })
}

function rebuildSearchControls() {
  removeSearchControls()
  if (!map) return

  geocoder = new wemapgl.WeGeocoder({
    provider: getGeocoderProvider(geocoderEngine.value),
    language: 'vi',
    placeholder: 'Tìm kiếm địa điểm...',
    countries: 'vn',
    zoom: 15,
    flyTo: true,
  })
  map.addControl(geocoder, 'top-left')

  routing = new wemapgl.WeRouting({
    provider: getRoutingProvider(routingEngine.value),
    geoCodingProvider: getGeocoderProvider(geocoderEngine.value),
    profile: 'driving',
    language: 'vi',
    alternatives: true,
    position: 'top-left',
    geocoder,
  })
  map.addControl(routing, 'top-left')
  mapStatus.value = `Đang dùng tìm kiếm ${geocoderEngine.value} và routing ${routingEngine.value}`
}

onMounted(() => {
  const accessToken = import.meta.env.VITE_WEMAP_ACCESS_TOKEN
  if (!accessToken) {
    mapError.value = 'Chưa cấu hình VITE_WEMAP_ACCESS_TOKEN.'
    return
  }

  map = new wemapgl.Map({
    accessToken,
    container: mapElement.value,
    center: [105.8542, 21.0285],
    zoom: 12,
  })

  map.on('error', (event) => {
    if (event.error) {
      mapError.value = `Không tải được bản đồ: ${event.error.message}`
    }
  })
  map.on('load', () => {
    mapStatus.value = 'Bản đồ đã sẵn sàng'
  })

  styleSelector = new wemapgl.WeStyleSelector({
    selectedId: 'osm-bright',
  })
  navigationControl = new wemapgl.NavigationControl()
  fullscreenControl = new wemapgl.FullscreenControl()
  geolocateControl = new wemapgl.GeolocateControl({
    positionOptions: { enableHighAccuracy: true },
    trackUserLocation: true,
    showUserHeading: true,
  })
  scaleControl = new wemapgl.ScaleControl()

  map.addControl(styleSelector, 'bottom-right')
  map.addControl(navigationControl, 'bottom-right')
  map.addControl(fullscreenControl, 'bottom-right')
  map.addControl(geolocateControl, 'bottom-right')
  map.addControl(scaleControl, 'bottom-left')

  rebuildSearchControls()
})

onBeforeUnmount(() => {
  map?.remove()
})
</script>

<template>
  <div ref="mapElement" id="map"></div>

  <section class="engine-panel" aria-label="Chọn engine bản đồ">
    <label>
      Tìm kiếm
      <select v-model="geocoderEngine" @change="rebuildSearchControls">
        <option value="wemap">WeMap</option>
        <option value="nominatim">Nominatim</option>
        <option value="photon">Photon</option>
      </select>
    </label>
    <label>
      Chỉ đường
      <select v-model="routingEngine" @change="rebuildSearchControls">
        <option value="wemap">WeMap</option>
        <option value="graphhopper">GraphHopper</option>
        <option value="valhalla">Valhalla</option>
      </select>
    </label>
  </section>

  <p class="map-status">{{ mapStatus }}</p>
  <p v-if="mapError" class="map-error">{{ mapError }}</p>
</template>
