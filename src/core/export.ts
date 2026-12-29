import ExcelJS from 'exceljs'
import type { ChannelRow } from './filters.ts'
import { countryName } from './places.ts'
import { CHECKLIST, ownIncome, ownScore, PRESETS, STATUS } from './review.ts'
import type { Niche, NicheItem, Row } from './types.ts'

const OWN = 'Đánh giá của bạn, không phải từ YouTube'
const EXPIRE = 'Số liệu lấy từ YouTube. Xóa hoặc xuất lại file này trong vòng 30 ngày kể từ ngày lấy số.'
const SAMPLE = 'Dữ liệu mẫu: kênh, video và số liệu đều là giả, không phải từ YouTube.'
const day = (v: string | number) => v ? new Date(v).toLocaleDateString('vi-VN') : ''
const videoUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`
const channelUrl = (id: string) => `https://www.youtube.com/channel/${id}`
const n = (v: number | null | undefined) => v ?? 'Ẩn'

function sheet(wb: ExcelJS.Workbook, name: string, note: string, cols: [string, number][]) {
  const s = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 2 }] })
  s.addRow([note]); s.getRow(1).font = { italic: true }
  s.addRow(cols.map(c => c[0])); s.getRow(2).font = { bold: true }
  cols.forEach(([, w], i) => { s.getColumn(i + 1).width = w })
  s.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: cols.length } }
  return s
}
export async function rowsToExcel(rows: Row[], sample = false): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook()
  const s = sheet(wb, 'Kết quả', sample ? SAMPLE : EXPIRE, [['Nước', 14], ['Video', 60], ['Link video', 44], ['Kênh', 28], ['Link kênh', 56], ['View', 14], ['Like', 12], ['Bình luận', 12], ['Sub', 14], ['Số video của kênh', 18], ['Ngày đăng', 13], ['Ngày tạo kênh', 15], ['Độ dài (phút)', 14], ['Ngày lấy số', 13]])
  for (const { country, countries, video: v, channel: c } of rows) s.addRow([(countries ?? [country]).map(countryName).join(', '), v.title, videoUrl(v.id), v.channelTitle, channelUrl(v.channelId), n(v.views), n(v.likes), n(v.comments), n(c?.subs), n(c?.videoCount), day(v.publishedAt), day(c?.createdAt ?? ''), Math.round(v.durationSec / 6) / 10, day(v.fetchedAt)])
  return new Uint8Array(await wb.xlsx.writeBuffer())
}
export async function channelsToExcel(list: ChannelRow[], sample = false): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook()
  const s = sheet(wb, 'Kênh', sample ? SAMPLE : EXPIRE, [['Kênh', 36], ['Link kênh', 56], ['Tìm thấy ở', 24], ['Sub', 14], ['Tổng view', 16], ['Số video', 12], ['Ngày tạo kênh', 15], ['Ngày lấy số', 13]])
  for (const { channel: c, countries } of list) s.addRow([c.title, channelUrl(c.id), countries.map(countryName).join(', '), n(c.subs), n(c.totalViews), n(c.videoCount), day(c.createdAt), day(c.fetchedAt)])
  return new Uint8Array(await wb.xlsx.writeBuffer())
}
export async function nichesToExcel(list: { niche: Niche; items: NicheItem[]; ideas?: string[] }[], sample = false): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook()
  const a = sheet(wb, 'Ngách của bạn', OWN, [['Ngách', 32], ['Trạng thái', 12], ['Nhãn', 24], ...CHECKLIST.map(c => [c.label, 14] as [string, number]), ['Điểm tự chấm', 14], ['Mẫu trọng số', 18], ['View mục tiêu', 14], ['Thu nhập tính thử thấp ($)', 24], ['Thu nhập tính thử cao ($)', 24], ['Ghi chú', 60], ['Ý tưởng', 60]])
  for (const { niche: x, ideas } of list) {
    const s = ownScore(x.ratings, x.weights).score, inc = ownIncome(x.targetViews, x.rpmLow, x.rpmHigh)
    a.addRow([x.name, STATUS[x.status], x.tags.join(', '), ...CHECKLIST.map(c => x.ratings[c.key] ?? ''), s === null ? '' : Math.round(s * 10) / 10, PRESETS[x.preset]?.label ?? 'Tự chỉnh', x.targetViews ?? '', inc?.[0] ?? '', inc?.[1] ?? '', x.notes, allIdeas(x, ideas)])
  }
  const b = sheet(wb, 'Kênh và video mẫu', sample ? SAMPLE : EXPIRE, [['Ngách', 32], ['Loại', 10], ['Tên', 60], ['Link', 56], ['View video', 14], ['Sub kênh', 14], ['Ngày lấy số', 13]])
  for (const { niche: x, items } of list) for (const i of items) {
    const d = i.video ?? i.channel
    b.addRow([x.name, i.kind === 'video' ? 'Video' : 'Kênh', d?.title ?? 'Không còn dữ liệu', i.kind === 'video' ? videoUrl(i.ref) : channelUrl(i.ref), i.video ? n(i.video.views) : '', i.channel ? n(i.channel.subs) : '', d ? day(d.fetchedAt) : ''])
  }
  return new Uint8Array(await wb.xlsx.writeBuffer())
}

