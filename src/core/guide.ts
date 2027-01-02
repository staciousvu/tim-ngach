import { fold } from './filters.ts'
import { found } from './lang.ts'
import { type Page, PAGE_NAME, PART_NAME, type SettingsPart } from './prefs.ts'

/** Các file trong docs/huong-dan đi kèm app để trợ lý tra cách dùng. Sửa hướng dẫn là trợ lý biết theo, không phải chép lại ở đâu khác. */
export const GUIDES = ['01-cai-dat-va-key.md', '02-su-dung.md', '11-su-co.md']
/** Một mục hướng dẫn. also: từ khóa tiếng Anh, vì tài liệu viết bằng tiếng Việt, và cách người mới hay hỏi về mục đó. */
export interface Section { title: string; text: string; also: string; /** Nằm trong file thứ mấy của GUIDES. */ book: number }
/** Mục viết cho người sửa mã, người dùng app không cần. */
const CODE = /^(Khi sửa mã|Tìm nguyên nhân khi app báo)/
const ALSO: [RegExp, string][] = [
  [/^Cài app/, 'install setup download installer windows smartscreen'], [/^Lần mở đầu/, 'first start open beginner sample data welcome terms agree màn hình chào đồng ý điều khoản'], [/^Lấy key YouTube$/, 'get youtube api key google cloud console'], [/Hạn mức của key/, 'youtube quota limit units'],
  [/^Lấy key AI$/, 'get ai api key gemini chatgpt claude openai anthropic free price'], [/Key Google Cloud/, 'google cloud text to speech voice key free characters billing chirp giọng đọc'], [/Thêm key dự phòng/, 'backup spare extra api key rotate limit ran out'], [/Chọn model/, 'choose change model ai price cheap best đổi model đổi ai'],
  [/^Trang Cài đặt, từng nhóm$/, 'settings page options'], [/: Chung$/, 'general settings theme dark font size text bigger text size phông font cỡ chữ to lên chữ nhỏ quá phóng to chữ change language start page background menu animation nền tối nền sáng đổi ngôn ngữ tiếng anh'], [/: Về bạn$/, 'about you profile personal answer style tone name ai gọi tôi bằng gọi tôi là xưng hô cách trả lời'], [/: Tìm kiếm$/, 'search settings default countries small channel'], [/: Thông báo$/, 'notifications alerts quiet hours'], [/: API key$/, 'api key settings add delete'], [/: Dữ liệu$/, 'data settings download folder drive storage'], [/: Chấm điểm tự động$/, 'auto scoring locked score'], [/: Giới thiệu$/, 'about version privacy'],
  [/^Sao lưu/, 'backup back up restore data another computer export import chuyển dữ liệu sang máy khác mất dữ liệu'], [/^Cập nhật app/, 'update new version upgrade'], [/^Về lại bản cũ/, 'old version downgrade uninstall move computer'],
  [/^Làm quen/, 'interface overview menu screen tour'], [/^Quy trình/, 'workflow start beginner steps first what to do how to begin mới bắt đầu người mới bắt đầu từ đâu nên làm gì trước'], [/^Dành cho bạn$/, 'for you trending feed videos home'], [/^Tìm ngách$/, 'find niche scan search keyword country results'], [/Gợi ý khi gõ/, 'keyword suggestions autocomplete typing'],
  [/: Nhờ AI ở trang đầu/, 'topic of the day ask ai trend briefing explain keyword what does it mean giải nghĩa điểm tin'], [/: Ba việc mỗi ngày/, 'daily tasks to do weekly goal streak target habit nhắc việc chuỗi ngày mục tiêu turn off'], [/^Bảng kết quả/, 'results table filter sort export excel columns'], [/Chọn nhiều/, 'select multiple videos channels batch'], [/^Hoàn tác/, 'undo deleted mistake restore'], [/^Dấu ba chấm/, 'three dots menu actions video'], [/: Thêm từ khóa vào/, 'queue add keywords paste excel csv ai suggest translate group preset schedule repeat weekly hẹn giờ quét lặp lại mẫu quét dịch'], [/: Theo dõi lúc/, 'queue scan progress pause resume reorder drag scan now time left còn bao lâu tạm dừng'], [/: Xem kết quả và gỡ/, 'queue results merge quick look few videos no videos zero 0 video không ra video gộp'], [/: Sắp xếp, chọn nhiều/, 'queue filter search select many groups excel export clear undo'], [/^Danh sách chờ/, 'queue waiting list batch scan'], [/^Từ khóa$/, 'keywords tags saved phrases import csv vidiq'], [/^Từ khóa: Khám phá/, 'find new niche trending clusters hot topics expand hide junk tìm ngách mới đang nóng cụm mở rộng'], [/^Từ khóa: Nghĩa/, 'meaning translate rising falling countries interest nghĩa là gì nước nào quan tâm'], [/^Từ khóa: Rổ/, 'keyword basket cat drag select text bôi đen kéo thả giỏ'], [/^Từ khóa: Của bạn/, 'saved keywords sets sort remind từ đã lưu xếp bộ'],
  [/^So nước$/, 'compare countries map market bản đồ nước nào quốc gia thị trường'], [/: Khi chưa mở kênh nào/, 'recent channels new small channels worth a look kênh mới ít sub kênh đáng soi'], [/: Kênh này làm thế nào/, 'how channel works view mark reached map dots early days latest videos length mốc view bản đồ chấm kênh còn khỏe không độ dài video'], [/: Bốn ô tin ở đầu trang/, 'news hits view mark shared topic renamed title quiet channel tin mới video đáng xem đổi tên kênh im'], [/: Video của các kênh theo dõi/, 'handled new videos filter đánh dấu xem rồi lọc video mới'], [/: Kênh đang theo dõi/, 'pin pause group niche view mark reason ghim tạm ngưng nhóm lý do'], [/: AI đọc video của kênh theo dõi/, 'ai summary briefing compare two channels tóm tắt có nên làm bản tin so kênh'], [/: Hỏi AI về một kênh/, 'ask ai channel question listen timestamp learn from hỏi đáp kênh mở đầu dẫn chuyện giữ người xem học theo'], [/: Bốn thẻ của một kênh/, 'upload schedule series title style thumbnails ai template ideas lịch đăng giờ đăng kiểu tiêu đề khuôn kịch bản'], [/: So nhiều kênh/, 'compare channels side by side several links so sánh kênh nhiều link'], [/: Khi chưa gõ gì/, 'suggested topics recent comparisons income internet users chủ đề đáng so so gần đây sức mua người dùng mạng'], [/^Độ bền chủ đề$/, 'topic longevity durability evergreen wikipedia chart trend long term rising topics đang lên'], [/: Đọc kết luận/, 'conclusion verdict score scorecard demand stability trend'], [/: Sáu thẻ/, 'season months subtopics compare languages forecast spike jump overlay years video ideas mùa nhánh nhỏ so sánh ngôn ngữ ước đoán tăng vọt'], [/: Theo dõi, gắn/, 'follow topic monthly alert attach niche export report png pdf excel'], [/^So nước/, 'compare countries'], [/^Soi kênh/, 'inspect channel analyze competitor'], [/^Kênh theo dõi/, 'follow channels new videos tracking'], [/^Tìm trong kho/, 'search library stored local'], [/^Ngách đã lưu/, 'saved niches notes rating status score'],
  [/^Ý tưởng video/, 'video ideas board stages'], [/^Viết kịch bản/, 'write script ai outline opening'], [/^Thử ảnh bìa/, 'test thumbnail preview title'], [/^Xem ảnh bìa/, 'view thumbnail play video download image'], [/^Kịch bản$/, 'transcript subtitles translate bilingual summary'], [/^Lồng tiếng/, 'dubbing dub audio track ai voice listen read aloud text to speech narrator lồng tiếng giọng đọc nghe tiếng việt thuyết minh đổi giọng nam nữ'], [/^Video tương tự/, 'similar related videos'], [/^Đọc bình luận/, 'comments read'],
  [/^Chia nhỏ/, 'split niche smaller sub-niche long tail narrow down'], [/^Chưa biết/, 'no idea topic suggestions inspiration combine niches mix'], [/^10 video/, 'ten video ideas suggest titles'], [/^Gửi ngách/, 'send share niche friend file open received chia sẻ gửi cho bạn bè mở file'], [/^Đồng hồ và nền động/, 'clock time zone world clock live background snow rain christmas tet fireworks scene đổi múi giờ xem giờ tuyết rơi noel mưa hình nền bật tắt nền'], [/^Mèo hỗ trợ/, 'cat helper assistant corner mascot paste link quick idea help panel con mèo ở góc là gì tắt con mèo trợ giúp dán link'], [/^Báo lỗi/, 'report problem bug contact feedback support liên hệ góp ý người làm app'], [/^Đi nhanh/, 'quick jump ctrl k go to'], [/^Phím tắt/, 'keyboard shortcuts hotkeys'], [/^Chat với AI/, 'ai chat assistant ask question message attach file image conversation gửi ảnh gửi tệp gửi file đính kèm tệp cuộc trò chuyện nhắn tin trợ lý hỏi ai'], [/^Tạo ảnh bằng AI/, 'create image generate draw picture edit image price cost vẽ ảnh vẽ tranh vẽ hình tạo hình sửa ảnh làm ảnh giá tạo ảnh không tạo được ảnh'],
  [/^YouTube và quét/, 'youtube scan error problem not working quota'], [/^Dữ liệu và key/, 'data key problem lost missing error'], [/^Kịch bản và AI/, 'transcript ai error problem gemini chatgpt claude busy limit'], [/^Xem video và ảnh/, 'video thumbnail problem cannot play'], [/^Thông báo và chạy nền/, 'notification background problem startup tray'],
]
/** Chữ nút trong tài liệu đổi sang ngôn ngữ app đang dùng, để trợ lý nói đúng tên nút người dùng đang thấy. */
const inApp = (s: string) => s.replace(/\*\*([^*\n]+)\*\*/g, (m, t: string) => { const x = found(t); return x ? `**${x}**` : m })
/** Tách các file hướng dẫn thành từng mục, bỏ link và bỏ mục dành cho người sửa mã. */
export function readGuide(docs: string[]): Section[] {
  return docs.flatMap((doc, book) => {
    const out: Section[] = []; let top = '', code = false, at: { title: string; lines: string[] } | null = null
    const end = () => { const text = at?.lines.join('\n').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\n{3,}/g, '\n\n').trim(); if (at && text && !CODE.test(at.title)) { const t = at.title; out.push({ title: t, text, also: ALSO.find(([r]) => r.test(t))?.[1] ?? '', book }) } at = null }
    for (const l of doc.replace(/\r/g, '').split('\n')) {
      if (l.trim().startsWith('```')) code = !code
      const h = code ? null : /^(#{1,3}) +(.+)$/.exec(l); if (!h) { at?.lines.push(l); continue }
      end(); if (h[1] === '##') top = h[2]!.trim(); if (h[1] !== '#') at = { title: h[1] === '###' ? `${top}: ${h[2]!.trim()}` : top, lines: [] }
    }
    end(); return out
  })
}

