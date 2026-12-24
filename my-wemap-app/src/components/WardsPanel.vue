<script setup>
import { computed, ref } from 'vue'
import { POPULATION_LEGEND, searchWards } from '../layers/wardsLayer'

const props = defineProps({
  wards: { type: Array, default: () => [] },
  selectedWard: { type: Object, default: null },
  wardQueryStats: { type: Object, default: null },
})

const emit = defineEmits(['select-ward'])

const searchQuery = ref('')
const searchResults = computed(() => searchWards(props.wards, searchQuery.value))

function pickWard(ward) {
  searchQuery.value = ward.name
  emit('select-ward', ward)
}
</script>

<template>
  <!-- Tìm kiếm phường/xã & kết quả Truy vấn Polygon của Người 1 -->
  <div class="wards-search-box">
    <input
      v-model="searchQuery"
      type="search"
      placeholder="Tìm phường/xã (có/không dấu)..."
      class="wards-search-input"
    />
    <div v-if="searchResults.length" class="wards-search-dropdown">
      <button
        v-for="w in searchResults"
        :key="w.area_code"
        type="button"
        class="wards-search-item"
        @click="pickWard(w)"
      >
        {{ w.name }}
      </button>
    </div>

    <div v-if="selectedWard" class="wards-info-box">
      <strong>{{ selectedWard.name }}</strong>
      <div>Dân số: {{ selectedWard.population_total?.toLocaleString() ?? 'N/A' }} | Nguồn: {{ selectedWard.source_type }}</div>
      <div v-if="wardQueryStats" class="wards-polygon-stats">
        Truy vấn Polygon: {{ wardQueryStats.cafesInside.length }} cà phê ·
        {{ wardQueryStats.amenitiesInside.length }} tiện ích ·
        {{ wardQueryStats.companiesInside.length }} công ty
      </div>
    </div>
  </div>

  <!-- Legend chú giải màu dân số -->
  <aside class="wards-legend" aria-label="Chú giải mật độ dân số">
    <strong class="wards-legend-title">Dân số phường/xã</strong>
    <div v-for="item in POPULATION_LEGEND" :key="item.label" class="wards-legend-row">
      <span class="wards-legend-swatch" :style="{ background: item.color }"></span>
      <span>{{ item.label }}</span>
    </div>
  </aside>
</template>

<style scoped>
.wards-search-box {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.wards-search-input {
  width: 100%;
  box-sizing: border-box;
  padding: 6px 8px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 12px;
}
.wards-search-dropdown {
  position: absolute;
  left: 0;
  right: 0;
  top: 32px;
  background: #fff;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  z-index: 10;
  max-height: 150px;
  overflow-y: auto;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.12);
}
.wards-search-item {
  display: block;
  width: 100%;
  text-align: left;
  padding: 6px 8px;
  border: 0;
  background: transparent;
  cursor: pointer;
  font-size: 12px;
  color: #1e293b;
}
.wards-search-item:hover {
  background: #f1f5f9;
}
.wards-info-box {
  border-top: 1px solid #eee;
  padding-top: 6px;
  font-size: 12px;
  color: #1e293b;
}
.wards-polygon-stats {
  margin-top: 4px;
  color: #0369a1;
}
.wards-legend {
  position: fixed;
  left: 12px;
  bottom: 76px;
  z-index: 2;
  background: rgba(255, 255, 255, 0.95);
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 8px 10px;
  font: 12px/1.4 system-ui, sans-serif;
  color: #1e293b;
  text-align: left;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}
.wards-legend-title {
  display: block;
  margin-bottom: 4px;
}
.wards-legend-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.wards-legend-swatch {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  display: inline-block;
  border: 1px solid rgba(0, 0, 0, 0.15);
}
</style>
