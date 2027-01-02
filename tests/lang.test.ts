import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { EN } from '../src/core/en.ts'
import { aiPrompt } from '../src/core/ai.ts'
import { Store } from '../src/core/db.ts'
import { rowsToExcel } from '../src/core/export.ts'
import { SampleYouTube } from '../src/core/sample.ts'
import { Service } from '../src/core/service.ts'
import { fill, lang, locale, setLang, tr, trs } from '../src/core/lang.ts'

afterEach(() => setLang('vi'))

test('mặc định là tiếng Việt và giữ nguyên chữ trong mã', () => {
  assert.equal(lang(), 'vi'); assert.equal(locale(), 'vi-VN')
  assert.equal(tr('Cài đặt'), 'Cài đặt'); assert.equal(tr`Đã thêm ${3} mục vào danh sách chờ.`, 'Đã thêm 3 mục vào danh sách chờ.')
})
test('đổi sang tiếng Anh thì lấy chữ trong bảng dịch, đổi lại là về ngay', () => {
  setLang('en'); assert.equal(locale(), 'en-GB'); assert.equal(tr('Cài đặt'), 'Settings'); assert.equal(tr`Đã thêm ${3} mục vào danh sách chờ.`, 'Added 3 items to the queue.')
  setLang('vi'); assert.equal(tr('Cài đặt'), 'Cài đặt')
})
test('chữ chưa có trong bảng dịch thì hiện tiếng Việt chứ không để trống', () => {
  setLang('en'); assert.equal(tr('Một câu chưa ai dịch'), 'Một câu chưa ai dịch'); assert.equal(tr`Chưa dịch ${'a'} và ${2}`, 'Chưa dịch a và 2')
  assert.equal(tr('toString'), 'toString')
})
test('số ít, số nhiều và đổi thứ tự chỗ điền', () => {
  assert.deepEqual(fill('{0} {0|video|videos} in {1}', ['1', 'US']).join(''), '1 video in US')
  assert.deepEqual(fill('{0} {0|video|videos} in {1}', ['1,204', 'US']).join(''), '1,204 videos in US')
  assert.deepEqual(fill('{1}: {0}', [0, 'a']).join(''), 'a: 0')
  assert.deepEqual(fill('Giá {x} {} và {9}', []).join(''), 'Giá {x} {} và {9}')
})
test('tên trang dùng số nhiều trong tiếng Anh, tiếng Việt thì vẫn như cũ', () => {
  assert.deepEqual([trs('Từ khóa'), trs('Video')], ['Từ khóa', 'Video']); setLang('en'); assert.deepEqual([tr('Từ khóa'), trs('Từ khóa'), trs('Kênh'), trs('Tìm ngách')], ['Keyword', 'Keywords', 'Channels', 'Find niches'])
  assert.deepEqual([tr('Kịch bản'), trs('Kịch bản', 'bước'), trs('Dựng', 'bước')], ['Transcript', 'Script', 'Editing'])
})
test('chữ điền vào có dấu ngoặc nhọn thì giữ nguyên, không bị điền lần nữa', () => {
  assert.equal(tr`Đã lưu vào "${'{0} {1}'}".`, 'Đã lưu vào "{0} {1}".'); setLang('en'); assert.equal(tr`Đã lưu vào "${'{0} {1}'}".`, 'Saved to "{0} {1}".')
})
test('mỗi câu dịch dùng đúng các chỗ điền của câu gốc', () => {
  const holes = (s: string) => [...new Set([...s.matchAll(/\{(\d+)(?:\|[^{}]*)?\}/g)].map(m => m[1]))].sort().join()
  const bad = Object.entries(EN).filter(([vi, en]) => holes(vi) !== holes(en) || !en.trim())
  assert.deepEqual(bad, [])
})