const allIdeas = (x: Niche, ideas: string[] = []) => [...ideas, x.ideas.trim()].filter(Boolean).join('\n')
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const f = (v: number | null) => v === null ? 'Ẩn' : v.toLocaleString('vi-VN')
export function nicheToHtml(x: Niche, items: NicheItem[], now: number, sample = false, ideas: string[] = []): string {
  const s = ownScore(x.ratings, x.weights), inc = ownIncome(x.targetViews, x.rpmLow, x.rpmHigh)
  const block = (t: string, v: string) => v.trim() ? `<h2>${t}</h2><p class="pre">${esc(v)}</p>` : ''
  return `<!doctype html><html lang="vi"><meta charset="utf-8"><title>${esc(x.name)}</title><style>
body{font:11pt/1.55 "Segoe UI",sans-serif;color:#14312b;margin:0}h1{font-size:22pt;margin:0 0 4pt;overflow-wrap:anywhere}h2{font-size:13pt;margin:18pt 0 6pt;break-after:avoid}
table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:5pt 6pt;border-bottom:1px solid #c9d6d1;vertical-align:top;overflow-wrap:anywhere}tr{break-inside:avoid}.r{text-align:right;white-space:nowrap}
.own{background:#ffe9a8;padding:1pt 5pt}.pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.s{color:#4d665f;font-size:9pt}</style>
<h1>${esc(x.name)}</h1><p>${esc(STATUS[x.status])}${x.tags.length ? '. Nhãn: ' + esc(x.tags.join(', ')) : ''}. Xuất ngày ${day(now)}.</p>
<h2>Bạn tự chấm</h2><p><span class="own">${OWN}</span></p><table>${CHECKLIST.map(c => `<tr><td>${c.label}</td><td class="r">${x.ratings[c.key] ? x.ratings[c.key] + '/5' : 'Chưa chấm'}</td></tr>`).join('')}
<tr><th>Điểm chung theo trọng số của bạn (${s.rated}/${s.total} mục)</th><th class="r">${s.score === null ? 'Chưa chấm' : s.score.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '/5'}</th></tr></table>
${inc ? `<p>Thu nhập tính thử với ${f(x.targetViews)} view mục tiêu mỗi tháng: $${inc[0].toLocaleString('vi-VN', { maximumFractionDigits: 0 })} đến $${inc[1].toLocaleString('vi-VN', { maximumFractionDigits: 0 })}</p>` : ''}
${block('Ghi chú', x.notes)}${block('Ý tưởng video', allIdeas(x, ideas))}${block('Góp ý từ Claude', x.aiText)}
${items.length ? `<h2>Kênh và video mẫu</h2><table><tr><th>Tên</th><th class="r">${sample ? 'Số mẫu' : 'Số trên YouTube'}</th><th class="r">Ngày lấy số</th></tr>${items.map(i => { const d = i.video ?? i.channel; return `<tr><td>${d ? esc(d.title) : 'Không còn dữ liệu'}<br><span class="s">${esc(i.kind === 'video' ? videoUrl(i.ref) : channelUrl(i.ref))}</span></td><td class="r">${i.video ? f(i.video.views) + ' view' : i.channel ? f(i.channel.subs) + ' sub' : ''}</td><td class="r">${d ? day(d.fetchedAt) : ''}</td></tr>` }).join('')}</table><p class="s">${sample ? SAMPLE : EXPIRE}</p>` : ''}</html>`
}
