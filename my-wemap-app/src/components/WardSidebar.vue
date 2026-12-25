<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  ward: { type: Object, default: null },
  allWards: { type: Array, default: () => [] },
  queryStats: { type: Object, default: null },
})

const emit = defineEmits(['close'])
const copied = ref(false)

const cityAvgPopulation = computed(() => {
  const valid = (props.allWards || []).filter((w) => typeof w.population_total === 'number' && w.population_total > 0)
  if (!valid.length) return 0
  return Math.round(valid.reduce((sum, w) => sum + w.population_total, 0) / valid.length)
})

const maxBarValue = computed(() => {
  const wardPop = props.ward?.population_total || 0
  return Math.max(wardPop, cityAvgPopulation.value, 1)
})

const age18to35Ratio = computed(() => {
  const total = props.ward?.population_total
  const young = props.ward?.age18_35_count
  if (typeof total !== 'number' || total <= 0 || typeof young !== 'number' || young < 0) {
    return null
  }
  return Math.min(100, Math.round((young / total) * 100))
})

async function copySummary() {
  if (!props.ward) return
  const text = [
    `[CafeSpot Hanoi] Báo cáo khảo sát: ${props.ward.name} (${props.ward.area_code})`,
    `- Dân số: ${props.ward.population_total?.toLocaleString() ?? 'N/A'} (Nguồn: ${props.ward.source_type})`,
    `- Tỷ lệ tuổi 18-35: ${age18to35Ratio.value !== null ? `${age18to35Ratio.value}%` : 'N/A'}`,
    props.queryStats
      ? `- Trong ranh giới: ${props.queryStats.cafesInside.length} cà phê, ${props.queryStats.amenitiesInside.length} tiện ích, ${props.queryStats.companiesInside.length} công ty`
      : '',
  ]
    .filter(Boolean)
    .join('\n')

  try {
    await navigator.clipboard.writeText(text)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 1800)
  } catch {
    copied.value = false
  }
}
</script>

<template>
  <aside v-if="ward" class="ward-sidebar" aria-label="Chi tiết phường/xã">
    <div class="sidebar-header">
      <div>
        <h3 class="sidebar-title">{{ ward.name }}</h3>
        <span class="sidebar-sub">{{ ward.area_code }} · Nguồn: {{ ward.source_type }}</span>
      </div>
      <button type="button" class="close-btn" @click="emit('close')">✕</button>
    </div>

    <div v-if="ward.source_type !== 'actual'" class="sim-warning">
      Số liệu dân số đang ở trạng thái <b>{{ ward.source_type }}</b> (chỉ dùng tham khảo khảo sát).
    </div>

    <!-- Biểu đồ cột: So sánh dân số với Trung bình TP. Hà Nội -->
    <div class="chart-card">
      <div class="chart-title">So sánh dân số với TB Hà Nội</div>
      <div class="bar-row">
        <span>Phường này</span>
        <div class="bar-track">
          <div
            class="bar-fill primary"
            :style="{ width: `${Math.round(((ward.population_total || 0) / maxBarValue) * 100)}%` }"
          ></div>
        </div>
        <b>{{ ward.population_total?.toLocaleString() ?? 'N/A' }}</b>
      </div>
      <div class="bar-row">
        <span>TB Hà Nội</span>
        <div class="bar-track">
          <div
            class="bar-fill secondary"
            :style="{ width: `${Math.round((cityAvgPopulation / maxBarValue) * 100)}%` }"
          ></div>
        </div>
        <b>{{ cityAvgPopulation.toLocaleString() }}</b>
      </div>
    </div>

    <!-- Biểu đồ tròn: Cơ cấu nhóm tuổi 18-35 -->
    <div class="chart-card">
      <div class="chart-title">Cơ cấu nhóm tuổi 18–35 (Khách trẻ)</div>
      <div v-if="age18to35Ratio !== null" class="pie-row">
        <div
          class="pie-circle"
          :style="{
            background: `conic-gradient(#0284c7 0% ${age18to35Ratio}%, #e2e8f0 ${age18to35Ratio}% 100%)`,
          }"
        ></div>
        <div class="pie-legend">
          <div><span class="dot blue"></span> 18–35 tuổi: <b>{{ age18to35Ratio }}%</b></div>
          <div><span class="dot gray"></span> Nhóm khác: <b>{{ 100 - age18to35Ratio }}%</b></div>
        </div>
      </div>
      <div v-else class="na-text">N/A — Không đủ dữ liệu cơ cấu tuổi.</div>
    </div>

    <button type="button" class="copy-btn" @click="copySummary">
      {{ copied ? 'Đã copy tóm tắt!' : 'Copy tóm tắt khảo sát' }}
    </button>
  </aside>
</template>

<style scoped>
.ward-sidebar {
  position: fixed;
  left: 12px;
  top: 120px;
  width: 280px;
  z-index: 3;
  background: rgba(255, 255, 255, 0.97);
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  padding: 10px 12px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.14);
  font: 12px/1.4 system-ui, sans-serif;
  color: #1e293b;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sidebar-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}
.sidebar-title {
  margin: 0;
  font-size: 14px;
  color: #0f172a;
}
.sidebar-sub {
  font-size: 11px;
  color: #64748b;
}
.close-btn {
  border: 0;
  background: #f1f5f9;
  border-radius: 6px;
  padding: 2px 6px;
  cursor: pointer;
}
.sim-warning {
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
  border-radius: 6px;
  padding: 5px 7px;
  font-size: 11px;
}
.chart-card {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 8px;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.chart-title {
  font-weight: 600;
  color: #0f172a;
}
.bar-row {
  display: grid;
  grid-template-columns: 62px 1fr 56px;
  align-items: center;
  gap: 6px;
  font-size: 11px;
}
.bar-track {
  height: 10px;
  background: #e2e8f0;
  border-radius: 99px;
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: 99px;
}
.bar-fill.primary {
  background: #0284c7;
}
.bar-fill.secondary {
  background: #94a3b8;
}
.pie-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.pie-circle {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  flex-shrink: 0;
}
.pie-legend {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 11.5px;
}
.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 4px;
}
.dot.blue {
  background: #0284c7;
}
.dot.gray {
  background: #e2e8f0;
  border: 1px solid #cbd5e1;
}
.na-text {
  color: #64748b;
  font-style: italic;
}
.copy-btn {
  padding: 6px 10px;
  border: 0;
  border-radius: 6px;
  background: #0284c7;
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}
.copy-btn:hover {
  background: #0369a1;
}
</style>
