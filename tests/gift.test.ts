import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pack, unpack } from '../src/core/backup.ts'
import { Store } from '../src/core/db.ts'
import { inside, open, put, wrap } from '../src/core/gift.ts'
const ALL = { notes: true, ratings: true, ideas: true, items: true, by: true }

const T0 = Date.UTC(2027, 0, 1)
function setup() {
  const s = new Store(':memory:'), n = s.createNiche('Lịch sử La Mã', T0)
  s.saveNiche({ ...n, notes: 'ghi chú riêng', tags: ['sử'], ratings: { antoan: 4 }, targetViews: 5000, rpmLow: 2, rpmHigh: 9, aiText: 'AI góp ý', autoScan: true, lastAutoScan: 9, status: 'lam', query: { terms: { US: 'rome' }, days: 30, durations: ['long'], order: 'viewCount' } })
  s.addItem(n.id, 'video', 'vid00000001'); s.addItem(n.id, 'channel', 'UC' + 'a'.repeat(22)); s.addAlert('video', 'vid00000001', 'views', 500)
  s.addIdea({ title: 'Ngày cuối của Pompeii', stage: 'dang', notes: 'mở đầu bằng tro bụi', niche: n.id, refs: ['vid00000002'], link: 'https://youtu.be/rieng', posted: '2026-12-01', createdAt: 1, updatedAt: 2 })
  s.addIdea({ title: 'Ý của ngách khác', stage: 'ytuong', notes: '', niche: null, refs: [], createdAt: 1, updatedAt: 2 })
  return { s, n: s.niche(n.id)! }
}
const give = (o = {}, sample = false) => { const { s, n } = setup(); return wrap(s, n.id, { ...ALL, ...o }, { version: '1.34.0', at: T0, by: ' Vũ ', sample }) }

