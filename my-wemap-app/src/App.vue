<script setup>
import { onMounted, onBeforeUnmount, reactive, ref, shallowRef } from 'vue'
import wemapgl from 'wemap-gl-js'
import WardsPanel from './components/WardsPanel.vue'
import { registerAllLayers, toggleLayerVisibility } from './layers'
import { focusWardOnMap, queryWardEntities } from './layers/wardsLayer'
import { rankWards } from './services/scoring'
import RoadsRadiusPanel from './components/RoadsRadiusPanel.vue'
import PoiFilterPanel from './components/PoiFilterPanel.vue'
import SurveyPinsPanel from './components/SurveyPinsPanel.vue'

const mapElement = ref(null)
const surveyPanelRef = ref(null)
const mapRef = shallowRef(null)
const routingRef = shallowRef(null)
const companiesList = ref([])
const mapError = ref('')
const mapStatus = ref('Đang tải bản đồ...')
const selectedWard = ref(null)
const wardQueryStats = ref(null)
const topWards = ref([])
const allWards = ref([])
const allPois = ref([])
const allCompanies = ref([])

const layerState = reactive({
  province: true,
  wards: true,
  roads: true,
  pois: true,
  population: true,
  companies: true,
})
let map

function selectWard(ward) {
  selectedWard.value = ward
  wardQueryStats.value = queryWardEntities(ward, allPois.value, allCompanies.value)
}

function handlePickWard(ward) {
  focusWardOnMap(map, ward)
  selectWard(ward)
}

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
        onSelectWard: (ward) => {
          selectWard(ward)
        },
        onPinLocation: (pinData) => {
          surveyPanelRef.value?.addPin(pinData)
        },
        onRouteTo: (target) => {
          surveyPanelRef.value?.routeTo(target)
        },
      })
      allWards.value = wards
      allPois.value = pois
      allCompanies.value = companies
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

  <section class="engine-panel" style="flex-direction: column; width: 270px; text-align: left;" aria-label="Điều khiển lớp dữ liệu">
    <strong style="color: #111;">CafeSpot Hanoi — Lớp dữ liệu</strong>

    <WardsPanel
      :wards="allWards"
      :selected-ward="selectedWard"
      :ward-query-stats="wardQueryStats"
      @select-ward="handlePickWard"
    />

    <label><input type="checkbox" v-model="layerState.province" @change="handleToggleLayer('province')" /> 1. Địa giới Tỉnh Hà Nội</label>
    <label><input type="checkbox" v-model="layerState.wards" @change="handleToggleLayer('wards')" /> 2. Các Xã/Phường (126)</label>
    <label><input type="checkbox" v-model="layerState.roads" @change="handleToggleLayer('roads')" /> 3. Đường phố & Ngõ ngách</label>
    <label><input type="checkbox" v-model="layerState.pois" @change="handleToggleLayer('pois')" /> 4. Hệ thống PoI</label>
    <label><input type="checkbox" v-model="layerState.population" @change="handleToggleLayer('population')" /> 5. Dân số theo Xã/Phường</label>
    <label><input type="checkbox" v-model="layerState.companies" @change="handleToggleLayer('companies')" /> 6. Các Công ty</label>

    <RoadsRadiusPanel
      :map="mapRef"
      :pois="allPois"
      :companies="allCompanies"
    />
    <PoiFilterPanel :map="mapRef" :pois="allPois" />

    <div v-if="topWards.length" style="border-top: 1px solid #eee; padding-top: 6px; margin-top: 4px;">
      <strong style="color: #111;">Top đề xuất:</strong>
      <div
        v-for="item in topWards"
        :key="item.area_code"
        @click="handlePickWard(item.ward)"
        style="font-size: 12px; color: #334155; margin-top: 3px; cursor: pointer;"
      >
        #{{ item.rank }} {{ item.name }} ({{ item.totalScore }}đ)
      </div>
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
