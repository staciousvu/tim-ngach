import { lang } from './lang.ts'

/** Các tiếng app dịch sang được: tiếng của mọi nước trong danh sách. Tiếng Việt và tiếng Anh đứng đầu vì hay dùng nhất. */
export const TONGUES = ['vi', 'en', 'de', 'fr', 'es', 'pt', 'it', 'nl', 'sv', 'no', 'da', 'pl', 'ja', 'ko', 'zh-Hant', 'hi', 'id', 'th', 'tr', 'ar'] as const
export type Tongue = typeof TONGUES[number]
/** Tên tiếng khi đứng giữa câu. by: viết bằng ngôn ngữ nào. Tiếng Việt thì viết thường, tiếng Anh vẫn viết hoa. */
export const tongue = (code: string, by: string = lang()) => { const s = new Intl.DisplayNames([by], { type: 'language' }).of(code) ?? code; return by === 'vi' ? s[0]!.toLowerCase() + s.slice(1) : s }
/** Tên tiếng khi đứng riêng, ví dụ trong ô chọn. */
export const tongueName = (code: string) => { const s = tongue(code); return s[0]!.toUpperCase() + s.slice(1) }