/** Đọc một file mã: các câu nằm trong tr hoặc trx, các chuỗi thường, và phần còn lại sau khi bỏ chuỗi và ghi chú (chữ viết thẳng trong giao diện sẽ lộ ra ở đây). */
function readCode(s: string) {
  const keys: string[] = [], plain: string[] = []; let rest = ''
  const text = (raw: string) => raw.replace(/\\(u\{[0-9a-f]+\}|u[0-9a-f]{4}|[\s\S])/gi, (_, c: string) => c === 'n' ? '\n' : c === 't' ? '\t' : c === '\n' ? '' : c.length > 1 ? String.fromCodePoint(parseInt(c.replace(/[u{}]/g, ''), 16)) : c)
  const quoted = (i: number) => { let j = i + 1; while (s[j] !== s[i]) j += s[j] === '\\' ? 2 : 1; return j + 1 }
  /** Từ sau dấu mở tới dấu đóng của một khối mã, hoặc hết file. */
  const code = (i: number, end: string): number => {
    let deep = 0, before = ''
    while (i < s.length) {
      const c = s[i]!, two = s.slice(i, i + 2)
      if (two === '//' && before !== ':') { i = s.indexOf('\n', i); if (i < 0) return s.length; continue }
      if (two === '/*') { i = s.indexOf('*/', i) + 2; continue }
      if (c === "'" || c === '"') { const j = quoted(i); (/\btr\($/.test(s.slice(0, i)) ? keys : plain).push(text(s.slice(i + 1, j - 1))); i = j; before = 'x'; continue }
      if (c === '`') { const called = /\btrx?$/.test(s.slice(0, i)); let key = '', from = i + 1, n = 0; i++
        while (s[i] !== '`') { if (s[i] === '\\') i += 2; else if (s.startsWith('${', i)) { key += text(s.slice(from, i)) + `{${n++}}`; i = code(i + 2, '}') + 1; from = i } else i++ }
        key += text(s.slice(from, i)); (called ? keys : plain).push(key); i++; before = 'x'; continue }
      if (c === '/' && /[(,=:[!&|?{;>]/.test(before || ';') && s[i + 1] !== '>' && s[i - 1] !== '<') { let j = i + 1, box = false; while (s[j] !== '/' || box) { if (s[j] === '\\') j++; else if (s[j] === '[') box = true; else if (s[j] === ']') box = false; j++ } i = j + 1; before = 'x'; continue }
      if (c === '{') deep++
      if (c === '}') { if (!deep && end === '}') return i; deep-- }
      if (/\S/.test(c)) before = c
      rest += c; i++
    }
    return i
  }
  code(0, ''); return { keys, plain, rest }
}
const VIET = /[ăâđêôơưàằầèềìòồờùừỳáắấéếíóốớúứýảẳẩẻểỉỏổởủửỷãẵẫẽễĩõỗỡũữỹạặậẹệịọộợụựỵ]/i
const folder = (d: string) => readdirSync(new URL(`../src/${d}/`, import.meta.url)).filter(f => /\.tsx?$/.test(f)).map(f => ({ name: `${d}/${f}`, ...readCode(readFileSync(new URL(`../src/${d}/${f}`, import.meta.url), 'utf8').replace(/\r/g, '')) }))
const files = ['core', 'ui', 'main'].flatMap(folder).filter(f => f.name !== 'core/en.ts')

test('bộ đọc mã nhận đúng câu trong tr, chuỗi thường và chữ viết thẳng', () => {
  const r = readCode("const a = tr('Một \\'hai\\''), b = trx`Có ${x ? tr`ba ${n}` : '}'} và\\n ${'bốn'}` // tr('bỏ')\nconst c = s.replace(/[\"'`/]/g, 'năm'); <p title={tr('sáu')}>bảy</p>")
  assert.deepEqual(r.keys, ["Một 'hai'", 'ba {0}', 'Có {0} và\n {1}', 'sáu']); assert.deepEqual(r.plain, ['}', 'bốn', 'năm']); assert.match(r.rest, />bảy</); assert.doesNotMatch(r.rest, /bỏ/)
})
test('mọi câu app hiện ra đều có bản tiếng Anh', () => {
  const all = files.flatMap(f => f.keys.map(k => [f.name, k] as const)); assert.ok(all.length > 1200, `chỉ đọc được ${all.length} câu`)
  assert.deepEqual(all.filter(([, k]) => !Object.hasOwn(EN, k)), [])
  const many = files.flatMap(f => [...readFileSync(new URL(`../src/${f.name}`, import.meta.url), 'utf8').matchAll(/\btrs\('([^']+)'\)/g)].map(m => m[1]!)); assert.ok(many.length >= 4); assert.deepEqual(many.filter(k => !Object.hasOwn(EN, `${k} (nhiều)`)), [])
})
/** Chữ Việt để nguyên có chủ đích: lời dặn AI bản tiếng Việt, và chữ app dò trong trang YouTube tiếng Việt. Nước, thể loại, bảng từ có bản hai thứ tiếng ngay trong file của chúng. assistant.ts chỉ có lời dặn AI, guide.ts chỉ có từ để dò trong tài liệu. */
const KEPT: Record<string, RegExp> = { 'core/assistant.ts': /^/, 'core/guide.ts': /^/, 'core/ai.ts': /^(Bạn |<tu_khoa>|- \{0\} \(người xem ở)/, 'core/lang.ts': /^nhiều$/, 'ui/Ideas.tsx': /^bước$/, 'ui/Saved.tsx': /^bước$/, 'core/script.ts': /^(giờ|phút|giây|0\\s.*)$/, 'core/wiki.ts': /^tháng \{0\}\/\{1\}$/, 'core/spark.ts': /^(Gợi ý 10|Bạn giúp|\{0\} (Dựa|Ghép))/, 'core/split.ts': /^Bạn giúp/, 'core/todayai.ts': /^(Bạn giúp|Mỗi ý gồm|- keyword:|\n|\\nKhông nêu|\{0\}(\n|\\n))/, 'core/digest.ts': /^Bạn (giúp|tóm tắt)/, 'core/pitch.ts': /^Bạn giúp/, 'core/telling.ts': /^Bạn chỉ cho/, 'core/follow.ts': /^(documentary|nếu gì xảy) /, 'core/followai.ts': /^(Bạn giúp|\n|\{0\}(\n|\\n))/, 'core/chantalk.ts': /^(\{0\}(\n|\\n))/, 'core/chanai.ts': /^(Bạn giúp|\n|\\nBạn chỉ đọc|\{0\}(\n|\\n))/,
  'core/advice.ts': /^(\s*Số lượt đọc là của Wikipedia|Bạn giúp một|App đã tính|Thẻ <so_lieu>|Lượt đọc của một chủ đề vọt|Đưa ra 8 video)/, 'ui/Chart.tsx': /^tháng \{0\}$/,
  'core/lands.ts': /^(tháng \{0\}|Xin chào|Olá)$/, 'core/landai.ts': /^(\s*(Chỉ dựa vào số trong thẻ|Không nêu số view)|Bạn giúp một|\{0\}\s*(Thẻ <(so_lieu|dang_len)>|Xét chủ đề))/,
  'core/huntai.ts': /^(\s*(Không nêu số view|Mỗi từ khóa gồm)|Bạn giúp một|\{0\}\s*(Thẻ <dang_nong>|Giải nghĩa từ|Mở rộng chủ đề))/,
  'core/queueai.ts': /^(\s*(Không nêu số lượt|Mỗi từ khóa gồm)|\{0\}\s*(Thẻ <|Từ khóa trong thẻ)|Bạn (giúp một|chuyển từ khóa))/,
  'core/voice.ts': /^Bạn đọc kịch bản của một video/,
  'core/write.ts': /^(Bạn (viết|chuyển) kịch bản|flags: |Viết (ba cách|lời đọc|lại <)|Lập (dàn ý cho|\{0\} đoạn)|<cach_ke_mau>|Giọng kể: |Mở đầu(: | của video)|Giữ người nghe: |Đáng học: |Rút gọn <|Khoảng \{0\} chữ|Đây là đoạn cuối cùng)/ }
test('tên các bước ở màn hình chào đều có bản tiếng Anh, kể cả tên không có dấu', () => {
  const steps = [.../const STEPS = \[(.+?)\]/.exec(readFileSync('src/ui/Welcome.tsx', 'utf8'))![1]!.matchAll(/'([^']+)'/g)].map(m => m[1]!); assert.equal(steps.length, 4); assert.deepEqual(steps.filter(s => !Object.hasOwn(EN, s)), [])
})
test('không còn chữ tiếng Việt nào nằm ngoài bảng dịch', () => {
  const stray = files.filter(f => !/^core\/(places|words|categories)\.ts$/.test(f.name)).flatMap(f => f.plain.filter(s => VIET.test(s) && !Object.hasOwn(EN, s) && !KEPT[f.name]?.test(s)).map(s => [f.name, s.slice(0, 90)]))
  assert.deepEqual(stray, [])
  assert.deepEqual(files.filter(f => f.name.startsWith('ui/')).flatMap(f => (f.rest.match(/[^\n<>{}]*/g) ?? []).filter(s => VIET.test(s)).map(s => [f.name, s.trim()])), [])
})
test('bản tiếng Anh không sót chữ tiếng Việt, không thừa câu', () => {
  const own = /Ngôn ngữ/g
  assert.deepEqual(Object.entries(EN).filter(([, en]) => VIET.test(en.replace(own, ''))), [])
  assert.deepEqual(Object.entries(EN).filter(([vi, en]) => vi.length - vi.trimStart().length !== en.length - en.trimStart().length || vi.endsWith(' ') !== en.endsWith(' ')), [])
})

const row = async () => { const store = new Store(':memory:'), svc = new Service(store, new SampleYouTube()), q = { terms: { US: 'rome' }, days: 30 as const, durations: ['long' as const], order: 'viewCount' as const }; return { store, svc, rows: (await svc.scan(q)).rows } }
test('đổi ngôn ngữ thì chữ của dữ liệu mẫu đã nhớ đổi theo, số liệu giữ nguyên', async () => {
  const { store, svc, rows } = await row(), had = rows[0]!; assert.match(had.video.title, /^\[Mẫu\] /); store.putVideo({ ...had.video, id: 'that0000001', title: 'Video thật' })
  setLang('en'); await svc.relabel(); const v = store.video(had.video.id)!, c = store.channel(had.video.channelId)!
  assert.match(v.title, /^\[Sample\] /); assert.match(v.channelTitle, /\(sample\)$/); assert.ok(v.tags.includes('storytelling')); assert.match(c.title, /\(sample\)$/)
  assert.deepEqual([v.views, v.fetchedAt, v.publishedAt, c.subs], [had.video.views, had.video.fetchedAt, had.video.publishedAt, had.channel!.subs]); assert.equal(store.video('that0000001')!.title, 'Video thật')
})
test('file Excel và nội dung gửi AI theo ngôn ngữ đang chọn', async () => {
  setLang('en'); const { rows } = await row(), { default: Excel } = await import('exceljs'), book = new Excel.Workbook(); await book.xlsx.load(await rowsToExcel(rows, true) as never)
  const cells: string[] = []; book.eachSheet(s => { cells.push(s.name); s.eachRow(r => r.eachCell(c => { if (typeof c.value === 'string') cells.push(c.value) })) }); assert.deepEqual(cells.filter(c => VIET.test(c)), []); assert.ok(cells.includes('Published')); assert.ok(cells.includes('United States'))
  const n = store1().createNiche('Rome', Date.now()), said = aiPrompt({ ...n, notes: 'maps', ratings: { antoan: 4 } }); assert.match(said, /^Niche name: Rome\n\nStatus: Considering/); assert.match(said, /- Safety: 4\/5 \(1 = Very risky, 5 = Very safe\)/); assert.doesNotMatch(said, VIET)
})
const store1 = () => new Store(':memory:')
