import type { Asker } from './ai.ts'
import type { Wait } from './spare.ts'
import { forChatgpt } from './attach.ts'
import { BRUSH, type Brush, type Drawn, type Order, type Shape } from './draw.ts'
import { costOf, DEFAULT_MODEL, type Model, modelOf, noFile } from './models.ts'
import { AppError, type Rest } from './types.ts'
import { tr } from './lang.ts'

export const GPT_MODEL = DEFAULT_MODEL.chatgpt
const BASE = 'https://api.openai.com/v1', WAITS = [5_000, 30_000], QUIET = 300_000
/** again: đợi một lát rồi thử lại thì có thể được. shape: OpenAI không nhận thứ app gửi lên. */
class Fault extends AppError { again: boolean; shape: boolean; constructor(code: AppError['code'], message: string, rest?: Rest, again = false, shape = false) { super(code, message, rest); this.again = again; this.shape = shape } }

/** Đổi lỗi của OpenAI thành lời dễ hiểu. Không đưa lời gốc của họ ra vì trong đó có thể có một phần key. */
function fault(status: number, code: string, type: string, job: string, m: Pick<Model, 'name'>): Fault {
  if (status === 401 || code === 'invalid_api_key') return new Fault('key', tr('OpenAI không nhận key ChatGPT này. Kiểm tra lại trong Cài đặt.'), 'sai')
  if (code === 'unsupported_country_region_territory') return new Fault('key', tr('OpenAI chưa phục vụ ở nơi bạn đang kết nối. Nếu đang bật VPN thì tắt đi rồi thử lại.'))
  if (status === 403) return new Fault('key', tr('Key ChatGPT này chưa được phép dùng phần app cần. Tạo key mới, để đủ quyền, rồi thử lại.'), 'sai')
  if (status === 404 || code === 'model_not_found') return new Fault('key', tr`Tài khoản OpenAI này chưa dùng được ${m.name}. Nạp tiền vào phần API, hoặc chọn model khác trong Cài đặt.`, 'model')
  if (/spend_limit|usage_limit/.test(code)) return new Fault('quota', tr('Tài khoản OpenAI đã chạm mức chi tối đa. Nâng mức này trong trang Limits của OpenAI.'), 'tien')
  if (code === 'credit_balance_exhausted' || [code, type].includes('insufficient_quota')) return new Fault('quota', tr('Tài khoản OpenAI chưa có tiền hoặc đã hết tiền. Nạp thêm trong trang Billing. Gói ChatGPT Plus không gồm tiền dùng API.'), 'tien')
  if ([408, 409, 429].includes(status) || status >= 500 || /rate_limit|slow_down|server_|overloaded|timeout/.test(code)) return new Fault('slow', tr('ChatGPT đang bận. Đợi một lát rồi thử lại.'), status === 429 || /rate_limit|slow_down/.test(code) ? 'phut' : undefined, true)
  return new Fault('other', status && status !== 400 ? tr`ChatGPT trả về lỗi ${status}. Thử lại sau.` : tr`ChatGPT không ${tr(job)} được phần này. Thử lại.`, undefined, false, [0, 400, 413, 415].includes(status))
}
const lost = (late = false) => new Fault('network', late ? tr('ChatGPT trả lời quá lâu. Thử lại.') : tr('Mất kết nối tới ChatGPT. Kiểm tra mạng rồi thử lại.'))
async function refuse(r: Response, job: string, m: Model): Promise<never> { let e: any = null; try { e = JSON.parse(await r.text()).error } catch { /* không phải JSON thì dựa vào số lỗi */ } throw fault(r.status, String(e?.code ?? ''), String(e?.type ?? ''), job, m) }

