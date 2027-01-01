import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const OURS = /^[0-9a-f]{40}\.wav$/
/** Kệ giữ tiếng đã đọc trên máy, để nghe lại không tốn lượt của Google. Cùng lời, cùng giọng thì dùng lại, dù nguồn nào đã đọc. Đầy thì bỏ tệp lâu không nghe. */
export class Tapes {
  private dir: string; private most: number
  /** most: giữ nhiều nhất bao nhiêu byte. */
  constructor(dir: string, most: number) { this.dir = dir; this.most = most }
  private file(text: string, voice: string) { return join(this.dir, `${createHash('sha1').update(`${voice}\n${text}`).digest('hex')}.wav`) }
  private all() { if (!existsSync(this.dir)) return []; return readdirSync(this.dir).filter(f => OURS.test(f)).flatMap(f => { try { const s = statSync(join(this.dir, f)); return [{ path: join(this.dir, f), size: s.size, at: s.mtimeMs }] } catch { return [] } }) }
  has(text: string, voice: string) { return existsSync(this.file(text, voice)) }
  get(text: string, voice: string): Uint8Array<ArrayBuffer> | null { const f = this.file(text, voice); try { const b = new Uint8Array(readFileSync(f)); const now = new Date(); utimesSync(f, now, now); return b } catch { return null } }
  /** Không ghi được, ví dụ ổ đĩa đầy, thì thôi: tiếng vẫn phát được lần này. */
  put(text: string, voice: string, b: Uint8Array) {
    try { mkdirSync(this.dir, { recursive: true }); const f = this.file(text, voice); writeFileSync(`${f}.tam`, b); renameSync(`${f}.tam`, f) } catch { return }
    const l = this.all().sort((x, y) => x.at - y.at); let left = l.reduce((a, x) => a + x.size, 0); for (const x of l) { if (left <= this.most) return; rmSync(x.path, { force: true }); left -= x.size }
  }
  size() { return this.all().reduce((a, x) => a + x.size, 0) }
  clear() { for (const x of this.all()) rmSync(x.path, { force: true }) }
}
