<script setup>
import { reactive, ref } from 'vue'

const STORAGE_KEY = 'cafespot_demo_user'

function loadSavedUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

const currentUser = ref(loadSavedUser())
const showModal = ref(false)
const mode = ref('login') // 'login' | 'register' | 'membership'

const form = reactive({
  name: '',
  email: '',
  password: '',
  plan: 'Pro',
})
const errorMsg = ref('')

function saveUser(user) {
  currentUser.value = user
  if (user) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
  } else {
    localStorage.removeItem(STORAGE_KEY)
  }
}

function submitAuth() {
  errorMsg.value = ''
  if (!form.email.trim() || !form.password.trim()) {
    errorMsg.value = 'Vui lòng nhập email và mật khẩu.'
    return
  }
  const displayName =
    mode.value === 'register' && form.name.trim()
      ? form.name.trim()
      : form.email.split('@')[0]

  saveUser({
    name: displayName,
    email: form.email.trim(),
    plan: form.plan || 'Free',
  })
  showModal.value = false
}

function quickDemoLogin() {
  saveUser({
    name: 'Chủ quán Demo',
    email: 'demo@cafespot.vn',
    plan: 'Pro',
  })
  showModal.value = false
}

function selectPlan(plan) {
  if (!currentUser.value) {
    form.plan = plan
    mode.value = 'register'
    return
  }
  saveUser({ ...currentUser.value, plan })
  showModal.value = false
}

function logout() {
  saveUser(null)
}
</script>

