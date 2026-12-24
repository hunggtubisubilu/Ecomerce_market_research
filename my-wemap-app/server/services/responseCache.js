import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'

/**
 * Bộ nhớ đệm phản hồi HTTP cho GeoJSON (in-memory LRU-like đơn giản theo TTL).
 * Lưu sẵn cả payload JSON gốc, bản nén Gzip và ETag để trả cực nhanh.
 */
export class ResponseCache {
  constructor({ ttlMs = 300000, maxEntries = 100 } = {}) {
    this.ttlMs = ttlMs
    this.maxEntries = maxEntries
    this.store = new Map()
  }

  get(key) {
    const entry = this.store.get(key)
    if (!entry) return null
    if (Date.now() >= entry.expiresAt) {
      this.store.delete(key)
      return null
    }
    return entry
  }

  set(key, payloadObject, extraHeaders = {}) {
    if (this.store.size >= this.maxEntries && !this.store.has(key)) {
      const oldestKey = this.store.keys().next().value
      if (oldestKey !== undefined) this.store.delete(oldestKey)
    }

    const payloadBuffer = Buffer.isBuffer(payloadObject)
      ? payloadObject
      : Buffer.from(JSON.stringify(payloadObject), 'utf8')
    const gzipBuffer = gzipSync(payloadBuffer)
    const digest = createHash('sha256').update(payloadBuffer).digest('hex').slice(0, 16)
    const etag = `W/"${digest}"`

    const entry = {
      payloadBuffer,
      gzipBuffer,
      etag,
      headers: { ...extraHeaders },
      expiresAt: Date.now() + this.ttlMs,
      createdAt: Date.now(),
    }

    this.store.set(key, entry)
    return entry
  }

  clear() {
    this.store.clear()
  }

  stats() {
    let activeEntries = 0
    const now = Date.now()
    for (const [key, entry] of this.store.entries()) {
      if (now >= entry.expiresAt) {
        this.store.delete(key)
      } else {
        activeEntries++
      }
    }
    return {
      activeEntries,
      ttlMs: this.ttlMs,
      maxEntries: this.maxEntries,
    }
  }
}