const split = (s: string) => s.normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean), pairs = (l: string[]) => l.slice(1).map((w, i) => `${l[i]} ${w}`)
/** Chữ có mặt ở khắp nơi, không giúp đoán người dùng hỏi về mục nào. */
const COMMON = new Set(split('là gì sao thế nào làm thì có không được cho của tôi bạn mình và hay hoặc với để ở trong ngoài này kia đó khi nếu một các những cái con từ tới ra vào lên xuống đi đến về như rồi chưa đã đang sẽ cần muốn phải nên giúp hỏi xem nói viết đâu ai mấy bao nhiêu nhé ạ ơi dùng app the a an is are do does did how what where when why who can could i my me you your it its to of in on for and or with from this that get into one ones use using please tell about ít nhiều hơn nhất rất cũng chỉ còn mà thấy người mới'))
const COMMON_BARE = new Set([...COMMON].map(fold))
interface Index { title: Set<string>; body: Set<string> }
const indexed = new WeakMap<Section[], { exact: Index[]; bare: Index[]; rare(w: string, bare: boolean): number }>()
function indexOf(guide: Section[]) {
  const had = indexed.get(guide); if (had) return had
  const make = (f: (s: string) => string): Index[] => guide.map(g => { const t = split(f(g.title)), a = split(f(g.also)), b = split(f(g.text)); return { title: new Set([...t, ...pairs(t), ...a, ...pairs(a)]), body: new Set([...b, ...pairs(b)]) } }), exact = make(s => s), bare = make(fold)
  const counts = [exact, bare].map(l => { const m = new Map<string, number>(); for (const x of l) for (const w of new Set([...x.title, ...x.body])) m.set(w, (m.get(w) ?? 0) + 1); return m })
  const made = { exact, bare, rare: (w: string, b: boolean) => Math.log((guide.length + 1) / ((counts[+b]!.get(w) ?? 0) + 1)) }; indexed.set(guide, made); return made
}
/** Gõ có dấu thì so đúng dấu; cả câu không dấu thì so không dấu, như các ô tìm khác trong app. */
function score(guide: Section[], ask: string): { g: Section; n: number }[] {
  const words = split(ask), loose = fold(ask) === ask.normalize('NFC').toLowerCase(), { exact, bare, rare } = indexOf(guide), list = loose ? bare : exact, common = loose ? COMMON_BARE : COMMON
  const one = [...new Set(words)].filter(w => !common.has(w)), two = [...new Set(pairs(words))].filter(p => !p.split(' ').every(w => common.has(w)))
  // Chữ mà cả hướng dẫn không có là dấu hiệu câu hỏi nằm ngoài app. Cụm có chữ quá thường như "the model" thì không tính; không còn cụm nào thì xét từng chữ
  const firm = two.filter(p => !p.split(' ').some(w => common.has(w))), look = firm.length ? firm : one, known = look.length ? look.filter(p => list.some(x => x.title.has(p) || x.body.has(p))).length / look.length : 1
  return guide.map((g, i) => { const x = list[i]!; let n = one.length && one.every(w => x.title.has(w)) ? 4 : 0, hit = n > 0; for (const p of two) if (x.title.has(p)) { n += 3 + 2 * rare(p, loose); hit = true } else if (x.body.has(p)) n += rare(p, loose); for (const w of one) if (x.title.has(w)) { n += 1 + rare(w, loose); hit = true } else if (x.body.has(w)) n += rare(w, loose) / 4
    return { g, n: n * (.35 + .65 * known) * (hit ? 1 : .5) } }).sort((a, b) => b.n - a.n)
}
/** Dưới mức này thì coi như câu hỏi không liên quan tới cách dùng app. */
const ENOUGH = 4.2
/** Các mục hướng dẫn hợp với câu hỏi, mục hợp nhất đứng đầu. past: các câu hỏi trước, chỉ dùng khi câu này quá ngắn để tự hiểu, kiểu "nói kỹ hơn đi". size: tổng số chữ cái tối đa. */
export function choose(guide: Section[], ask: string, past: string[], size: number): Section[] {
  let l = score(guide, ask); if ((l[0]?.n ?? 0) < ENOUGH && past.length && split(ask).length <= 8) l = score(guide, `${past.at(-1)} ${ask}`)
  const top = l[0]?.n ?? 0, out: Section[] = []; if (top < ENOUGH) return out
  for (const { g, n } of l) { if (n < Math.max(ENOUGH * .8, top * .45) || out.length >= 4) break; const room = size - out.reduce((a, x) => a + x.text.length, 0); if (room < 400) break; const text = inApp(g.text); out.push({ ...g, title: found(g.title) ?? g.title, text: text.length > room ? `${text.slice(0, room - 1)}…` : text }) }
  return out
}