test('gửi ngách: đủ phần đã chọn, không có số liệu YouTube, số tính thu nhập hay góp ý của AI', () => {
  const g = give(), raw = JSON.stringify(g)
  assert.equal(g.niche.name, 'Lịch sử La Mã'); assert.equal(g.niche.notes, 'ghi chú riêng'); assert.deepEqual(g.niche.ratings, { antoan: 4 }); assert.deepEqual(g.niche.tags, ['sử']); assert.equal(g.niche.query!.terms.US, 'rome'); assert.equal(g.by, 'Vũ')
  assert.deepEqual(g.items, [['video', 'vid00000001'], ['channel', 'UC' + 'a'.repeat(22)]]); assert.deepEqual(g.ideas, [{ title: 'Ngày cuối của Pompeii', notes: 'mở đầu bằng tro bụi', refs: ['vid00000002'] }])
  assert.ok(!/5000|rpm|targetViews|AI góp ý|aiText|youtu\.be|posted|autoScan|"lam"|500/i.test(raw), raw)
})
test('gửi ngách: bỏ chọn phần nào thì phần đó không nằm trong file', () => {
  const g = give({ notes: false, ratings: false, ideas: false, by: false }), raw = JSON.stringify(g)
  assert.ok(!/ghi chú riêng|Pompeii|tro bụi|Vũ|antoan"?:4/.test(raw), raw); assert.deepEqual(g.niche.ratings, {}); assert.deepEqual(g.ideas, []); assert.equal(g.by, ''); assert.equal(g.items.length, 2)
  assert.deepEqual(give({ items: false }).items, [])
})
test('gửi ngách: phần Ý tưởng ghi trước đây đi cùng Ghi chú, tắt Ghi chú là không còn trong file', () => {
  const { s, n } = setup(); s.saveNiche({ ...n, notes: '', ideas: 'dòng ý cũ viết tay' }); const g = (notes: boolean, ideas: boolean) => wrap(s, n.id, { ...ALL, notes, ideas }, { version: '1.34.0', at: T0, by: '', sample: false })
  assert.ok(!JSON.stringify(g(false, true)).includes('dòng ý cũ')); assert.equal(g(true, false).niche.ideas, 'dòng ý cũ viết tay'); assert.equal(inside(g(true, false)).notes, true); assert.equal(inside(g(false, true)).notes, false)
})
test('gửi ngách trong lúc dùng dữ liệu mẫu: không kèm video giả', () => {
  const g = give({}, true); assert.deepEqual(g.items, []); assert.deepEqual(g.ideas[0]!.refs, []); assert.equal(g.ideas.length, 1)
})
test('mở ngách được gửi: thêm thành ngách mới, không đụng ngách đang có, hoàn tác được', () => {
  const raw = JSON.stringify(give()), t = new Store(':memory:'), old = t.createNiche('Lịch sử La Mã', 1), g = open('\ufeff' + raw)
  assert.deepEqual(inside(g), { name: 'Lịch sử La Mã', by: 'Vũ', at: T0, notes: true, ratings: 1, ideas: 1, videos: 1, channels: 1, scan: true })
  const { id, back } = put(t, g, T0 + 5), n = t.niche(id)!
  assert.notEqual(id, old.id); assert.equal(n.name, 'Lịch sử La Mã (2)'); assert.equal(n.status, 'xem'); assert.equal(n.autoScan, false); assert.equal(n.lastAutoScan, null); assert.equal(n.targetViews, null); assert.equal(n.createdAt, T0 + 5)
  assert.deepEqual(t.items(id).map(i => i.ref), ['vid00000001', 'UC' + 'a'.repeat(22)]); const i = t.ideas()[0]!; assert.deepEqual([i.niche, i.stage, i.title, i.refs], [id, 'ytuong', 'Ngày cuối của Pompeii', ['vid00000002']])
  assert.equal(put(t, g, T0).id > id, true); assert.ok(t.niches().some(x => x.name === 'Lịch sử La Mã (3)'))
  back(); assert.equal(t.niche(id), null); assert.equal(t.ideas().filter(x => x.niche === id).length, 0); assert.ok(t.niche(old.id))
})
test('mở ngách được gửi: file lạ bị từ chối và nói rõ mở ở đâu, phần hỏng thì bỏ', () => {
  for (const x of ['', 'xin chào', '{}', 'null', '[]', '{"app":"khac"}', '{"app":"creator-manager-ngach","format":1,"niche":{"name":" "}}']) assert.throws(() => open(x), /không phải file ngách/, x)
  assert.throws(() => open('{"app":"creator-manager-ngach","format":2,"niche":{"name":"a"}}'), /phiên bản app mới hơn/)
  assert.throws(() => open(JSON.stringify(pack(setup().s, null, new Store(':memory:'), '1', 1))), /bản sao lưu.*Khôi phục từ file/)
  const g = open(JSON.stringify({ app: 'creator-manager-ngach', format: 1, by: 5, niche: { name: 'a'.repeat(300), ratings: { antoan: 99 }, query: { terms: {} }, tags: [1, 'x'], notes: 7 }, items: [['video', '../x'], ['phim', 'a'], null, ['video', 'vid00000001'], ['video', 'vid00000001']], ideas: [{ title: '' }, 5, { title: 'được', refs: ['ok', '../'], niche: 88, stage: 'dang', draft: { parts: [] } }] }))
  assert.equal(g.niche.name.length, 120); assert.deepEqual([g.niche.ratings, g.niche.query, g.niche.tags, g.niche.notes, g.by, g.at], [{}, null, ['x'], '', '', 0]); assert.deepEqual(g.items, [['video', 'vid00000001']]); assert.deepEqual(g.ideas, [{ title: 'được', notes: '', refs: ['ok'] }])
  put(new Store(':memory:'), g, 1)
})
test('file ngách không bao giờ bị nhận nhầm là bản sao lưu, kể cả ở bản app cũ', () => {
  const raw = JSON.stringify(give()); assert.notEqual(JSON.parse(raw).app, 'timngach'); assert.throws(() => unpack(raw), /Mở ngách được gửi/)
})
