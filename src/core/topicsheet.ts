import ExcelJS from 'exceljs'
import type { Reads } from './advice.ts'
import { cap, compareYears, forecast, quick, scale, scores, seasons, shade, smooth, spikes, verdict } from './lasting.ts'
import { type Month, langName, monthNames, monthText, read } from './wiki.ts'
import { dayText, lang, locale, tr } from './lang.ts'

// Báo cáo của trang Độ bền chủ đề: ảnh và PDF vẽ từ cùng một trang HTML, Excel có đủ số từng tháng.

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), vn = (v: number) => Math.round(v).toLocaleString(locale()), signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.round(Math.abs(v) * 100)}%`
const source = () => tr('Số lượt đọc từ Wikipedia, không phải từ YouTube.')
const all = (d: Reads) => { const s = scores(d.months, d.total), r = read(d.months, d.total); return { s, r, v: verdict(r, s), q: quick(d.months), e: seasons(d.months, d.total), f: forecast(d.months), up: spikes(d.months) } }

/** Biểu đồ tĩnh: lượt đọc từng tháng, đường xu hướng, và 12 tháng ước đoán bằng nét đứt. */
export function chart(list: Month[], W = 1000, H = 300): string {
  const f = forecast(list)?.list ?? [], L = 64, B = 26, T = 10, n = list.length + f.length, ticks = scale(Math.max(1, ...list.map(m => m[1]), ...f.map(x => x.high)), 4), top = ticks.at(-1)! || 1, x = (i: number) => L + i * (W - L - 8) / Math.max(1, n - 1), y = (v: number) => T + (H - T - B) * (1 - v / top)
  const path = (v: number[], at = 0) => v.map((p, i) => `${i ? 'L' : 'M'}${x(i + at).toFixed(1)} ${y(p).toFixed(1)}`).join(''), last = list.length - 1, short = (v: number) => v.toLocaleString(locale(), { notation: 'compact', maximumFractionDigits: 1 })
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI,sans-serif" font-size="12" fill="#5d5d5d">${ticks.map(t => `<line x1="${L}" x2="${W - 8}" y1="${y(t)}" y2="${y(t)}" stroke="#e4e6e9"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${short(t)}</text>`).join('')}${[...list.map(m => m[0]), ...f.map(x => x.month)].map((m, i) => m.endsWith('-01') ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${m.slice(0, 4)}</text>` : '').join('')}
${f.length ? `<path d="${path([list[last]![1], ...f.map(g => g.high)], last)}${[...f].reverse().map((g, i) => `L${x(last + f.length - i).toFixed(1)} ${y(g.low).toFixed(1)}`).join('')}Z" fill="#257de0" fill-opacity=".14"/><path d="${path([list[last]![1], ...f.map(g => g.mid)], last)}" fill="none" stroke="#257de0" stroke-width="2" stroke-dasharray="5 4"/>` : ''}<path d="${path(list.map(m => m[1]))}" fill="none" stroke="#257de0" stroke-width="2"/><path d="${path(smooth(list.map(m => m[1])))}" fill="none" stroke="#1b1b1b" stroke-width="2" stroke-opacity=".55"/></svg>`
}
export function topicToHtml(d: Reads, now: number): string {
  const { s, r, v, q, e, f, up } = all(d), tile = (t: string, x: string) => `<div><span>${t}</span><b>${x}</b></div>`, bar = (t: string, n: number) => `<div class="bar"><span>${t}</span><i><u style="width:${n}%"></u></i><b>${n}/100</b></div>`, high = Math.max(1, ...(e?.list ?? []).map(x => x.index))
  return `<!doctype html><html lang="${lang()}"><meta charset="utf-8"><title>${esc(d.topic.title)}</title><style>
