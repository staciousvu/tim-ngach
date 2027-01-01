import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { setLang } from '../src/core/lang.ts'
import { Faults, issueUrl, mask, report, type Scene } from '../src/core/report.ts'
import { agreed, TERMS } from '../src/core/terms.ts'

afterEach(() => setLang('vi'))
const scene: Scene = { version: '1.34.0', windows: '10.0.22631', page: 'Tìm ngách', size: '1320×860', zoom: 125, sample: false, ai: 'Gemini', model: 'Gemini 3.5 Flash-Lite', hasKey: true, faults: [] }

test('che thông tin riêng: tên tài khoản Windows, email, chuỗi giống API key', () => {
  assert.equal(mask('Không ghi được C:\\Users\\An Nguyen\\Pictures\\a.jpg'), 'Không ghi được C:\\Users\\…\\Pictures\\a.jpg'); assert.equal(mask('file:///C:/Users/an/x'), 'file:///C:/Users/…/x')
  assert.equal(mask('gửi a.b+c@mail.com.vn nhé'), 'gửi [email] nhé')
  for (const k of ['AIza' + 'x1'.repeat(17) + 'a', 'sk-ant-api03-' + 'Ab9_'.repeat(12), 'sk-proj-' + 'q7'.repeat(20)]) assert.equal(mask(`key ${k}.`), 'key [đã che].')
  assert.equal(mask('Gemini không đọc được video dQw4w9WgXcQ lúc này, thử lại sau.'), 'Gemini không đọc được video dQw4w9WgXcQ lúc này, thử lại sau.')
})
test('nhớ các lỗi gần nhất, lỗi lặp lại thì gộp, không giữ mãi', () => {
  const f = new Faults(3); f.note('scan', 'hết lượt', 1); f.note('scan', 'hết lượt', 2); f.note('ideas', 'C:\\Users\\an\\x', 3); assert.deepEqual(f.list(), [{ at: 2, what: 'scan', message: 'hết lượt', times: 2 }, { at: 3, what: 'ideas', message: 'C:\\Users\\…\\x', times: 1 }])
  for (const n of [4, 5, 6]) f.note('x' + n, 'm', n); assert.deepEqual(f.list().map(x => x.what), ['x4', 'x5', 'x6']); f.note('dai', 'a'.repeat(5000), 9); assert.ok(f.list().at(-1)!.message.length <= 301)
})
test('bản báo lỗi: có điều người dùng tả và tình trạng máy, che cả chữ người dùng lỡ dán', () => {
  const t = report('Bấm Quét thì đứng. Key của tôi AIza' + 'x1'.repeat(17), { ...scene, faults: [{ at: Date.UTC(2027, 0, 1, 5), what: 'scan', message: 'Mất mạng', times: 3 }] })
  for (const x of ['Bấm Quét thì đứng.', '1.34.0', '10.0.22631', 'Tìm ngách', '1320×860, 125%', 'Gemini 3.5 Flash-Lite', 'scan: Mất mạng (3 lần)']) assert.ok(t.includes(x), x); assert.ok(!t.includes('AIza'))
  assert.match(report('', scene), /Chưa có lỗi nào/); setLang('en'); const en = report('Broken', { ...scene, sample: true, hasKey: false }); assert.ok(!/[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(en.replace('Tìm ngách', '')), en)
})
test('link GitHub điền sẵn nội dung và không quá dài, không cắt đôi chữ', () => {
  const u = new URL(issueUrl('Bấm Quét thì đứng\ndòng hai', 'nội dung')); assert.equal(u.hostname + u.pathname, 'github.com/staciousvu/tim-ngach/issues/new'); assert.equal(u.searchParams.get('title'), 'Bấm Quét thì đứng'); assert.equal(u.searchParams.get('body'), 'nội dung')
  const long = issueUrl('a'.repeat(300), 'ế😀'.repeat(4000)); assert.ok(long.length <= 7000, String(long.length)); assert.ok(!/[\ud800-\udfff](?![\udc00-\udfff])(?<![\ud800-\udbff][\udc00-\udfff])/.test(new URL(long).searchParams.get('body')!)); assert.ok(new URL(long).searchParams.get('title')!.length <= 80)
})
test('điều khoản: chưa đồng ý, đồng ý bản cũ, và dữ liệu hỏng đều phải hỏi lại', () => {
  for (const x of [null, '', 'hỏng', '{}', '{"v":0}', `{"v":${TERMS - 1}}`]) assert.equal(agreed(x), false, String(x)); assert.equal(agreed(JSON.stringify({ v: TERMS, at: 1 })), true); assert.equal(agreed(JSON.stringify({ v: TERMS + 1, at: 1 })), true)
})
