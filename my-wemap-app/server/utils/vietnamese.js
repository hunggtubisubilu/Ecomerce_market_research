/**
 * Chuẩn hóa tiếng Việt không dấu và tính tương đồng trigram (tương tự pg_trgm).
 */

export function normalizeVietnamese(input) {
  return String(input ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function buildTrigrams(input) {
  const normalized = normalizeVietnamese(input)
  if (!normalized) return new Set()

  const grams = new Set()
  const words = normalized.split(/[^a-z0-9]+/).filter(Boolean)
  for (const word of words) {
    const padded = `  ${word} `
    for (let i = 0; i <= padded.length - 3; i++) {
      grams.add(padded.slice(i, i + 3))
    }
  }
  return grams
}

export function trigramSimilarity(a, b) {
  const setA = buildTrigrams(a)
  const setB = buildTrigrams(b)
  if (setA.size === 0 || setB.size === 0) return 0

  let intersection = 0
  for (const gram of setA) {
    if (setB.has(gram)) intersection++
  }
  const union = setA.size + setB.size - intersection
  return union === 0 ? 0 : intersection / union
}

/**
 * Đánh giá độ khớp của 1 phường/xã với từ khóa tìm kiếm.
 * Kết hợp khớp chính xác/tiền tố/chuỗi con (không dấu, không phân biệt hoa/thường)
 * và khớp mờ trigram (ngưỡng >= 0.2 giống pg_trgm RPC).
 */
export function matchVietnameseArea(name, areaCode, rawQuery, threshold = 0.2) {
  const q = normalizeVietnamese(rawQuery)
  if (!q) return { matched: true, score: 1 }

  const normName = normalizeVietnamese(name)
  const normCode = normalizeVietnamese(areaCode)

  if (normName === q || normCode === q) {
    return { matched: true, score: 1.0 }
  }
  if (normName.startsWith(q)) {
    return { matched: true, score: 0.95 }
  }
  if (normName.includes(q) || normCode.includes(q)) {
    return { matched: true, score: 0.85 }
  }

  // Strip common administrative prefixes for fuzzy matching
  const strippedName = normName.replace(/^(phuong|xa|thi tran)\s+/, '')
  const strippedQuery = q.replace(/^(phuong|xa|thi tran)\s+/, '')

  const fullSim = trigramSimilarity(normName, q)
  const strippedSim = trigramSimilarity(strippedName, strippedQuery)
  const bestSim = Math.max(fullSim, strippedSim)

  return {
    matched: bestSim >= threshold,
    score: Number(bestSim.toFixed(4)),
  }
}