<template>
  <div class="auth-bar">
    <div v-if="currentUser" class="auth-logged">
      <div class="auth-user-info">
        <span class="auth-name">{{ currentUser.name }}</span>
        <span class="plan-badge" :class="currentUser.plan.toLowerCase()">
          {{ currentUser.plan === 'Pro' ? 'Hội viên Pro' : 'Gói Free' }}
        </span>
      </div>
      <div class="auth-actions">
        <button type="button" class="mini-btn" @click="mode = 'membership'; showModal = true">
          Gói hội viên
        </button>
        <button type="button" class="mini-btn outline" @click="logout">Thoát</button>
      </div>
    </div>

    <div v-else class="auth-guest">
      <button type="button" class="auth-open-btn" @click="mode = 'login'; showModal = true">
        Đăng nhập / Đăng ký Hội viên
      </button>
    </div>
  </div>

  <div v-if="showModal" class="modal-backdrop" @click.self="showModal = false">
    <div class="modal-card" role="dialog" aria-label="Tài khoản & Hội viên CafeSpot Hanoi">
      <div class="modal-header">
        <strong>CafeSpot Hanoi — Tài khoản & Hội viên</strong>
        <button type="button" class="close-btn" @click="showModal = false">✕</button>
      </div>

      <div class="modal-tabs">
        <button type="button" :class="{ active: mode === 'login' }" @click="mode = 'login'">Đăng nhập</button>
        <button type="button" :class="{ active: mode === 'register' }" @click="mode = 'register'">Đăng ký</button>
        <button type="button" :class="{ active: mode === 'membership' }" @click="mode = 'membership'">Gói hội viên</button>
      </div>

      <form v-if="mode === 'login' || mode === 'register'" class="modal-form" @submit.prevent="submitAuth">
        <label v-if="mode === 'register'">
          Tên chủ quán / Thương hiệu
          <input v-model="form.name" type="text" placeholder="VD: Minh Anh Coffee" />
        </label>
        <label>
          Email
          <input v-model="form.email" type="email" placeholder="ten@gmail.com" />
        </label>
        <label>
          Mật khẩu
          <input v-model="form.password" type="password" placeholder="••••••" />
        </label>

        <p v-if="errorMsg" class="form-err">{{ errorMsg }}</p>

        <button type="submit" class="primary-btn">
          {{ mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản' }}
        </button>
        <button type="button" class="demo-btn" @click="quickDemoLogin">
          Dùng nhanh tài khoản Pro (Demo)
        </button>
      </form>

      <div v-else class="plans-grid">
        <div class="plan-card">
          <h4>Gói Free (0đ)</h4>
          <ul>
            <li>Xem 6 lớp bản đồ Hà Nội</li>
            <li>Tìm kiếm 126 xã/phường</li>
            <li>Xem chỉ số cơ bản</li>
          </ul>
          <button type="button" class="mini-btn" @click="selectPlan('Free')">Chọn Free</button>
        </div>

        <div class="plan-card pro">
          <h4>Gói Pro (199k/tháng)</h4>
          <ul>
            <li>Chấm điểm & Top 5 theo mô hình</li>
            <li>Truy vấn Polygon & Bán kính 500m</li>
            <li>Lưu Điểm ghim & Xuất báo cáo</li>
          </ul>
          <button type="button" class="primary-btn" @click="selectPlan('Pro')">Nâng cấp Pro (Demo)</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-bar {
  border-bottom: 1px solid #e2e8f0;
  padding-bottom: 6px;
  margin-bottom: 2px;
}
.auth-logged {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}
.auth-user-info {
  display: flex;
  align-items: center;
  gap: 5px;
  overflow: hidden;
}
.auth-name {
  font-weight: 600;
  color: #0f172a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 90px;
}
.plan-badge {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 99px;
  font-weight: 600;
}
.plan-badge.pro {
  background: #fef3c7;
  color: #b45309;
  border: 1px solid #fde68a;
}
.plan-badge.free {
  background: #e2e8f0;
  color: #475569;
}
.auth-actions {
  display: flex;
  gap: 4px;
}
.auth-open-btn {
  width: 100%;
  padding: 5px 8px;
  border: 1px solid #0284c7;
  border-radius: 6px;
  background: #f0f9ff;
  color: #0369a1;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.mini-btn {
  padding: 3px 6px;
  border: 1px solid #cbd5e1;
  border-radius: 5px;
  background: #f8fafc;
  color: #1e293b;
  font-size: 11px;
  cursor: pointer;
}
.mini-btn.outline {
  background: #fff;
}
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 999;
  background: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
}
.modal-card {
  width: 360px;
  max-width: calc(100vw - 24px);
  background: #fff;
  border-radius: 10px;
  padding: 14px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
  font: 12.5px/1.4 system-ui, sans-serif;
  color: #1e293b;
  text-align: left;
}
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.close-btn {
  border: 0;
  background: #f1f5f9;
  border-radius: 6px;
  padding: 2px 7px;
  cursor: pointer;
}
.modal-tabs {
  display: flex;
  gap: 6px;
  margin-bottom: 10px;
}
.modal-tabs button {
  flex: 1;
  padding: 6px;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  background: #f8fafc;
  cursor: pointer;
  font-size: 12px;
}
.modal-tabs button.active {
  background: #0284c7;
  border-color: #0284c7;
  color: #fff;
  font-weight: 600;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.modal-form label {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 12px;
}
.modal-form input {
  padding: 6px 8px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
}
.form-err {
  color: #dc2626;
  font-size: 11.5px;
  margin: 0;
}
.primary-btn {
  padding: 7px 10px;
  border: 0;
  border-radius: 6px;
  background: #0284c7;
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}
.demo-btn {
  padding: 6px 10px;
  border: 1px solid #f59e0b;
  border-radius: 6px;
  background: #fffbeb;
  color: #b45309;
  font-weight: 600;
  cursor: pointer;
}
.plans-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.plan-card {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 6px;
}
.plan-card.pro {
  border-color: #f59e0b;
  background: #fffbeb;
}
.plan-card h4 {
  margin: 0;
  font-size: 13px;
}
.plan-card ul {
  margin: 0;
  padding-left: 16px;
  font-size: 11px;
  color: #475569;
}
</style>