/** Thử key bằng lệnh xem model, không tốn tiền. */
export async function checkChatgpt(key: string, http: typeof fetch, model?: string): Promise<void> {
  const m = modelOf('chatgpt', model); let r: Response; try { r = await http(`${BASE}/models/${m.id}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(30_000) }) } catch { throw lost() }
  if (!r.ok) await refuse(r, 'kiểm tra', m)
}
/** Gửi một câu hỏi và nhận câu trả lời dần. Chỉ trả về khi ChatGPT đã viết trọn vẹn. */
async function listen(key: string, m: Model, body: object, http: typeof fetch, job: string, spent: (usd: number) => void, show?: (text: string) => void): Promise<string> {
  const quiet = new AbortController(); let clock: ReturnType<typeof setTimeout> | undefined, late = false, text = '', rest = '', no = false, end = ''
  const beat = () => { clearTimeout(clock); clock = setTimeout(() => { late = true; quiet.abort() }, QUIET) }, told = (e: any) => fault(0, String(e?.code ?? ''), String(e?.type ?? ''), job, m)
  const take = (event: string) => {
    let j: any; try { j = JSON.parse(event.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5)).join('\n')) } catch { return }
    if (j.type === 'response.output_text.delta') text += j.delta ?? ''
    else if (j.type === 'response.refusal.delta') no = true
    else if (j.type === 'error') throw told(j.error ?? j)
    else if (['response.completed', 'response.incomplete', 'response.failed'].includes(j.type)) {
      const r = j.response, u = r?.usage; end = j.type; if (u) spent(costOf(m, u.input_tokens ?? 0, u.output_tokens ?? 0))
      if (end === 'response.failed') throw told(r?.error); if (r?.incomplete_details?.reason === 'content_filter') no = true
    }
  }
  try {
    beat(); const r = await http(`${BASE}/responses`, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: quiet.signal }); if (!r.ok) await refuse(r, job, m)
    const read = r.body!.getReader(), letters = new TextDecoder()
    for (;;) { const { done, value } = await read.read(); if (done) break; beat(); rest += letters.decode(value, { stream: true }); const events = rest.split(/\r?\n\r?\n/), had = text.length; rest = events.pop()!; for (const e of events) take(e); if (text.length > had) show?.(text) }
    take(rest)
  } catch (e) { const f = e instanceof Fault ? e : lost(late); if (text) f.again = false; throw f } finally { clearTimeout(clock) } // đã hiện chữ rồi thì không viết lại từ đầu
  if (no) throw new Fault('other', tr`ChatGPT từ chối ${tr(job)} phần này. Đổi nội dung rồi thử lại.`)
  if (!end) throw lost()
  if (end !== 'response.completed' || !text.trim()) throw new Fault('other', tr`ChatGPT chưa ${tr(job)} xong phần này. Thử lại.`)
  return text
}
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
/** Hỏi ChatGPT, nhận về JSON theo khuôn. Dùng thay được cho askGemini và askClaude. job là tên việc đang nhờ, để lời báo lỗi nói đúng việc đó. */
export const askChatgpt = (key: string, http: typeof fetch, wait: Wait = sleep, job = 'dịch', model?: string): Asker => async (system, prompt, schema, spent, show, files = []) => {
  const m = modelOf('chatgpt', model), body = { model: m.id, store: false, stream: true, max_output_tokens: 32_000, reasoning: { effort: 'low' }, instructions: system, input: files.length ? [{ role: 'user', content: [...files.map(forChatgpt), { type: 'input_text', text: prompt }] }] : prompt, text: { format: { type: 'json_schema', name: 'tra_loi', strict: true, schema } } }
  for (let tries = 0; ; tries++) try { return await listen(key, m, body, http, job, spent, show) } catch (e) { if (files.length && (e as Fault).shape) throw noFile(m); if (!(e as Fault).again || tries >= WAITS.length) throw e; await wait(WAITS[tries]!, e) }
}
const SIZE: Record<Shape, string> = { ngang: '1536x864', vuong: '1024x1024', doc: '1024x1536' }
/** Lỗi riêng của phần vẽ ảnh. Key thiếu quyền vẽ thì vẫn chat được, nên chỉ cho model vẽ nghỉ chứ không coi là key hỏng. */
function unpainted(status: number, e: any, m: Brush): Fault {
  const code = String(e?.code ?? ''), type = String(e?.type ?? '')
  if (/moderation|content_policy|safety/.test(code)) return new Fault('other', tr('ChatGPT từ chối vẽ ảnh này vì nội dung. Viết lại lời tả rồi thử lại.'))
  if (status === 403 && code !== 'unsupported_country_region_territory') return /verif/i.test(String(e?.message ?? '')) ? new Fault('key', tr('OpenAI cần bạn xác minh tài khoản trước khi tạo ảnh. Mở trang Settings của OpenAI, phần Organization, bấm Verify rồi thử lại sau ít phút.'), 'model') : new Fault('key', tr('Key ChatGPT này chưa được phép tạo ảnh. Tạo key mới, để đủ quyền, rồi thử lại.'), 'model')
  if (status === 404 || code === 'model_not_found') return new Fault('key', tr`Tài khoản OpenAI này chưa dùng được ${m.name}. Nạp tiền vào phần API rồi thử lại.`, 'model')
  return fault(status, code, type, 'vẽ', m)
}
/** Vẽ một ảnh mới, hoặc vẽ tiếp từ các ảnh gửi kèm. Chỉ tự gửi lại khi OpenAI báo bận; rớt mạng giữa chừng thì thôi, vì có thể tấm đó đã bị tính tiền. */
export async function drawChatgpt(key: string, { ask, shape, from }: Order, http: typeof fetch, wait: Wait = sleep): Promise<Drawn> {
  const m = BRUSH.chatgpt!, body = { model: m.id, prompt: ask, n: 1, size: SIZE[shape], quality: 'medium', output_format: 'jpeg', output_compression: 95, ...(from.length && { images: from.map(f => ({ image_url: `data:${f.mime};base64,${f.data}` })) }) }
  for (let tries = 0; ; tries++) try {
    let r: Response, raw: string, j: any = null; try { r = await http(`${BASE}/images/${from.length ? 'edits' : 'generations'}`, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(QUIET) }); raw = await r.text() } catch (e) { throw lost((e as Error)?.name === 'TimeoutError') }
    try { j = JSON.parse(raw) } catch { /* không phải JSON thì dựa vào số lỗi */ } if (!r.ok) throw unpainted(r.status, j?.error, m)
    const data = j?.data?.[0]?.b64_json, u = j?.usage; if (typeof data !== 'string' || !data) throw unpainted(0, null, m)
    return { bytes: Uint8Array.from(Buffer.from(data, 'base64')), mime: 'image/jpeg', say: '', usd: u?.output_tokens ? ((u.input_tokens_details?.text_tokens ?? u.input_tokens ?? 0) * 5 + (u.input_tokens_details?.image_tokens ?? 0) * 8 + u.output_tokens * 30) / 1e6 : m.usd }
  } catch (e) { if (!(e as Fault).again || tries >= WAITS.length) throw e; await wait(WAITS[tries]!, e) }
}
