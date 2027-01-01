import ExcelJS from 'exceljs'
import type { ChannelRow } from './filters.ts'
import { countryName } from './places.ts'
import { CHECKLIST, ownIncome, ownScore, PRESETS, STATUS } from './review.ts'
import { nameOf, nextTime, termOf } from './lineup.ts'
import type { Niche, NicheItem, QueueItem, Row } from './types.ts'
import { dayText, lang, locale, tr } from './lang.ts'

const OWN = 'Đánh giá của bạn, không phải từ YouTube'
const EXPIRE = 'Số liệu lấy từ YouTube. Xóa hoặc xuất lại file này trong vòng 30 ngày kể từ ngày lấy số.'
const SAMPLE = 'Dữ liệu mẫu: kênh, video và số liệu đều là giả, không phải từ YouTube.'
const day = (v: string | number) => v ? dayText(v) : ''
const videoUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`
const channelUrl = (id: string) => `https://www.youtube.com/channel/${id}`
const n = (v: number | null | undefined) => v ?? tr('Ẩn')

function sheet(wb: ExcelJS.Workbook, name: string, note: string, cols: [string, number][]) {
  const s = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 2 }] })
  s.addRow([note]); s.getRow(1).font = { italic: true }
  s.addRow(cols.map(c => c[0])); s.getRow(2).font = { bold: true }
  cols.forEach(([, w], i) => { s.getColumn(i + 1).width = w })
  s.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: cols.length } }
  return s
}
function videoSheet(wb: ExcelJS.Workbook, name: string, rows: Row[], sample: boolean) {
  const from = rows.some(r => r.from), s = sheet(wb, name, tr(sample ? SAMPLE : EXPIRE), [...(from ? [[tr('Từ khóa'), 36] as [string, number]] : []), [tr('Nước'), 14], ['Video', 60], ['Link video', 44], [tr('Kênh'), 28], [tr('Link kênh'), 56], [tr('View'), 14], [tr('Like'), 12], [tr('Bình luận'), 12], [tr('Sub'), 14], [tr('Số video của kênh'), 18], [tr('Ngày đăng'), 13], [tr('Ngày tạo kênh'), 15], [tr('Độ dài (phút)'), 14], [tr('Ngày lấy số'), 13]])
  for (const { country, countries, video: v, channel: c, from: f } of rows) s.addRow([...(from ? [(f ?? []).join(', ')] : []), (countries ?? [country]).map(countryName).join(', '), v.title, videoUrl(v.id), v.channelTitle, channelUrl(v.channelId), n(v.views), n(v.likes), n(v.comments), n(c?.subs), n(c?.videoCount), day(v.publishedAt), day(c?.createdAt ?? ''), Math.round(v.durationSec / 6) / 10, day(v.fetchedAt)])
}
export async function rowsToExcel(rows: Row[], sample = false): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook(); videoSheet(wb, tr('Kết quả'), rows, sample)
  return new Uint8Array(await wb.xlsx.writeBuffer())
}
/** Tên trang Excel: tối đa 31 chữ, không có ký tự Excel cấm, không trùng nhau dù khác hoa thường. */
function sheetName(text: string, used: Set<string>): string {
  const base = text.replace(/[*?:\\/[\]']/g, ' ').replace(/\s+/g, ' ').trim() || '-'
  for (let n = 1; ; n++) { const tail = n > 1 ? ` (${n})` : '', s = base.slice(0, 31 - tail.length).trim() + tail; if (!used.has(s.toLowerCase())) { used.add(s.toLowerCase()); return s } }
}
/** Cả danh sách chờ: trang đầu là tổng hợp, sau đó mỗi từ khóa còn kết quả có một trang video. */
export async function queueToExcel(list: { item: QueueItem; rows: Row[] }[], sample = false, step?: (at: number, of: number, name: string) => Promise<void>): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook(), sum = tr('Tổng hợp'), used = new Set([sum.toLowerCase()]), STATE = { cho: tr('Đang chờ'), xong: tr('Xong'), loi: tr('Lỗi') }, moment = (t: number | null) => t ? new Date(t).toLocaleString(locale()) : ''
  const s = sheet(wb, sum, tr(sample ? SAMPLE : EXPIRE), [[tr('Nhóm'), 24], [tr('Từ khóa'), 48], [tr('Nước'), 28], [tr('Số ngày'), 10], [tr('Trạng thái'), 12], [tr('Số video'), 10], [tr('Video mới'), 10], [tr('Lúc xong'), 20], [tr('Lần quét sau'), 20], [tr('Ghi chú'), 40], [tr('Trang'), 32]])
  for (const [n, { item: i, rows }] of list.entries()) {
    await step?.(n + 1, list.length, nameOf(i.query)); const name = rows.length ? sheetName(nameOf(i.query), used) : ''; if (name) videoSheet(wb, name, rows, sample)
    s.addRow([i.group ?? '', termOf(i.query), Object.keys(i.query.terms).map(countryName).join(', '), i.query.days, STATE[i.state], i.count ?? '', i.fresh ?? '', moment(i.doneAt), moment(nextTime(i)), i.note, name])
  }
  return new Uint8Array(await wb.xlsx.writeBuffer())
}
export async function channelsToExcel(list: ChannelRow[], sample = false): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook()
  const s = sheet(wb, tr('Kênh'), tr(sample ? SAMPLE : EXPIRE), [[tr('Kênh'), 36], [tr('Link kênh'), 56], [tr('Tìm thấy ở'), 24], [tr('Sub'), 14], [tr('Tổng view'), 16], [tr('Số video'), 12], [tr('Ngày tạo kênh'), 15], [tr('Ngày lấy số'), 13]])
  for (const { channel: c, countries } of list) s.addRow([c.title, channelUrl(c.id), countries.map(countryName).join(', '), n(c.subs), n(c.totalViews), n(c.videoCount), day(c.createdAt), day(c.fetchedAt)])
  return new Uint8Array(await wb.xlsx.writeBuffer())
}
export async function nichesToExcel(list: { niche: Niche; items: NicheItem[]; ideas?: string[] }[], sample = false): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook()
  const a = sheet(wb, tr('Ngách của bạn'), tr(OWN), [[tr('Ngách'), 32], [tr('Trạng thái'), 12], [tr('Nhãn'), 24], ...CHECKLIST.map(c => [tr(c.label), 14] as [string, number]), [tr('Điểm tự chấm'), 14], [tr('Mẫu trọng số'), 18], [tr('View mục tiêu'), 14], [tr('Thu nhập tính thử thấp ($)'), 24], [tr('Thu nhập tính thử cao ($)'), 24], [tr('Ghi chú'), 60], [tr('Ý tưởng'), 60]])
  for (const { niche: x, ideas } of list) {
    const s = ownScore(x.ratings, x.weights).score, inc = ownIncome(x.targetViews, x.rpmLow, x.rpmHigh)
    a.addRow([x.name, tr(STATUS[x.status]), x.tags.join(', '), ...CHECKLIST.map(c => x.ratings[c.key] ?? ''), s === null ? '' : Math.round(s * 10) / 10, tr(PRESETS[x.preset]?.label ?? 'Tự chỉnh'), x.targetViews ?? '', inc?.[0] ?? '', inc?.[1] ?? '', x.notes, allIdeas(x, ideas)])
  }
  const b = sheet(wb, tr('Kênh và video mẫu'), tr(sample ? SAMPLE : EXPIRE), [[tr('Ngách'), 32], [tr('Loại'), 10], [tr('Tên'), 60], ['Link', 56], ['View video', 14], [tr('Sub kênh'), 14], [tr('Ngày lấy số'), 13]])
  for (const { niche: x, items } of list) for (const i of items) {
    const d = i.video ?? i.channel
    b.addRow([x.name, i.kind === 'video' ? 'Video' : tr('Kênh'), d?.title ?? tr('Không còn dữ liệu'), i.kind === 'video' ? videoUrl(i.ref) : channelUrl(i.ref), i.video ? n(i.video.views) : '', i.channel ? n(i.channel.subs) : '', d ? day(d.fetchedAt) : ''])
  }
  return new Uint8Array(await wb.xlsx.writeBuffer())
}

