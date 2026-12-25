<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { rankWards } from '../services/scoring'

const props = defineProps({
  map: { type: Object, default: null },
  wards: { type: Array, default: () => [] },
})

const emit = defineEmits(['select-ward'])

const TOP5_LAYER_ID = 'wards-top5-highlight-layer'

const PRESETS = {
  takeaway: {
    label: 'Cà phê Take-away / Văn phòng',
    minPopulation: 20000,
    maxCompetitors: 30,
    priorities: { population: 3, competition: 3, amenities: 5 },
  },
  study: {
    label: 'Cà phê Học bài / Sinh viên',
    minPopulation: 35000,
    maxCompetitors: 20,
    priorities: { population: 5, competition: 4, amenities: 4 },
  },
  flagship: {
    label: 'Chuỗi F&B Mặt đường lớn',
    minPopulation: 50000,
    maxCompetitors: 35,
    priorities: { population: 5, competition: 2, amenities: 5 },
  },
}

const selectedPreset = ref('takeaway')
const filters = reactive({
  minPopulation: 20000,
  maxCompetitors: 30,
})
const priorities = reactive({
  population: 3,
  competition: 3,
  amenities: 5,
})

function applyPreset(key) {
  selectedPreset.value = key
  const p = PRESETS[key]
  if (!p) return
  filters.minPopulation = p.minPopulation
  filters.maxCompetitors = p.maxCompetitors
  priorities.population = p.priorities.population
  priorities.competition = p.priorities.competition
  priorities.amenities = p.priorities.amenities
}

function resetAll() {
  applyPreset('takeaway')
}

const ranking = computed(() => rankWards(props.wards, filters, priorities, 5))

function syncTop5Highlight(results) {
  if (!props.map || !props.map.getSource('wards-source')) return
  const codes = results.map((r) => r.area_code)
  const filterExpr = ['in', ['get', 'area_code'], ['literal', codes]]

  if (!props.map.getLayer(TOP5_LAYER_ID)) {
    props.map.addLayer({
      id: TOP5_LAYER_ID,
      type: 'line',
      source: 'wards-source',
      filter: filterExpr,
      paint: {
        'line-color': '#eab308',
        'line-width': 3,
      },
    })
  } else {
    props.map.setFilter(TOP5_LAYER_ID, filterExpr)
  }
}

watch(
  () => [ranking.value.results, props.map],
  ([results]) => {
    syncTop5Highlight(results)
  },
  { immediate: true }
)
</script>

<template>
  <div class="scoring-panel">
    <div class="scoring-header">
      <strong>Nhu cầu quán & Xếp hạng Top 5</strong>
      <button type="button" class="reset-btn" @click="resetAll">Đặt lại</button>
    </div>

    <label class="field-label">
      Mô hình quán định mở
      <select v-model="selectedPreset" class="preset-select" @change="applyPreset(selectedPreset)">
        <option value="takeaway">Cà phê Take-away / Văn phòng</option>
        <option value="study">Cà phê Học bài / Sinh viên</option>
        <option value="flagship">Chuỗi F&B Mặt đường lớn</option>
        <option value="custom">Tùy chỉnh thủ công</option>
      </select>
    </label>

    <label class="slider-label">
      <span>Dân số tối thiểu: <b>{{ filters.minPopulation.toLocaleString() }}</b></span>
      <input
        v-model.number="filters.minPopulation"
        type="range"
        min="0"
        max="100000"
        step="5000"
        @input="selectedPreset = 'custom'"
      />
    </label>

    <label class="slider-label">
      <span>Số đối thủ tối đa: <b>{{ filters.maxCompetitors }}</b></span>
      <input
        v-model.number="filters.maxCompetitors"
        type="range"
        min="5"
        max="50"
        step="1"
        @input="selectedPreset = 'custom'"
      />
    </label>

    <div class="weights-box">
      <div class="weights-title">Mức độ ưu tiên (1–5):</div>
      <label class="slider-label">
        <span>Khách trẻ / Dân số ({{ priorities.population }})</span>
        <input v-model.number="priorities.population" type="range" min="1" max="5" @input="selectedPreset = 'custom'" />
      </label>
      <label class="slider-label">
        <span>Ít đối thủ cạnh tranh ({{ priorities.competition }})</span>
        <input v-model.number="priorities.competition" type="range" min="1" max="5" @input="selectedPreset = 'custom'" />
      </label>
      <label class="slider-label">
        <span>Gần Tiện ích & Công ty ({{ priorities.amenities }})</span>
        <input v-model.number="priorities.amenities" type="range" min="1" max="5" @input="selectedPreset = 'custom'" />
      </label>
    </div>

    <div class="top5-meta">
      Đạt lọc: <b>{{ ranking.eligibleAreas }}</b> khu vực
      <span v-if="ranking.excludedMissingData"> (loại {{ ranking.excludedMissingData }} thiếu dữ liệu)</span>
    </div>

    <div v-if="ranking.results.length" class="top5-list">
      <button
        v-for="item in ranking.results"
        :key="item.area_code"
        type="button"
        class="top5-item"
        @click="emit('select-ward', item.ward)"
      >
        <div class="top5-row">
          <span><b>#{{ item.rank }}</b> {{ item.name }}</span>
          <span class="top5-score">{{ item.totalScore }}đ</span>
        </div>
        <div class="top5-components">
          Dân: {{ item.components.population }} · Ít ĐT: {{ item.components.competition }} · Tiện ích: {{ item.components.amenities }}
        </div>
      </button>
    </div>
    <div v-else class="top5-empty">
      Không có phường/xã nào đạt bộ lọc. Hãy giảm dân số tối thiểu hoặc tăng số đối thủ tối đa.
    </div>
  </div>
</template>

<style scoped>
.scoring-panel {
  border-top: 1px solid #e2e8f0;
  padding-top: 8px;
  margin-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: #1e293b;
}
.scoring-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.reset-btn {
  padding: 2px 8px;
  border: 1px solid #cbd5e1;
  border-radius: 5px;
  background: #f8fafc;
  font-size: 11px;
  cursor: pointer;
}
.field-label,
.slider-label {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11.5px;
  color: #334155;
}
.preset-select {
  padding: 5px 6px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 12px;
  background: #fff;
}
.weights-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.weights-title {
  font-weight: 600;
  color: #0f172a;
}
.top5-meta {
  font-size: 11.5px;
  color: #475569;
}
.top5-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 185px;
  overflow-y: auto;
}
.top5-item {
  text-align: left;
  padding: 6px 8px;
  border: 1px solid #fde68a;
  background: #fefce8;
  border-radius: 6px;
  cursor: pointer;
}
.top5-item:hover {
  background: #fef08a;
}
.top5-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: #0f172a;
}
.top5-score {
  font-weight: 700;
  color: #b45309;
}
.top5-components {
  font-size: 11px;
  color: #64748b;
  margin-top: 2px;
}
.top5-empty {
  padding: 8px;
  border-radius: 6px;
  background: #fef2f2;
  color: #991b1b;
  font-size: 11.5px;
}
</style>
