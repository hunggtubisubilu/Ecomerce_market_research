<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import {
  clearRadiusCircle,
  drawRadiusCircle,
  queryPointRadiusStats,
} from '../layers/roadsLayer'

const props = defineProps({
  map: { type: Object, default: null },
  pois: { type: Array, default: () => [] },
  companies: { type: Array, default: () => [] },
})

const activeMode = ref(false)
const radiusMeters = ref(500)
const radiusStats = ref(null)
let clickHandler = null

function updateAtPoint(lon, lat) {
  if (!props.map) return
  drawRadiusCircle(props.map, lon, lat, radiusMeters.value)
  radiusStats.value = queryPointRadiusStats(lon, lat, radiusMeters.value, props.pois, props.companies)
}

function toggleRadiusMode() {
  activeMode.value = !activeMode.value
  if (!activeMode.value) {
    clearRadiusCircle(props.map)
    radiusStats.value = null
  }
}

watch(radiusMeters, () => {
  if (radiusStats.value) {
    updateAtPoint(radiusStats.value.centerLon, radiusStats.value.centerLat)
  }
})

watch(
  () => props.map,
  (mapInstance, oldMap) => {
    if (oldMap && clickHandler) {
      oldMap.off('click', clickHandler)
    }
    if (!mapInstance) return
    clickHandler = (e) => {
      if (!activeMode.value) return
      updateAtPoint(e.lngLat.lng, e.lngLat.lat)
    }
    mapInstance.on('click', clickHandler)
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  if (props.map && clickHandler) {
    props.map.off('click', clickHandler)
  }
})
</script>

<template>
  <div class="radius-panel">
    <div class="radius-header">
      <button
        type="button"
        class="radius-btn"
        :class="{ active: activeMode }"
        @click="toggleRadiusMode"
      >
        {{ activeMode ? 'Đang bật: Click bản đồ để soi' : 'Soi bán kính mặt bằng' }}
      </button>

      <select v-model.number="radiusMeters" class="radius-select" aria-label="Chọn bán kính">
        <option :value="300">300m</option>
        <option :value="500">500m</option>
        <option :value="1000">1km</option>
      </select>
    </div>

    <div v-if="radiusStats" class="radius-result">
      <div><strong>Trong bán kính {{ radiusStats.radiusMeters }}m:</strong></div>
      <div>
        {{ radiusStats.cafesInRadius.length }} quán cà phê ·
        {{ radiusStats.amenitiesInRadius.length }} tiện ích ·
        {{ radiusStats.companiesInRadius.length }} công ty
      </div>
    </div>
  </div>
</template>

<style scoped>
.radius-panel {
  border-top: 1px solid #eee;
  padding-top: 6px;
  margin-top: 4px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.radius-header {
  display: flex;
  gap: 6px;
}
.radius-btn {
  flex: 1;
  padding: 5px 8px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #f8fafc;
  color: #1e293b;
  font-size: 12px;
  cursor: pointer;
}
.radius-btn.active {
  background: #ea580c;
  border-color: #ea580c;
  color: #fff;
}
.radius-select {
  padding: 4px 6px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 12px;
}
.radius-result {
  font-size: 12px;
  color: #9a3412;
  background: #fff7ed;
  border: 1px solid #fed7aa;
  border-radius: 6px;
  padding: 6px 8px;
}
</style>
