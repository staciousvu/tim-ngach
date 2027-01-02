import { COUNTRIES } from './places.ts'
import { AppError } from './types.ts'
import { tr } from './lang.ts'

// Dân số, người dùng internet và thu nhập bình quân từ kho mở của Ngân hàng Thế giới (CC BY 4.0). Dùng để đoán sức mua của một nước, không phải số tiền kiếm được từ YouTube.

export interface Stat { v: number; year: number }
/** pop: dân số. net: phần trăm dân dùng internet. gdp: thu nhập bình quân đầu người mỗi năm, đô la Mỹ. */
export interface Market { pop: Stat | null; net: Stat | null; gdp: Stat | null }
const ASK = { pop: 'SP.POP.TOTL', net: 'IT.NET.USER.ZS', gdp: 'NY.GDP.PCAP.CD' } as const, KEYS = Object.keys(ASK) as (keyof Market)[]

/** bodies: câu trả lời của ba bảng, theo thứ tự pop, net, gdp. */
export function parseMarkets(bodies: unknown[]): Record<string, Market> {
  const out: Record<string, Market> = {}
  KEYS.forEach((k, i) => { const body = bodies[i]; for (const r of Array.isArray(body) && Array.isArray(body[1]) ? body[1] as any[] : []) { const c = String(r?.country?.id ?? ''), year = Number(r?.date); if (typeof r?.value !== 'number' || !Number.isFinite(year) || !COUNTRIES.some(x => x.code === c)) continue; (out[c] ??= { pop: null, net: null, gdp: null })[k] = { v: r.value, year } } })
  return out
}
export async function fetchMarkets(http: typeof fetch): Promise<Record<string, Market>> {
  const codes = COUNTRIES.map(c => c.code).join(';')
  return parseMarkets(await Promise.all(KEYS.map(async k => {
    let res: Response; try { res = await http(`https://api.worldbank.org/v2/country/${codes}/indicator/${ASK[k]}?format=json&mrnev=1&per_page=100`, { signal: AbortSignal.timeout(20_000) }) } catch { throw new AppError('network', tr('Không kết nối được tới Ngân hàng Thế giới. Kiểm tra mạng rồi thử lại.')) }
    const body = await res.json().catch(() => null); if (!res.ok || !Array.isArray(body)) throw new AppError('other', tr('Ngân hàng Thế giới đang trục trặc. Thử lại sau ít phút.')); return body
  })))
}
