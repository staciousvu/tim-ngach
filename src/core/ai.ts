import Anthropic from '@anthropic-ai/sdk'
import { CHECKLIST, STATUS } from './review.ts'
import { AppError, type Niche } from './types.ts'

export const AI_MODEL = 'claude-opus-5-6'
const SYSTEM = `Bạn giúp một người làm YouTube video dài, không lộ mặt, có dùng AI, đánh giá ngách họ đang cân nhắc. Bạn chỉ có ghi chú của họ, không có số liệu YouTube: đừng đưa ra số view, thu nhập hay thống kê như thể bạn biết. Nói rõ điều nào cần họ tự kiểm tra.
Trả lời bằng tiếng Việt, văn bản thường, không dùng ký hiệu markdown, đúng ba phần, mỗi phần có tiêu đề trên một dòng:
Câu hỏi nên tự trả lời (tối đa 5)
Rủi ro cần kiểm tra (tối đa 5, chú ý nội dung hàng loạt, dùng lại, bản quyền)
Ý tưởng video (6 ý tưởng, mỗi ý một dòng tiêu đề và một dòng nói góc nhìn riêng)`

/** Chỉ gồm chữ và điểm người dùng tự nhập. Không đưa từ khóa, kênh, video hay số liệu YouTube vào đây. */
export function aiPrompt(n: Niche): string {
  const ratings = CHECKLIST.filter(c => n.ratings[c.key]).map(c => `- ${c.label}: ${n.ratings[c.key]}/5 (1 = ${c.low}, 5 = ${c.high})`)
  return [`Tên ngách: ${n.name}`, `Trạng thái: ${STATUS[n.status]}`, n.tags.length ? `Nhãn: ${n.tags.join(', ')}` : '',
    `Ghi chú:\n${n.notes.trim() || '(chưa có)'}`, `Ý tưởng video:\n${n.ideas.trim() || '(chưa có)'}`,
    `Điểm tôi tự chấm:\n${ratings.join('\n') || '(chưa chấm)'}`].filter(Boolean).join('\n\n')
}
export async function askAi(key: string, prompt: string, http?: typeof fetch): Promise<string> {
  const client = new Anthropic({ apiKey: key, authToken: null, baseURL: 'https://api.anthropic.com', ...(http && { fetch: http }) })
  try {
    const r = await client.beta.messages.create({
      model: AI_MODEL, max_tokens: 16000, output_config: { effort: 'medium' }, system: SYSTEM,
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', messages: [{ role: 'user', content: prompt }],
    })
    if (r.stop_reason === 'refusal') throw new AppError('other', 'Claude từ chối trả lời nội dung này. Hãy sửa ghi chú rồi thử lại.')
    const text = r.content.flatMap(b => b.type === 'text' ? [b.text] : []).join('').trim()
    if (!text) throw new AppError('other', 'Claude không trả về nội dung. Thử lại.')
    return r.stop_reason === 'max_tokens' ? text + '\n\n(Câu trả lời bị cắt vì quá dài.)' : text
  } catch (e) {
    if (e instanceof AppError) throw e
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new AppError('key', 'Claude không nhận API key này. Kiểm tra lại trong Cài đặt.')
    if (e instanceof Anthropic.RateLimitError) throw new AppError('quota', 'Tài khoản Claude đang bị giới hạn lượt. Đợi một lát rồi thử lại.')
    if (e instanceof Anthropic.APIConnectionError) throw new AppError('network', 'Không kết nối được tới Claude. Kiểm tra mạng rồi thử lại.')
    if (e instanceof Anthropic.APIError) throw new AppError('other', /credit balance/i.test(e.message) ? 'Tài khoản Claude đã hết tiền. Nạp thêm trong Claude Console.' : `Claude trả về lỗi ${e.status ?? ''}. Thử lại sau.`)
    throw new AppError('other', 'Không gọi được Claude. Thử lại.')
  }
}
