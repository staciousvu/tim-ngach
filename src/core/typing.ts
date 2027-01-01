/** Mục được nhắc bằng @ trong câu hỏi: một ngách hoặc một ý tưởng của người dùng. */
export interface Ref { kind: 'ngach' | 'ytuong'; id: number; title: string }
/** Dọn danh sách mục được nhắc, lấy từ giao diện hoặc từ bản sao lưu. */
export const refsOf = (v: unknown): Ref[] => (Array.isArray(v) ? v : []).filter(r => (r?.kind === 'ngach' || r?.kind === 'ytuong') && Number.isInteger(r.id) && typeof r.title === 'string' && r.title).slice(0, 20).map((r): Ref => ({ kind: r.kind, id: r.id, title: r.title.slice(0, 200) }))
/** Người dùng đang gõ dở một lệnh. sign: "/" là câu dặn mẫu, "@" là nhắc tới ngách hay ý tưởng. from: chỗ dấu đó đứng, q: chữ đã gõ sau nó. */
export interface Typing { sign: '/' | '@'; from: number; q: string }
/** Đang gõ dở lệnh nào ngay trước con trỏ. Dấu / chỉ tính khi đứng đầu câu, để không phá đường link và ngày tháng. Dấu @ phải đứng đầu câu hoặc sau dấu cách, để không phá địa chỉ email. refs: mục đã chọn, gõ tiếp sau tên của nó thì không tính là đang nhắc nữa. */
export function typing(text: string, caret: number, refs: Ref[] = []): Typing | null {
  const s = text.slice(0, caret), slash = /^\/([^\n/]{0,40})$/.exec(s); if (slash) return { sign: '/', from: 0, q: slash[1]! }
  const at = /(?:^|[\s(])@([^\n@]{0,60})$/.exec(s); return at && !refs.some(r => at[1]!.startsWith(r.title)) ? { sign: '@', from: caret - at[1]!.length - 1, q: at[1]! } : null
}
/** Thay phần đang gõ dở bằng chữ đã chọn. Trả về câu mới và chỗ đặt con trỏ. */
export function fill(text: string, t: Typing, put: string): { text: string; caret: number } {
  const end = t.from + 1 + t.q.length, after = text.slice(end), gap = t.sign === '@' && !/^\s/.test(after) ? ' ' : ''; return { text: text.slice(0, t.from) + put + gap + after, caret: t.from + put.length + (t.sign === '@' ? 1 : 0) }
}
/** Câu hỏi còn nhắc tới những mục nào. Xóa chữ @Tên khỏi câu thì mục đó thôi không gửi đi. */
export const named = (text: string, refs: Ref[]): Ref[] => refs.filter((r, i) => text.includes(`@${r.title}`) && refs.findIndex(x => x.kind === r.kind && x.id === r.id) === i)
/** Chia câu hỏi để vẽ: chữ thường, và những chỗ nhắc @Tên. Tên dài xét trước để tên ngắn nằm trong nó không cắt ngang. */
export function mentions(text: string, refs: Ref[] = []): (string | Ref)[] {
  const list = [...refs].sort((a, b) => b.title.length - a.title.length); let out: (string | Ref)[] = [text]
  for (const r of list) out = out.flatMap(x => typeof x !== 'string' ? [x] : x.split(`@${r.title}`).flatMap((s, i): (string | Ref)[] => i ? [r, s] : [s])); return out.filter(x => x !== '')
}
