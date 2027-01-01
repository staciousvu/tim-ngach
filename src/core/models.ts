import type { Ai } from './prefs.ts'
import { AppError } from './types.ts'
import { tr } from './lang.ts'

/** Một model chọn được trong Cài đặt. sent, back: đô la cho mỗi triệu token gửi đi và trả về. free: có mức miễn phí. */
export interface Model { id: string; name: string; note: string; sent: number; back: number; free?: boolean }
/** Xếp từ rẻ tới đắt. Tên và giá lấy từ trang của từng hãng, tháng 12/2026. Thêm model thì xem nó có nhận mức suy nghĩ "low" và trả lời theo khuôn JSON không, vì app gửi kèm hai thứ đó. */
export const MODELS: Record<Ai, Model[]> = {
  gemini: [
    { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite', note: 'Nhanh và rẻ nhất, viết đơn giản hơn.', sent: 0.3, back: 2.5, free: true },
    { id: 'gemini-helium', name: 'Gemini Helium', note: 'Cân bằng giữa nhanh và viết hay.', sent: 1.5, back: 7.5, free: true },
    { id: 'gemini-4-carbon', name: 'Gemini Carbon', note: 'Suy nghĩ kỹ nhất, chậm hơn.', sent: 4, back: 20 },
  ],
  chatgpt: [
    { id: 'gpt-6-luna', name: 'GPT-6 Luna', note: 'Nhanh và rẻ nhất, viết đơn giản hơn.', sent: 0.1, back: 0.5 },
    { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra', note: 'Nhanh, văn rõ ràng và tự nhiên.', sent: 1, back: 5 },
    { id: 'gpt-6.2-sol', name: 'GPT-6.2 Sol', note: 'Cân bằng giữa nhanh và viết hay.', sent: 2, back: 10 },
    { id: 'gpt-6.3-astra', name: 'GPT-6.3 Astra', note: 'Suy nghĩ kỹ nhất, chậm hơn.', sent: 8, back: 40 },
  ],
  claude: [
    { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', note: 'Nhanh và rẻ nhất, viết đơn giản hơn.', sent: 0.1, back: 0.5 },
    { id: 'claude-sonnet-5-6', name: 'Claude Sonnet 5.6', note: 'Nhanh, rẻ bằng nửa Opus.', sent: 2, back: 10 },
    { id: 'claude-opus-5-6', name: 'Claude Opus 5.6', note: 'Cân bằng giữa nhanh và viết hay.', sent: 4, back: 20 },
    { id: 'claude-fable-5-2', name: 'Claude Fable 5.2', note: 'Suy nghĩ kỹ nhất, chậm hơn.', sent: 8, back: 40 },
  ],
}
/** Model app dùng khi bạn chưa chọn. */
export const DEFAULT_MODEL: Record<Ai, string> = { gemini: 'gemini-helium', chatgpt: 'gpt-6.2-sol', claude: 'claude-opus-5-6' }
/** Model theo mã đã lưu. Hãng bỏ model đó rồi thì về model nên dùng. */
export const modelOf = (ai: Ai, id?: string): Model => MODELS[ai].find(m => m.id === id) ?? MODELS[ai].find(m => m.id === DEFAULT_MODEL[ai])!
export const cleanModels = (x: any): Record<Ai, string> => ({ gemini: modelOf('gemini', x?.gemini).id, chatgpt: modelOf('chatgpt', x?.chatgpt).id, claude: modelOf('claude', x?.claude).id })
/** Số đô la cho một lần hỏi. */
export const costOf = (m: Model, sent: number, back: number) => (sent * m.sent + back * m.back) / 1e6
export const noModel = (m: Pick<Model, 'name'>) => new AppError('key', tr`Key này chưa dùng được ${m.name}. Chọn model khác trong Cài đặt.`, 'model')
/** Model không đọc được tệp đính kèm. Lỗi nằm ở tệp, không phải ở key. */
export const noFile = (m: Model) => new AppError('input', tr`${m.name} không đọc được tệp đính kèm. Bỏ tệp đó, hoặc đổi sang model khác.`, 'tep')
export const needPay = (m: Model) => new AppError('quota', tr`${m.name} không có mức miễn phí. Bật thanh toán cho key trong Google AI Studio, hoặc chọn model khác trong Cài đặt.`, 'tien')