const allIdeas = (x: Niche, ideas: string[] = []) => [...ideas, x.ideas.trim()].filter(Boolean).join('\n')
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const f = (v: number | null) => v === null ? tr('Ẩn') : v.toLocaleString(locale())
export function nicheToHtml(x: Niche, items: NicheItem[], now: number, sample = false, ideas: string[] = []): string {
  const s = ownScore(x.ratings, x.weights), inc = ownIncome(x.targetViews, x.rpmLow, x.rpmHigh)
  const usd = (v: number) => v.toLocaleString(locale(), { maximumFractionDigits: 0 })
  const block = (t: string, v: string) => v.trim() ? `<h2>${t}</h2><p class="pre">${esc(v)}</p>` : ''
  return `<!doctype html><html lang="${lang()}"><meta charset="utf-8"><title>${esc(x.name)}</title><style>
body{font:11pt/1.55 "Segoe UI",sans-serif;color:#14312b;margin:0}h1{font-size:22pt;margin:0 0 4pt;overflow-wrap:anywhere}h2{font-size:13pt;margin:18pt 0 6pt;break-after:avoid}
table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:5pt 6pt;border-bottom:1px solid #c9d6d1;vertical-align:top;overflow-wrap:anywhere}tr{break-inside:avoid}.r{text-align:right;white-space:nowrap}
.own{background:#ffe9a8;padding:1pt 5pt}.pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.s{color:#4d665f;font-size:9pt}</style>
<h1>${esc(x.name)}</h1><p>${esc(tr(STATUS[x.status]))}${x.tags.length ? tr`. Nhãn: ${esc(x.tags.join(', '))}` : ''}${tr`. Xuất ngày ${day(now)}.`}</p>
<h2>${tr('Bạn tự chấm')}</h2><p><span class="own">${tr(OWN)}</span></p><table>${CHECKLIST.map(c => `<tr><td>${tr(c.label)}</td><td class="r">${x.ratings[c.key] ? x.ratings[c.key] + '/5' : tr('Chưa chấm')}</td></tr>`).join('')}
<tr><th>${tr`Điểm chung theo trọng số của bạn (${s.rated}/${s.total} mục)`}</th><th class="r">${s.score === null ? tr('Chưa chấm') : s.score.toLocaleString(locale(), { maximumFractionDigits: 1 }) + '/5'}</th></tr></table>
${inc ? `<p>${tr`Thu nhập tính thử với ${f(x.targetViews)} view mục tiêu mỗi tháng: $${usd(inc[0])} đến $${usd(inc[1])}`}</p>` : ''}
${block(tr('Ghi chú'), x.notes)}${block(tr('Ý tưởng video'), allIdeas(x, ideas))}${block(tr('Góp ý từ Claude'), x.aiText)}
${items.length ? `<h2>${tr('Kênh và video mẫu')}</h2><table><tr><th>${tr('Tên')}</th><th class="r">${sample ? tr('Số mẫu') : tr('Số trên YouTube')}</th><th class="r">${tr('Ngày lấy số')}</th></tr>${items.map(i => { const d = i.video ?? i.channel; return `<tr><td>${d ? esc(d.title) : tr('Không còn dữ liệu')}<br><span class="s">${esc(i.kind === 'video' ? videoUrl(i.ref) : channelUrl(i.ref))}</span></td><td class="r">${i.video ? tr`${f(i.video.views)} view` : i.channel ? tr`${f(i.channel.subs)} sub` : ''}</td><td class="r">${d ? day(d.fetchedAt) : ''}</td></tr>` }).join('')}</table><p class="s">${tr(sample ? SAMPLE : EXPIRE)}</p>` : ''}</html>`
}
