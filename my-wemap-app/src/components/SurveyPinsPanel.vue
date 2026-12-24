<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  filterCompaniesByIndustry,
  getCompaniesWithinRadius,
  getCompanyIndustries,
  highlightCompanies,
} from '../layers/companiesLayer'
import {
  createSurveyPin,
  formatPinsAsText,
  loadSurveyPins,
  registerSurveyPinClick,
  removeSurveyPin,
  resetSurveyPinEvents,
  routeToLocation,
  saveSurveyPins,
  syncSurveyPinsOnMap,
  updateSurveyPinNote,
} from '../services/surveyPins'

const props = defineProps({
  map: { type: Object, default: null },
  routing: { type: Object, default: null },
  companies: { type: Array, default: () => [] },
  companiesVisible: { type: Boolean, default: true },
})

const isExpanded = ref(true)
const selectedIndustry = ref('ALL')
const filteredCount = ref(0)
const pinMode = ref(false)
const pins = ref(loadSurveyPins())
const feedback = ref('')
let feedbackTimer = null
let mapClickHandler = null

const industries = computed(() => getCompanyIndustries(props.companies))

watch(
  () => props.companies,
  (list) => {
    filteredCount.value = list.length
    if (props.map) {
      filterCompaniesByIndustry(props.map, selectedIndustry.value)
    }
  },
  { immediate: true }
)

watch(
  pins,
  (next) => {
    saveSurveyPins(next)
    if (props.map) {
      syncSurveyPinsOnMap(props.map, next)
    }
  },
  { deep: true }
)

watch(
  () => props.map,
  (map) => {
    if (!map) return
    resetSurveyPinEvents()
    syncSurveyPinsOnMap(map, pins.value)
    registerSurveyPinClick(map, {
      getCompanies: () => props.companies,
      onRouteTo: handleRouteTo,
    })
  },
  { immediate: true }
)

function showFeedback(message) {
  feedback.value = message
  clearTimeout(feedbackTimer)
  feedbackTimer = setTimeout(() => {
    feedback.value = ''
  }, 3500)
}

function handleIndustryChange() {
  if (!props.map) return
  filteredCount.value = filterCompaniesByIndustry(props.map, selectedIndustry.value)
  showFeedback(
    selectedIndustry.value === 'ALL'
      ? `Đang hiện tất cả ${filteredCount.value} công ty`
      : `Lọc "${selectedIndustry.value}": ${filteredCount.value} công ty`
  )
}

function togglePinMode() {
  if (!props.map) return
  pinMode.value = !pinMode.value
  const canvas = props.map.getCanvas()

  if (pinMode.value) {
    canvas.style.cursor = 'crosshair'
    mapClickHandler = (e) => {
      const { lng, lat } = e.lngLat
      const nearby = getCompaniesWithinRadius(props.companies, lng, lat, 500)
      addPin({
        name: `Mặt bằng khảo sát #${pins.value.length + 1}`,
        note: nearby.length ? `Gần ${nearby.length} công ty (500m)` : 'Chưa có công ty trong 500m',
        lat,
        lon: lng,
        source: 'map_click',
      })
      highlightCompanies(props.map, nearby)
      pinMode.value = false
      canvas.style.cursor = ''
      props.map.off('click', mapClickHandler)
      mapClickHandler = null
    }
    props.map.on('click', mapClickHandler)
    showFeedback('Bấm vào 1 vị trí trên bản đồ để ghim khảo sát.')
  } else {
    canvas.style.cursor = ''
    if (mapClickHandler) {
      props.map.off('click', mapClickHandler)
      mapClickHandler = null
    }
  }
}

function addPin(input) {
  const duplicate = pins.value.find(
    (p) => Math.abs(p.lat - Number(input.lat)) < 0.00005 && Math.abs(p.lon - Number(input.lon)) < 0.00005
  )
  if (duplicate) {
    showFeedback(`Vị trí này đã có trong danh sách: "${duplicate.name}"`)
    return
  }
  const newPin = createSurveyPin(input, pins.value.length)
  pins.value = [...pins.value, newPin]
  isExpanded.value = true
  showFeedback(`Đã ghim "${newPin.name}"`)
}

function handleRemovePin(pinId) {
  pins.value = removeSurveyPin(pins.value, pinId)
  if (props.map) highlightCompanies(props.map, [])
}

function handleClearAll() {
  pins.value = []
  if (props.map) highlightCompanies(props.map, [])
  showFeedback('Đã xóa toàn bộ điểm ghim.')
}

function handleNoteInput(pinId, event) {
  pins.value = updateSurveyPinNote(pins.value, pinId, event.target.value)
}

function handleFocusPin(pin) {
  if (!props.map) return
  props.map.flyTo({ center: [Number(pin.lon), Number(pin.lat)], zoom: 15.5 })
  const nearby = getCompaniesWithinRadius(props.companies, Number(pin.lon), Number(pin.lat), 500)
  highlightCompanies(props.map, nearby)
}