/** Tên mục hướng dẫn của một trang, hoặc của một nhóm trong Cài đặt. Trùng với tên mục trong tài liệu, có bài thử canh. */
export const helpTitle = (p: Page, part: SettingsPart = 'chung') => p === 'caidat' ? `Trang Cài đặt, từng nhóm: ${PART_NAME[part]}` : PAGE_NAME[p]
/** Các mục con nằm trong một mục. */
export const under = (guide: Section[], title: string) => guide.filter(g => g.title.startsWith(`${title}: `))
/** Tên mục và chữ trên nút theo ngôn ngữ của app. Phần còn lại của bài chỉ có tiếng Việt. */
export const readable = (g: Section) => ({ title: g.title.split(': ').map(t => found(t) ?? t).join(': '), text: inApp(g.text) })
/** Tìm trong lúc gõ: mục có tên hoặc từ khóa chứa đủ các chữ đang gõ đứng trước, chữ cuối gõ dở cũng được. Sau đó là các mục hợp với cả câu. */
export function lookup(guide: Section[], ask: string, max = 7): Section[] {
  const words = split(fold(ask)), line = words.join(' '); if (!words.length) return []
  const flat = (s: string) => ` ${split(fold(s)).join(' ')}`, all = (s: string) => words.every(w => s.includes(` ${w}`))
  const rank = (g: Section) => { const t = flat(g.title), en = flat(readable(g).title); return t.startsWith(` ${line}`) || en.startsWith(` ${line}`) ? 0 : t.includes(` ${line}`) || en.includes(` ${line}`) ? 1 : all(t) || all(en) ? 2 : all(`${t}${en}${flat(g.also)}`) ? 3 : 4 }
  const named = guide.map(g => ({ g, n: rank(g) })).filter(x => x.n < 4).sort((a, b) => a.n - b.n).map(x => x.g)
  return [...new Set([...named, ...score(guide, ask).filter(x => x.n >= ENOUGH * .8).map(x => x.g)])].slice(0, max)
}
