import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { type Facts, rights, signs } from '../src/core/health.ts'
import { setLang } from '../src/core/lang.ts'

const T0 = new Date(2027, 0, 1, 9, 0).getTime()
const good: Facts = { online: true, sample: false, ai: 'ChatGPT', model: 'GPT thử', ready: true, rest: null, waiting: 0, running: false, paused: false, until: null, version: '1.41.0', update: { state: 'none', version: null, percent: 0 } }
const at = (k: string, f: Partial<Facts> = {}) => { const s = signs({ ...good, ...f }).find(s => s.k === k)!; return [s.tone, s.note] }
afterEach(() => setLang('vi'))

test('tình trạng app: mọi thứ ổn thì xanh, thứ tự cố định', () => {
  assert.deepEqual(signs(good).map(s => s.k), ['mang', 'youtube', 'ai', 'hangcho', 'ban'])
  assert.deepEqual(at('mang'), ['tot', 'Có kết nối']); assert.deepEqual(at('youtube'), ['tot', 'Đã có key']); assert.deepEqual(at('ai'), ['tot', 'ChatGPT, GPT thử']); assert.deepEqual(at('hangcho'), ['yen', 'Trống']); assert.deepEqual(at('ban'), ['tot', '1.41.0, mới nhất'])
})
test('tình trạng app: mất mạng thì nói mất mạng, không báo xanh', () => {
  assert.deepEqual(at('mang', { online: false }), ['loi', 'Mất mạng. Phần đã lưu vẫn xem được.'])
})
test('tình trạng app: thiếu key hay key đang nghỉ thì nhắc, gọi đúng tên AI đã chọn', () => {
  assert.deepEqual(at('youtube', { sample: true }), ['nhac', 'Chưa có key, đang hiện dữ liệu mẫu']); assert.deepEqual(at('ai', { ready: false }), ['nhac', 'Chưa có key ChatGPT'])
  assert.deepEqual(at('ai', { ai: 'Gemini', rest: 'ngay' }), ['nhac', 'Gemini đã hết lượt hôm nay']); assert.deepEqual(at('ai', { rest: 'tien' }), ['nhac', 'ChatGPT đã hết tiền hoặc chưa bật thanh toán']); assert.deepEqual(at('ai', { rest: 'sai' }), ['nhac', 'ChatGPT từ chối key này'])
  assert.deepEqual(at('ai', { rest: 'phut' }), ['nhac', 'ChatGPT đang nghỉ một lát']); assert.deepEqual(at('ai', { rest: 'model' }), ['nhac', 'Key ChatGPT chưa dùng được GPT thử'])
})
test('tình trạng app: danh sách chờ đang quét, đang đợi, tạm dừng', () => {
  assert.deepEqual(at('hangcho', { running: true, waiting: 2 }), ['tot', 'Đang quét, còn 2 mục chờ']); assert.deepEqual(at('hangcho', { running: true }), ['tot', 'Đang quét']); assert.deepEqual(at('hangcho', { waiting: 3 }), ['tot', 'Còn 3 mục đang chờ'])
  assert.deepEqual(at('hangcho', { waiting: 3, paused: true }), ['nhac', 'Đang tạm dừng, còn 3 mục']); assert.deepEqual(at('hangcho', { paused: true }), ['yen', 'Trống'], 'không còn gì để quét thì không cần nhắc')
  const [tone, note] = at('hangcho', { waiting: 3, until: T0 }); assert.equal(tone, 'nhac'); assert.match(note!, /^Quét tiếp lúc .*09:00/)
})
test('tình trạng app: bản mới, và không tự nhận là mới nhất khi chưa kiểm tra được', () => {
  const u = (state: NonNullable<Facts['update']>['state'], percent = 0) => at('ban', { update: { state, version: '1.42.0', percent } })
  assert.deepEqual(u('ready'), ['nhac', 'Bản 1.42.0 đã tải xong, bấm để cập nhật']); assert.deepEqual(u('loading', 40), ['yen', 'Đang tải bản 1.42.0: 40%'])
  for (const s of ['off', 'idle', 'checking', 'error'] as const) assert.deepEqual(u(s), ['yen', '1.41.0'], s); assert.deepEqual(at('ban', { update: null }), ['yen', '1.41.0'])
})
test('tình trạng app có tiếng Anh, số ít số nhiều đúng', () => {
  setLang('en'); assert.deepEqual(at('hangcho', { running: true, waiting: 1 }), ['tot', 'Scanning, 1 item waiting']); assert.deepEqual(at('hangcho', { waiting: 2, paused: true }), ['nhac', 'Paused, 2 items left'])
  for (const s of signs({ ...good, online: false, sample: true, ready: false })) assert.doesNotMatch(s.name + s.note, /[ạảãàáâậầấẩẫăắằặẳẵđêếềệểễịỉĩìíọỏõòóôộồốổỗơớờợởỡụủũùúưựừứửữỳýỵỷỹ]/i, s.note)
})
test('dòng bản quyền: từ năm app ra đời tới năm nay', () => {
  assert.equal(rights(T0), '© 2026–2027 vunb'); assert.equal(rights(new Date(2026, 11, 31).getTime()), '© 2026 vunb'); assert.equal(rights(new Date(2020, 0, 1).getTime()), '© 2026 vunb', 'máy sai ngày')
})
test('chấm xanh lan tỏa tắt theo công tắc hiệu ứng và chỉ dùng khi đang có mạng', () => {
  const css = readFileSync('src/ui/style.css', 'utf8'); assert.match(css, /\.live\[data-on\] i:before\{[^}]*animation:/); assert.match(css, /\[data-still\] \*:before[^{]*\{[^}]*animation:none!important/)
})
