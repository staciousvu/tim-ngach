import { tr } from './lang.ts'
import { monthOf } from './queue.ts'
import type { Wait } from './spare.ts'
import type { Tongue } from './tongue.ts'
import { AppError } from './types.ts'
import { joinWav } from './wav.ts'

/** Giọng Chirp 3 HD của Google Cloud. Google tính theo số chữ mỗi tháng chứ không theo lượt mỗi ngày, nên đỡ được lúc Gemini hết lượt. */
const URL = 'https://texttospeech.googleapis.com/v1/text:synthesize'
/** Mã tiếng mà Google Cloud dùng cho từng tiếng của app. */
export const LOCALES: Record<Tongue, string> = { vi: 'vi-VN', en: 'en-US', de: 'de-DE', fr: 'fr-FR', es: 'es-ES', pt: 'pt-BR', it: 'it-IT', nl: 'nl-NL', sv: 'sv-SE', no: 'nb-NO', da: 'da-DK', pl: 'pl-PL', ja: 'ja-JP', ko: 'ko-KR', 'zh-Hant': 'cmn-CN', hi: 'hi-IN', id: 'id-ID', th: 'th-TH', tr: 'tr-TR', ar: 'ar-XA' }
/** Google nhận tối đa 5.000 byte một lượt. */
const MOST = 4800, WAITS = [3_000, 15_000], bytes = (s: string) => new TextEncoder().encode(s).length
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
/** Cắt đôi lời ở dấu câu gần giữa nhất, không có dấu câu thì ở khoảng trắng. Không cắt được thì trả về null. */
function halve(s: string): [string, string] | null {
  const mid = s.length / 2, near = (re: RegExp) => [...s.matchAll(re)].map(m => m.index + m[0].length).filter(i => i > s.length * .2 && i < s.length * .8).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0], at = near(/[.!?…。！？]\s*/g) ?? near(/[,;:、，]\s*/g) ?? near(/\s+/g); return at ? [s.slice(0, at).trim(), s.slice(at).trim()] : null
}
function fault(status: number, text: string, key: string): AppError {
  let e: any = null; try { const j = JSON.parse(text); e = (Array.isArray(j) ? j[0] : j)?.error } catch { /* không đọc được thì báo theo mã lỗi */ }
  const why = (e?.details ?? []).map((d: any) => d?.reason).filter(Boolean).join(' '), message = String(e?.message ?? '').replaceAll(key, '***').replace(/\s+/g, ' ').slice(0, 200)
  if (/API_KEY_SERVICE_BLOCKED/.test(why)) return new AppError('key', tr('Key Google Cloud này đang bị giới hạn. Mở key trong Google Cloud, mục API restrictions, thêm Cloud Text-to-Speech API.'), 'sai')
  if (/BILLING/.test(why) || /billing/i.test(message)) return new AppError('key', tr('Dự án Google Cloud của key này chưa bật thanh toán. Google đòi bật, kể cả khi bạn chỉ dùng phần miễn phí.'), 'tien')
  if (/SERVICE_DISABLED/.test(why)) return new AppError('key', tr('Dự án của key này chưa bật Cloud Text-to-Speech API. Bật xong đợi vài phút rồi thử lại.'), 'sai')
  if (status === 401 || /API_KEY/.test(why)) return new AppError('key', tr('Google không nhận key Google Cloud này. Kiểm tra lại trong Cài đặt.'), 'sai')
  if (status === 403) return new AppError('key', message ? tr`Google Cloud chưa cho key này đọc. Google báo: ${message}` : tr('Google Cloud chưa cho key này đọc.'), 'sai')
  if (status === 429) return new AppError('slow', tr('Google Cloud đang bận. Đợi một lát rồi thử lại.'), 'phut')
  return new AppError('other', status === 400 && message ? tr`Google Cloud không đọc được đoạn này. Google báo: ${message}` : tr`Google Cloud trả về lỗi ${status}. Thử lại sau.`)
}
/** Nhờ Google Cloud đọc một đoạn, nhận về một tệp WAV. voice: tên giọng, giống tên giọng của Gemini. to: tiếng của lời. */
export async function speakCloud(key: string, text: string, voice: string, to: Tongue, http: typeof fetch, wait: Wait = sleep): Promise<Uint8Array<ArrayBuffer>> {
  const split = async () => { const two = halve(text); return two && joinWav([await speakCloud(key, two[0], voice, to, http, wait), await speakCloud(key, two[1], voice, to, http, wait)]) }
  if (bytes(text) > MOST) { const b = await split(); if (b) return b }
  const languageCode = LOCALES[to] ?? LOCALES.en, body = JSON.stringify({ input: { text }, voice: { languageCode, name: `${languageCode}-Chirp3-HD-${voice}` }, audioConfig: { audioEncoding: 'LINEAR16', sampleRateHertz: 24000 } })
  for (let tries = 0; ; tries++) {
    let r: Response, raw: string; try { r = await http(URL, { method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body, signal: AbortSignal.timeout(60_000) }); raw = await r.text() } catch { throw new AppError('network', tr('Mất kết nối tới Google Cloud. Kiểm tra mạng rồi thử lại.')) }
    if (r.ok) { let data: unknown; try { data = JSON.parse(raw).audioContent } catch { /* báo ngay bên dưới */ } if (typeof data === 'string' && data) return Uint8Array.from(Buffer.from(data, 'base64')); throw new AppError('other', tr('Google Cloud trả lời không đọc được. Thử lại.')) }
    if (r.status === 400 && /too long/i.test(raw) && text.length > 40) { const b = await split(); if (b) return b }
    const e = fault(r.status, raw, key); if ((r.status === 429 || r.status === 503) && tries < WAITS.length) { await wait(WAITS[tries]!, e); continue } throw e
  }
}
/** Thử key bằng cách đọc một chữ. Chỉ hỏi danh sách giọng thì không biết được dự án đã bật thanh toán chưa. */
export const checkCloud = async (key: string, http: typeof fetch): Promise<void> => { await speakCloud(key, 'OK', 'Kore', 'en', http) }

/** Google cho miễn phí một triệu chữ mỗi tháng với giọng Chirp 3 HD, quá mức thì tự tính tiền. App dừng sớm hơn một chút cho chắc. */
export const FREE = 950_000
const count = (s: string) => [...s].length
/** Đếm số chữ đã gửi cho Google Cloud trong tháng. Chỉ đếm phần app này gửi; key dùng cả ở chỗ khác thì app không biết. */
export class Meter {
  private box: { get(): string | null; set(v: string): void }; private clock: () => number
  constructor(box: { get(): string | null; set(v: string): void }, clock: () => number = Date.now) { this.box = box; this.clock = clock }
  used(): number { try { const x = JSON.parse(this.box.get() ?? '{}'); return x?.month === monthOf(this.clock()) && x.n > 0 ? x.n : 0 } catch { return 0 } }
  room(text: string) { return this.used() + count(text) <= FREE }
  add(text: string) { this.box.set(JSON.stringify({ month: monthOf(this.clock()), n: this.used() + count(text) })) }
}
