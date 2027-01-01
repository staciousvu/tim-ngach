/** Số bản của điều khoản. Đổi điều gì người dùng cần đồng ý lại (gửi thêm gì ra ngoài, chính sách YouTube đổi) thì tăng lên, app sẽ hỏi lại một lần. */
export const TERMS = 3
/** Người dùng trên máy này đã đồng ý bản đang dùng chưa. raw: phần đã lưu, dạng {v, at}. */
export const agreed = (raw: string | null): boolean => { try { return (JSON.parse(raw ?? '{}')?.v ?? 0) >= TERMS } catch { return false } }