async function handleRouteTo(target) {
  const res = await routeToLocation(props.routing, props.map, target)
  showFeedback(res.message)
}

async function handleCopySummary() {
  const text = formatPinsAsText(pins.value, props.companies)
  try {
    await navigator.clipboard.writeText(text)
    showFeedback('Đã sao chép danh sách khảo sát!')
  } catch {
    showFeedback('Không truy cập được clipboard.')
  }
}

function countNearby(pin, radiusMeters) {
  return getCompaniesWithinRadius(props.companies, Number(pin.lon), Number(pin.lat), radiusMeters).length
}

defineExpose({
  addPin,
  routeTo: handleRouteTo,
})

onMounted(() => {
  if (props.map) {
    syncSurveyPinsOnMap(props.map, pins.value)
  }
})

onBeforeUnmount(() => {
  clearTimeout(feedbackTimer)
  if (props.map && mapClickHandler) {
    props.map.off('click', mapClickHandler)
    props.map.getCanvas().style.cursor = ''
  }
})
</script>

<template>
  <aside class="survey-panel" aria-label="Công ty và Điểm ghim khảo sát">
    <div class="survey-panel-header">
      <button type="button" class="survey-panel-toggle" @click="isExpanded = !isExpanded">
        <span>Công ty &amp; Điểm ghim ({{ pins.length }})</span>
        <span class="survey-panel-chevron">{{ isExpanded ? '▾' : '▸' }}</span>
      </button>
    </div>

    <div v-show="isExpanded" class="survey-panel-body">
      <!-- Bộ lọc ngành nghề Công ty -->
      <div class="survey-section">
        <label class="survey-label" for="company-industry-filter">
          Lọc công ty theo ngành ({{ filteredCount }}/{{ companies.length }})
        </label>
        <select
          id="company-industry-filter"
          v-model="selectedIndustry"
          class="survey-select"
          :disabled="!companiesVisible"
          @change="handleIndustryChange"
        >
          <option value="ALL">Tất cả ngành nghề ({{ companies.length }})</option>
          <option v-for="ind in industries" :key="ind.name" :value="ind.name">
            {{ ind.name }} ({{ ind.count }})
          </option>
        </select>
      </div>

      <!-- Chế độ ghim điểm khảo sát -->
      <div class="survey-section survey-actions-row">
        <button
          type="button"
          class="survey-btn survey-btn--primary"
          :class="{ 'is-active': pinMode }"
          @click="togglePinMode"
        >
          {{ pinMode ? 'Hủy chế độ ghim' : '+ Ghim điểm trên bản đồ' }}
        </button>
        <button
          v-if="pins.length"
          type="button"
          class="survey-btn survey-btn--ghost"
          title="Sao chép danh sách khảo sát"
          @click="handleCopySummary"
        >
          Sao chép
        </button>
      </div>

      <p v-if="feedback" class="survey-feedback">{{ feedback }}</p>

      <!-- Danh sách Điểm ghim -->
      <div class="survey-pins-list">
        <p v-if="!pins.length" class="survey-empty">
          Chưa có điểm khảo sát. Bấm <strong>“+ Ghim điểm trên bản đồ”</strong> hoặc chọn <strong>“Ghim khảo sát”</strong> trong Popup công ty.
        </p>

        <article v-for="(pin, idx) in pins" :key="pin.id" class="survey-pin-card">
          <div class="survey-pin-top">
            <span class="survey-pin-index">#{{ idx + 1 }}</span>
            <strong class="survey-pin-name">{{ pin.name }}</strong>
          </div>
          <p class="survey-pin-stats">
            {{ pin.lat.toFixed(4) }}, {{ pin.lon.toFixed(4) }} ·
            <strong>{{ countNearby(pin, 500) }}</strong> cty/500m ·
            <strong>{{ countNearby(pin, 1000) }}</strong> cty/1km
          </p>
          <input
            type="text"
            class="survey-note-input"
            :value="pin.note"
            placeholder="Ghi chú khảo sát (giá thuê, chỗ để xe...)"
            @input="handleNoteInput(pin.id, $event)"
          />
          <div class="survey-pin-actions">
            <button type="button" class="survey-mini-btn" @click="handleFocusPin(pin)">Xem</button>
            <button
              type="button"
              class="survey-mini-btn survey-mini-btn--route"
              @click="handleRouteTo(pin)"
            >
              Chỉ đường
            </button>
            <button
              type="button"
              class="survey-mini-btn survey-mini-btn--danger"
              @click="handleRemovePin(pin.id)"
            >
              Xóa
            </button>
          </div>
        </article>
      </div>

      <div v-if="pins.length > 1" class="survey-footer">
        <button type="button" class="survey-clear-link" @click="handleClearAll">
          Xóa tất cả điểm ghim
        </button>
      </div>
    </div>
  </aside>
</template>
