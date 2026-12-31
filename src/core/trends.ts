import { AppError } from './types.ts'
import { locale, tr } from './lang.ts'

/** Từ đang được tìm nhiều trên Google, lấy từ nguồn RSS công khai của Google Trends. Không phải số của YouTube. */
export interface Trend { text: string; traffic: string; at: number | null; news: { title: string; source: string }[] }

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const plain = (s: string) => s.replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')
  .replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (all, e: string) => {
    if (e[0] !== '#') return NAMED[e.toLowerCase()] ?? all
    const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1))
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all
  }).replace(/\s+/g, ' ').trim()
const tag = (xml: string, name: string) => plain(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(xml)?.[1] ?? '')
const size = (t: Trend) => Number(t.traffic.replace(/\D/g, ''))

export function parseTrends(xml: string): Trend[] {
  if (!/<rss[\s>]/.test(xml)) throw new AppError('other', tr('Google Trends trả về nội dung app không đọc được. Thử lại sau.'))
  const out = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item]): Trend => {
    const at = Date.parse(tag(item!, 'pubDate')), n = tag(item!, 'ht:approx_traffic')
    return { text: tag(item!, 'title'), traffic: n.replace(/\d+/, d => Number(d).toLocaleString(locale())), at: Number.isNaN(at) ? null : at,
      news: [...item!.matchAll(/<ht:news_item>([\s\S]*?)<\/ht:news_item>/g)].map(([, x]) => ({ title: tag(x!, 'ht:news_item_title'), source: tag(x!, 'ht:news_item_source') })).filter(x => x.title) }
  }).filter(t => t.text)
  return out.sort((a, b) => size(b) - size(a))
}

export async function fetchTrends(country: string, http: typeof fetch): Promise<Trend[]> {
  let res: Response, body: string
  try { res = await http(`https://trends.google.com/trending/rss?${new URLSearchParams({ geo: country })}`, { signal: AbortSignal.timeout(20_000) }); body = await res.text() }
  catch { throw new AppError('network', tr('Không kết nối được tới Google Trends. Kiểm tra mạng rồi thử lại.')) }
  if (!res.ok) throw new AppError('other', tr`Google Trends trả về lỗi ${res.status}. Thử lại sau ít phút.`)
  return parseTrends(body)
}
