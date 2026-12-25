<script setup>
import { computed, ref } from 'vue'
import { filterPoisByCategory } from '../layers/poiLayer'

const props = defineProps({
  map: { type: Object, default: null },
  pois: { type: Array, default: () => [] },
})

const selectedFilter = ref('ALL')
const visibleCount = ref(null)

const cafeCount = computed(() => props.pois.filter((p) => p.category === 'cafe').length)
const amenityCount = computed(() => props.pois.filter((p) => p.category !== 'cafe').length)

function onFilterChange() {
  visibleCount.value = filterPoisByCategory(props.map, selectedFilter.value)
}
</script>

<template>
  <div class="poi-filter-box">
    <label class="poi-filter-label">
      Lọc POI ({{ cafeCount }} đối thủ · {{ amenityCount }} tiện ích)
      <select v-model="selectedFilter" class="poi-filter-select" @change="onFilterChange">
        <option value="ALL">Tất cả POI ({{ pois.length }})</option>
        <option value="COMPETITOR">Chỉ Đối thủ (Cà phê)</option>
        <option value="AMENITY">Chỉ Tiện ích hút khách</option>
        <option value="university">Trường Đại học / CĐ</option>
        <option value="hospital">Bệnh viện</option>
        <option value="market">Chợ / TTTM</option>
      </select>
    </label>
  </div>
</template>

<style scoped>
.poi-filter-box {
  border-top: 1px solid #eee;
  padding-top: 6px;
  margin-top: 4px;
}
.poi-filter-label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: #334155;
}
.poi-filter-select {
  width: 100%;
  padding: 5px 6px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 12px;
  background: #fff;
}
</style>
