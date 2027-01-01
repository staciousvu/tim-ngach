import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spanText, timeLeft } from '../src/core/clock.ts'

const steady = (n: number, step = 1000, by = 10) => Array.from({ length: n }, (_, i) => ({ ms: i * step, at: 30 + i * by }))
test('ước tính: viết đều thì tính đúng phần còn lại, càng viết càng ngắn', () => {
  // mỗi giây viết được 10 giây video, video dài 630 giây
  assert.equal(timeLeft(steady(11), 630, 10_000), 50); assert.equal(timeLeft(steady(31), 630, 30_000), 30); assert.equal(timeLeft(steady(61), 630, 60_000), 0)
})
test('ước tính: chưa có chữ, mới có một mốc hoặc chưa đủ hai giây thì chưa đoán', () => {
  assert.equal(timeLeft([], 600, 9000), null); assert.equal(timeLeft(steady(1), 600, 9000), null); assert.equal(timeLeft(steady(2, 500), 600, 1000), null); assert.equal(timeLeft(steady(20), 0, 20_000), null, 'không biết video dài bao nhiêu')
})
test('ước tính: theo tốc độ gần đây, đứng lại thì số giây tăng, đứng quá lâu thì thôi đoán', () => {
  const slow = [...steady(11), ...Array.from({ length: 40 }, (_, i) => ({ ms: 11_000 + i * 1000, at: 131 + i }))], now = slow.at(-1)!.ms
  assert.ok(Math.abs(timeLeft(slow, 270, now)! - 100) < 5, 'giờ chỉ còn một giây video mỗi giây')
  const m = steady(11); assert.ok(timeLeft(m, 630, 15_000)! > timeLeft(m, 630, 10_000)!); assert.equal(timeLeft(m, 630, 90_000), null)
})
test('ước tính: thời gian viết gọn, làm tròn cho đỡ nhảy số', () => {
  assert.deepEqual([7, 23, 58, 60, 84, 119, 150, 600].map(n => spanText(n)), ['5 giây', '25 giây', '1 phút', '1 phút', '1 phút 20 giây', '2 phút', '2 phút 30 giây', '10 phút'])
  assert.deepEqual([0, 12, 61].map(n => spanText(n, true)), ['0 giây', '12 giây', '1 phút 1 giây'], 'đếm đã chờ bao lâu thì đúng từng giây')
})