body{font:14px/1.5 "Segoe UI",sans-serif;color:#1b1b1b;margin:0;background:#fff}main{padding:28px 32px;box-sizing:border-box}h1{font-size:26px;margin:0;overflow-wrap:anywhere}h2{font-size:17px;margin:22px 0 8px;break-after:avoid}p{margin:4px 0}.s{color:#5d5d5d;font-size:12px}
.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:16px 0}.tiles div{border:1px solid #e4e6e9;border-radius:8px;padding:10px 12px}.tiles span{display:block;color:#5d5d5d;font-size:12px;font-weight:400}.tiles b{font-size:17px}
.say{background:#e6f1fb;border-radius:8px;padding:12px 16px}.say b{font-size:17px}.bar{display:grid;grid-template-columns:140px 1fr 64px;gap:12px;align-items:center;margin:6px 0}.bar i{height:8px;border-radius:4px;background:#e4e6e9;overflow:hidden}.bar u{display:block;height:100%;background:#257de0}.bar b{text-align:right}
.year{display:grid;grid-template-columns:repeat(12,1fr);gap:4px}.year div{text-align:center;font-size:12px;border-radius:6px;padding:8px 2px}table{border-collapse:collapse;width:100%;font-size:12px}td,th{padding:5px 4px;border-bottom:1px solid #e4e6e9;text-align:right;font-variant-numeric:tabular-nums}td:first-child,th:first-child{text-align:left}tr,.tiles,.say{break-inside:avoid}</style>
<main><h1>${esc(d.topic.title)}</h1><p class="s">${esc([d.topic.about, langName(d.topic.lang), dayText(now)].filter(Boolean).join('. '))}</p>
<div class="tiles">${tile(tr`Lượt đọc ${monthText(q.month[0])}`, vn(q.month[1]))}${tile(tr('So với 12 tháng trước'), q.change === null ? tr('Chưa đủ số') : signed(q.change))}${tile(tr('Tháng mạnh nhất'), q.best ? tr`Tháng ${monthNames([q.best])}` : tr('Không rõ mùa'))}${tile(tr('Đỉnh cao nhất'), `${vn(q.top[1])}<br><span>${cap(monthText(q.top[0]))}</span>`)}</div>
<div class="say"><b>${v.title}</b> (${r.label})<p>${v.why}</p><p>${r.why}</p></div>
<h2>${tr('Thẻ điểm')}</h2>${bar(tr('Điểm chung'), s.all)}${bar(tr('Nhu cầu'), s.demand)}${bar(tr('Ổn định'), s.steady)}${bar(tr('Xu hướng'), s.trend)}
<h2>${tr('Lượt đọc mỗi tháng')}</h2>${chart(d.months)}<p class="s">${tr('Đường xanh: lượt đọc. Đường xám: xu hướng.')}${f ? ` ${tr`Nét đứt: ước đoán 12 tháng tới theo mùa và xu hướng cũ, thường lệch khoảng ${Math.round(f.miss * 100)}%.`}` : ''}</p>
${e ? `<h2>${tr('Mùa trong năm')}</h2><div class="year">${e.list.map(x => `<div style="background:rgba(37,125,224,${(shade(x.index, high) * 0.006).toFixed(2)})${e.peak.includes(x.month) ? ';outline:2px solid #0067c0' : ''}">${monthNames([x.month]).slice(0, 3)}<br><b>${Math.round(x.index * 100)}%</b></div>`).join('')}</div><p>${e.peak.length ? tr`Đông nhất vào tháng ${monthNames(e.peak)}. Nên đăng từ ${dayText(e.from!)} đến ${dayText(e.until!)}.` : tr('Không có mùa rõ, đăng lúc nào cũng được.')}</p>` : ''}
${up.length ? `<h2>${tr('Chỗ tăng vọt')}</h2><p>${up.map(x => tr`${cap(monthText(x.month))}: gấp ${x.times.toLocaleString(locale(), { maximumFractionDigits: 1 })} lần mức thường`).join('; ')}</p>` : ''}
<h2>${tr('Số từng tháng')}</h2><table><tr><th>${tr('Năm')}</th>${Array.from({ length: 12 }, (_, i) => `<th>${monthNames([i + 1]).slice(0, 3)}</th>`).join('')}</tr>${compareYears(d.months).map(y => `<tr><td>${y.year}</td>${y.list.map(x => `<td>${x === null ? '' : vn(x)}</td>`).join('')}</tr>`).join('')}</table>
<p class="s">${source()} ${esc(d.url)}</p></main></html>`
}
export async function topicToExcel(d: Reads): Promise<Uint8Array> {
  const { s, r, v, q, e, f } = all(d), wb = new ExcelJS.Workbook(), a = wb.addWorksheet(tr('Kết luận')), line = smooth(d.months.map(m => m[1])); a.getColumn(1).width = 34; a.getColumn(2).width = 90
  a.addRow([source()]).font = { italic: true }
  a.addRows([[tr('Chủ đề'), d.topic.title], [tr('Ngôn ngữ'), langName(d.topic.lang)], ['Link', d.url], [tr('Kết luận'), v.title], [tr('Vì sao'), v.why], [tr('Nhận xét'), `${r.label}. ${r.why}`], [tr('Điểm chung'), s.all], [tr('Nhu cầu'), s.demand], [tr('Ổn định'), s.steady], [tr('Xu hướng'), s.trend], [tr('Trung bình mỗi tháng'), q.recent], [tr('Tháng mạnh nhất'), q.best ? monthNames([q.best]) : tr('Không rõ mùa')]])
  a.getColumn(2).alignment = { wrapText: true, vertical: 'top', horizontal: 'left' }
  const sheet = (name: string, note: string, cols: [string, number][]) => { const w = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 2 }] }); w.addRow([note]).font = { italic: true }; w.addRow(cols.map(c => c[0])).font = { bold: true }; cols.forEach(([, n], i) => { w.getColumn(i + 1).width = n }); return w }
  const b = sheet(tr('Số từng tháng'), tr('Dòng có chữ Ước đoán là app tính theo mùa và xu hướng cũ, không phải số thật.'), [[tr('Tháng'), 12], [tr('Lượt đọc'), 14], [tr('Xu hướng'), 14], [tr('Loại'), 14], [tr('Thấp nhất'), 14], [tr('Cao nhất'), 14]])
  d.months.forEach(([m, n], i) => b.addRow([m, n, Math.round(line[i]!), tr('Số thật')])); for (const g of f?.list ?? []) b.addRow([g.month, g.mid, '', tr('Ước đoán'), g.low, g.high])
  const c = sheet(tr('Mùa trong năm'), tr('100 là mức thường của cả năm.'), [[tr('Tháng'), 14], [tr('Mức'), 10]]); for (const x of e?.list ?? []) c.addRow([monthNames([x.month]), Math.round(x.index * 100)])
  return new Uint8Array(await wb.xlsx.writeBuffer())
}
/** Đoạn ghi vào ghi chú của ngách. */
export function noteOf(d: Reads): string {
  const { s, r, v, e } = all(d)
  return [tr`Độ bền chủ đề "${d.topic.title}" (Wikipedia ${langName(d.topic.lang)}, số tới ${monthText(d.months.at(-1)![0])})`, `${v.title}. ${r.label}. ${r.why}`, tr`Điểm ${s.all}/100: nhu cầu ${s.demand}, ổn định ${s.steady}, xu hướng ${s.trend}.`, e?.peak.length ? tr`Đông nhất vào tháng ${monthNames(e.peak)}. Nên đăng từ ${dayText(e.from!)} đến ${dayText(e.until!)}.` : '', d.url].filter(Boolean).join('\n')
}
