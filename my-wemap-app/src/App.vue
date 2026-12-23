<script setup>
import { onMounted, onBeforeUnmount, reactive, ref, shallowRef } from 'vue'
import wemapgl from 'wemap-gl-js'
import { registerAllLayers, toggleLayerVisibility } from './layers'
import { rankWards } from './services/scoring'
import SurveyPinsPanel from './components/SurveyPinsPanel.vue'

const mapElement = ref(null)
const surveyPanelRef = ref(null)
const mapRef = shallowRef(null)
const routingRef = shallowRef(null)
const companiesList = ref([])
const mapError = ref('')
const mapStatus = ref('Đang tải bản đồ...')
const selectedWard = ref(null)
const topWards = ref([])
const layerState = reactive({
  wards: true,
  roads: true,
  pois: true,
  companies: true,
})
let map

function handleToggleLayer(key) {
  if (!map) return
  toggleLayerVisibility(map, key, layerState[key])
}

onMounted(() => {
  const accessToken = import.meta.env.VITE_WEMAP_ACCESS_TOKEN
  if (!accessToken) {
    mapError.value = 'Chưa cấu hình VITE_WEMAP_ACCESS_TOKEN trong .env.'
    return
  }

  map = new wemapgl.Map({
    accessToken,
    container: mapElement.value,
    center: [105.825, 21.0285],
    zoom: 12,
  })

  map.on('error', (event) => {
    if (event.error) {
      mapError.value = `Không tải được bản đồ: ${event.error.message}`
    }
  })

  map.on('load', async () => {
    mapStatus.value = 'Đang nạp dữ liệu các lớp...'
    try {
      const { wards, pois, companies } = await registerAllLayers(map, {
        onSelectWard: (wardProps) => {
          selectedWard.value = wardProps
        },
        onPinLocation: (pinData) => {
          surveyPanelRef.value?.addPin(pinData)
        },
        onRouteTo: (target) => {
          surveyPanelRef.value?.routeTo(target)
        },
      })
      companiesList.value = companies
      mapRef.value = map
      const ranking = rankWards(wards)
      topWards.value = ranking.results
      mapStatus.value = `Sẵn sàng: ${wards.length} phường/xã, ${pois.length} POI, ${companies.length} công ty`
    } catch (err) {
      mapError.value = `Lỗi nạp dữ liệu: ${err.message}`
    }
  })

  map.addControl(new wemapgl.WeStyleSelector({ selectedId: 'osm-bright' }), 'bottom-right')
  map.addControl(new wemapgl.NavigationControl(), 'bottom-right')
  map.addControl(new wemapgl.FullscreenControl(), 'bottom-right')
  map.addControl(
    new wemapgl.GeolocateControl({
      positionOptions: { enableHighAccuracy: true },
      trackUserLocation: true,
      showUserHeading: true,
    }),
    'bottom-right'
  )
  map.addControl(new wemapgl.ScaleControl(), 'bottom-left')

  // Khởi tạo Tìm kiếm địa điểm (WeGeocoder) & Chỉ đường (WeRouting) mặc định của WeMap SDK
  const geocoderProvider = wemapgl.weGeoCoderProvider({
    version: 2,
    apiKey: accessToken,
  })
  const geocoder = new wemapgl.WeGeocoder({
    provider: geocoderProvider,
    language: 'vi',
    placeholder: 'Tìm kiếm địa điểm...',
    countries: 'vn',
    zoom: 15,
    flyTo: true,
  })
  map.addControl(geocoder, 'top-left')

  const routing = new wemapgl.WeRouting({
    provider: wemapgl.weRoutingProvider({
      version: 2,
      apiKey: accessToken,
    }),
    geoCodingProvider: geocoderProvider,
    profile: 'driving',
    language: 'vi',
    alternatives: true,
    position: 'top-left',
    geocoder,
  })
  map.addControl(routing, 'top-left')
  routingRef.value = routing
})

onBeforeUnmount(() => {
  map?.remove()
})
</script>

<template>
  <div ref="mapElement" id="map"></div>

  <section class="engine-panel" style="flex-direction: column; max-width: 260px;" aria-label="Điều khiển lớp dữ liệu">
    <strong style="color: #111;">Lớp dữ liệu (6 lớp)</strong>
    <label><input type="checkbox" v-model="layerState.wards" @change="handleToggleLayer('wards')" /> Xã/Phường & Dân số</label>
    <label><input type="checkbox" v-model="layerState.roads" @change="handleToggleLayer('roads')" /> Đường phố & Ngõ ngách</label>
    <label><input type="checkbox" v-model="layerState.pois" @change="handleToggleLayer('pois')" /> POI (Đối thủ & Tiện ích)</label>
    <label><input type="checkbox" v-model="layerState.companies" @change="handleToggleLayer('companies')" /> Công ty</label>

    <div v-if="topWards.length" style="border-top: 1px solid #eee; padding-top: 6px; margin-top: 4px;">
      <strong style="color: #111;">Top đề xuất:</strong>
      <div v-for="item in topWards" :key="item.area_code" style="font-size: 12px; color: #334155; margin-top: 2px;">
        #{{ item.rank }} {{ item.name }} ({{ item.totalScore }}đ)
      </div>
    </div>

    <div v-if="selectedWard" style="border-top: 1px solid #eee; padding-top: 6px; margin-top: 4px; font-size: 12px; color: #1e293b;">
      <strong>{{ selectedWard.name }}</strong><br />
      Dân số: {{ selectedWard.population_total ?? 'N/A' }} | Đối thủ: {{ selectedWard.competitor_count ?? 0 }}
    </div>
  </section>

  <SurveyPinsPanel
    ref="surveyPanelRef"
    :map="mapRef"
    :routing="routingRef"
    :companies="companiesList"
    :companies-visible="layerState.companies"
  />

  <p class="map-status">{{ mapStatus }}</p>
  <p v-if="mapError" class="map-error">{{ mapError }}</p>
</template>
