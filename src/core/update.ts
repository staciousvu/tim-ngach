import { tr } from './lang.ts'

/** Phần Có gì mới của một bản app. en: bản tiếng Anh, rỗng ở các bản cũ. */
export interface Change { version: string; lines: string[]; en: string[] }
/** off: bản chạy thử, không tự cập nhật. none: đang dùng bản mới nhất. ready: đã tải xong, chờ người dùng bấm cài. */
export type UpdateState = 'off' | 'idle' | 'checking' | 'none' | 'loading' | 'ready' | 'error'
export interface UpdateStatus { state: UpdateState; version: string | null; percent: number; news: Change[]; at: number | null; error: string | null }
/** Nơi lấy bản mới. check trả về null khi chưa đăng bản nào. install trả về false khi file đã tải không còn. */
export interface Source { check(): Promise<{ version: string; notes: string } | null>; download(on: (percent: number) => void): Promise<void>; install(): boolean }

export const EVERY = 6 * 3_600_000
/** Bản a có mới hơn bản b không. Số bản không đúng dạng thì coi như không mới hơn. */
export function newer(a: string, b: string): boolean {
  const x = /^(\d+)\.(\d+)\.(\d+)$/.exec(a), y = /^(\d+)\.(\d+)\.(\d+)$/.exec(b); if (!x || !y) return false
  for (let i = 1; i < 4; i++) if (x[i] !== y[i]) return Number(x[i]) > Number(y[i])
  return false
}
/** Đọc file build/release-notes.md: mỗi bản một mục "## 1.2.3", mỗi dòng "- " là một điểm mới, mỗi dòng "* " là câu đó bằng tiếng Anh (app trước 1.24.0 không đọc dòng này). Chỉ lấy các bản mới hơn bản đang dùng. */
export const changes = (text: string, current: string): Change[] => entries(text).filter(c => newer(c.version, current))
/** Có gì mới ở bản đang dùng và vài bản trước đó, bản mới nhất đứng đầu. */
export const recent = (text: string, current: string, n: number): Change[] => entries(text).filter(c => !newer(c.version, current)).slice(0, n)
function entries(text: string): Change[] {
  const list: Change[] = []
  for (const line of text.split(/\r?\n/)) {
    const head = /^## (\d+\.\d+\.\d+)\s*$/.exec(line), item = /^([-*]) (.+)$/.exec(line)
    if (head) list.push({ version: head[1]!, lines: [], en: [] }); else if (item) list.at(-1)?.[item[1] === '-' ? 'lines' : 'en'].push(item[2]!.trim())
  }
  return list
}

/** Kiểm tra, tải ngầm, rồi chờ người dùng bấm cài. App không bao giờ tự đóng để cài. */
export class Updates {
  status: UpdateStatus = { state: 'idle', version: null, percent: 0, news: [], at: null, error: null }
  private going: Promise<void> | null = null; private source: Source | null; private current: string; private now: () => number; private changed: () => void
  constructor(source: Source | null, current: string, now: () => number, changed: () => void) { this.source = source; this.current = current; this.now = now; this.changed = changed; if (!source) this.status.state = 'off' }
  private set(p: Partial<UpdateStatus>) { this.status = { ...this.status, ...p }; this.changed() }
  check(): Promise<void> { return this.going ??= this.run().finally(() => { this.going = null }) }
  /** Gọi đều đặn. Lần trước lỗi thì thử lại ngay. */
  async due() { const { at, state } = this.status; if (at === null || state === 'error' || this.now() - at >= EVERY) await this.check() }
  install(): boolean {
    if (this.status.state !== 'ready') return false
    if (this.source!.install()) return true
    this.set({ state: 'error', error: tr`File cài bản ${this.status.version} không còn trên máy. Bấm thử lại để tải lại.` }); return false
  }

  private async run() {
    const s = this.source; if (!s) return
    const had = this.status.state === 'ready' ? this.status.version : null // đã tải xong thì giữ nút trong lúc kiểm tra lại
    if (!had) this.set({ state: 'checking', error: null, percent: 0 })
    let found: Awaited<ReturnType<Source['check']>>
    try { found = await s.check() } catch { if (!had) this.set({ state: 'error', error: tr('Không kiểm tra được bản mới. Kiểm tra mạng rồi thử lại.') }); return }
    if (!found || !newer(found.version, had ?? this.current)) { this.set(had ? { at: this.now() } : { state: 'none', version: null, news: [], at: this.now() }); return }
    const { version } = found; this.set({ state: 'loading', version, news: changes(found.notes, this.current), percent: 0 })
    try { await s.download(p => { const percent = Math.floor(p); if (percent > this.status.percent) this.set({ percent }) }) }
    catch { this.set({ state: 'error', error: tr`Chưa tải được bản ${version}. Kiểm tra mạng và ổ đĩa còn chỗ, rồi thử lại.` }); return }
    this.set({ state: 'ready', percent: 100, at: this.now() })
  }
}
