import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gaze, NEAR } from '../src/core/cat.ts'
import { Store } from '../src/core/db.ts'
import { GUIDES, helpTitle, lookup, readable, readGuide, under } from '../src/core/guide.ts'
import { setLang } from '../src/core/lang.ts'
import { cleanPrefs, PAGES, PART_NAME, type SettingsPart } from '../src/core/prefs.ts'
import { Service } from '../src/core/service.ts'
import { AppError } from '../src/core/types.ts'
import { recent } from '../src/core/update.ts'
import type { YouTube } from '../src/core/youtube.ts'

const guide = readGuide(GUIDES.map(f => readFileSync(new URL(`../docs/huong-dan/${f}`, import.meta.url), 'utf8'))), first = (q: string) => lookup(guide, q)[0]?.title ?? ''

test('mèo hỗ trợ: trang nào, nhóm cài đặt nào cũng có mục hướng dẫn của nó', () => {
  const titles = new Set(guide.map(g => g.title)), need = [...PAGES.filter(p => p !== 'caidat').map(p => helpTitle(p)), ...(Object.keys(PART_NAME) as SettingsPart[]).map(k => helpTitle('caidat', k))]
  assert.deepEqual(need.filter(t => !titles.has(t)), [], 'đổi tên mục trong tài liệu thì nút Cách dùng trang này không tìm ra')
  assert.deepEqual(under(guide, 'Tìm ngách').map(g => g.title), ['Tìm ngách: Gợi ý khi gõ']); assert.deepEqual(under(guide, 'Tìm trong kho'), [])
  assert.deepEqual([...new Set(guide.map(g => g.book))], [0, 1, 2], 'biết mục nằm trong file nào để chia nhóm')
})
test('mèo hỗ trợ: gõ dở, gõ không dấu hay gõ tiếng Anh đều ra mục hướng dẫn', () => {
  assert.equal(first('sao lưu'), 'Sao lưu và khôi phục'); assert.equal(first('sao lu'), 'Sao lưu và khôi phục', 'chữ cuối mới gõ một nửa'); assert.equal(first('chia nho'), 'Chia nhỏ ngách'); assert.match(first('backup'), /^Sao lưu|dự phòng/); assert.equal(first('gửi ngách'), 'Gửi ngách cho người khác')
  assert.match(first('mục tiêu tuần'), /: Ba việc mỗi ngày/); assert.match(first('streak'), /: Ba việc mỗi ngày/); assert.match(first('điểm tin'), /: Nhờ AI ở trang đầu/)
  assert.match(first('làm sao lấy key youtube'), /^Lấy key YouTube/); assert.ok(lookup(guide, 'key').length > 1 && lookup(guide, 'key').length <= 7); assert.equal(new Set(lookup(guide, 'key')).size, lookup(guide, 'key').length, 'không lặp mục')
  for (const q of ['', '   ', '?!', 'thời tiết hôm nay thế nào', 'cách nấu phở bò']) assert.deepEqual(lookup(guide, q), [], q)
})
test('mèo hỗ trợ: app để tiếng Anh thì tên mọi mục và tên nút trong bài là tiếng Anh', () => {
  const soi = guide.find(g => g.title === 'Soi kênh')!; assert.equal(readable(soi).title, 'Soi kênh'); assert.equal(readable(soi).text, soi.text)
  setLang('en'); try {
    assert.deepEqual(guide.map(g => readable(g).title).filter(t => /[à-ỹđ]/i.test(t)), [], 'mục mới thì thêm tên tiếng Anh vào en.ts')
    assert.match(readable(guide.find(g => g.title === 'Ngách đã lưu')!).text, /\*\*Export to Excel\*\*/)
  } finally { setLang('vi') }
})
test('Có gì mới của bản đang dùng: bản mới nhất trước, không kể bản chưa cài', () => {
  const log = '# x\n## 2.1.0\n- chưa cài\n## 2.0.0\n- A\n* A en\n## 1.9.0\n- B\n## 1.8.0\n- C\n## 1.7.0\n- D\n'
  assert.deepEqual(recent(log, '2.0.0', 3).map(c => c.version), ['2.0.0', '1.9.0', '1.8.0']); assert.deepEqual(recent(log, '2.0.0', 1), [{ version: '2.0.0', lines: ['A'], en: ['A en'] }]); assert.deepEqual(recent('', '2.0.0', 3), [])
})
test('dán link: link video ra video kèm kênh, link kênh ra kênh, link lạ thì báo', async () => {
  const C = 'UC' + 'k'.repeat(22), asked: string[] = [], channel = { id: C, title: 'Kênh thử', handle: '@thu', createdAt: '2026-01-01T00:00:00Z', subs: 5, totalViews: 9, videoCount: 2, uploads: 'UU' + 'k'.repeat(22), thumb: '', fetchedAt: Date.now() }
  const yt = { videos: async (ids: string[]) => { asked.push('video'); return ids.filter(i => i !== 'khong_co_no').map(id => ({ id, channelId: C, channelTitle: 'Kênh thử', title: 'Một video', publishedAt: '2026-12-01T00:00:00Z', durationSec: 900, views: 1, likes: 1, comments: 1, tags: [], thumb: '', fetchedAt: Date.now() })) }, channels: async () => { asked.push('kenh'); return [channel] }, findChannel: async () => channel } as unknown as YouTube
  const svc = new Service(new Store(':memory:'), yt), a = await svc.lookup('https://youtu.be/vid00000001?si=abc'); assert.equal(a.row?.video.id, 'vid00000001'); assert.equal(a.row!.channel?.id, C); assert.equal(a.row!.country, ''); assert.equal(a.channel, null); assert.deepEqual(asked, ['video', 'kenh'], 'chỉ hỏi YouTube hai lượt')
  for (const l of [`https://www.youtube.com/channel/${C}`, 'youtube.com/@thu/videos']) { const r = await svc.lookup(l); assert.equal(r.row, null); assert.equal(r.channel?.title, 'Kênh thử') }
  await assert.rejects(svc.lookup('https://youtu.be/khong_co_no'), (e: AppError) => e.code === 'notfound'); await assert.rejects(svc.lookup('xin chào'), (e: AppError) => e.code === 'input' && /link một video hoặc một kênh/.test(e.message))
})
test('mắt mèo: nhìn về phía chuột khi chuột ở gần, ở xa thì thôi, không bao giờ nhìn ra ngoài tròng', () => {
  assert.equal(gaze(NEAR + 1, 0), null); assert.equal(gaze(0, -NEAR * 2), null)
  const left = gaze(-120, 0)!, right = gaze(60, 0)!, above = gaze(0, -100)!; assert.ok(left.x < right.x && above.y < 0)
  for (let a = 0; a < 360; a += 15) for (const r of [1, 40, NEAR - 1]) { const g = gaze(Math.cos(a) * r, Math.sin(a) * r)!; assert.ok(Math.abs(g.x + 18) <= 22 && Math.abs(g.y) <= 18, `${a} ${r}`) }
  assert.deepEqual(gaze(0, 0), { x: -18, y: 0 }, 'chuột ngay giữa mặt thì nhìn thẳng')
})
test('công tắc con mèo: mặc định hiện, tắt thì nhớ', () => { assert.equal(cleanPrefs({}).cat, true); assert.equal(cleanPrefs({ cat: false }).cat, false); assert.equal(cleanPrefs({ cat: 'x' }).cat, true) })
