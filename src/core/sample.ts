import { crc32, deflateSync } from 'node:zlib'
import { COUNTRIES } from './places.ts'
import type { Channel, Comment, Video } from './types.ts'
import type { SearchArgs, YouTube } from './youtube.ts'
import { tr } from './lang.ts'

/** Dữ liệu giả, cố định theo từng nước, để thử app khi chưa có API key. */
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
const pick = (seed: string, lo: number, hi: number) => { const r = (hash(seed) % 10007) / 10007; return Math.round(lo * Math.pow(hi / lo, r)) }
const NAMES = ['Dòng Chảy Xưa', 'Góc Tối Hồ Sơ', 'Trạm Vũ Trụ', 'Bản Đồ Kể Chuyện', 'Xưởng Ý Tưởng', 'Nhật Ký Khắc Kỷ', 'Phòng Máy Số 9', 'Rừng Thì Thầm']
const TITLES = ['Vì sao thành phố này bị bỏ hoang?', 'Câu chuyện chưa ai kể hết', 'Bên trong công trình khó xây nhất', '10 điều thay đổi cách bạn nhìn thế giới', 'Một ngày ở nơi lạnh nhất', 'Sai lầm khiến công ty lớn sụp đổ', 'Giải thích dễ hiểu trong 15 phút', 'Bí mật nằm dưới lòng đất', 'Điều gì xảy ra nếu mặt trăng biến mất?', 'Người đã đi trước thời đại']
const SAYS = ['Phần cuối hay quá, mong có tập tiếp theo.', 'Vì sao bạn không nói về nguồn tư liệu?', 'Giọng đọc hơi nhanh, nghe không kịp.', 'Bạn làm video về La Mã được không?', 'Xem lần thứ ba rồi mà vẫn cuốn.', 'Nhạc nền to hơn cả giọng nói.', 'Chỗ phút thứ năm giải thích dễ hiểu nhất tôi từng nghe.']
const INKS = [[0x143642, 0xf2b134, 0x0b1f27, 0xffffff], [0x7a1f2b, 0xf7d9a6, 0x3d0f16, 0xffffff], [0x1b1b3a, 0xff6f59, 0x0d0d1f, 0xfff4e6], [0x2e6f57, 0xffe066, 0x153a2d, 0xffffff], [0xf0e3c8, 0xc0392b, 0x8c6d46, 0x1b1b1b], [0x0f4c81, 0x9fd3f0, 0x082b4a, 0xffd23f], [0x3a3a3a, 0xbdbdbd, 0x161616, 0xffcc00], [0xd9622b, 0x2b1a12, 0x7d3415, 0xffffff]], drawn = new Map<string, string>()
/** Ảnh bìa vẽ sẵn cho dữ liệu mẫu: nền, mặt trời, mặt đất và hai vạch giả làm chữ. */
function picture(kind: number, w: number, h: number): string {
  const key = `${kind}x${w}`, had = drawn.get(key); if (had) return had
  const ink = INKS[kind % INKS.length]!, left = kind % 3 === 0, cx = left ? 0.72 : 0.28, u = h / 180, raw = Buffer.alloc((w + 1) * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = (left ? x : w - x) / u, line = y / u, bar = t > 18 && (line > 34 && line < 58 && t < 150 || line > 68 && line < 92 && t < 118)
    raw[y * (w + 1) + 1 + x] = bar ? 3 : Math.hypot(x - w * cx, y - h * 0.5) < 52 * u ? 1 : line > 138 + 8 * Math.sin(x / u / 26 + kind) ? 2 : 0
  }
  const chunk = (name: string, data: Uint8Array) => { const b = Buffer.concat([Buffer.alloc(4), Buffer.from(name), data, Buffer.alloc(4)]); b.writeUInt32BE(data.length); b.writeUInt32BE(crc32(b.subarray(4, -4)), b.length - 4); return b }
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 3
  const url = 'data:image/png;base64,' + Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('PLTE', Buffer.from(ink.flatMap(c => [c >> 16, c >> 8 & 255, c & 255]))), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]).toString('base64')
  drawn.set(key, url); return url
}
const country = (i: number) => COUNTRIES[i]!
export class SampleYouTube implements YouTube {
  private clock: () => number
  constructor(clock: () => number = Date.now) { this.clock = clock }
  private mkVideo(id: string): Video | null {
    const m = /^mau(\d\d)([ml])(\d\d)--$/.exec(id); if (!m) return null
    const ci = +m[1]!, i = +m[3]!, now = this.clock(), age = 1 + hash(id) % 27, ch = `${m[1]}${i % 8}`, art = (i + ci) % 24
    return { id, channelId: `UCmau${ch}${'-'.repeat(16)}`, channelTitle: tr`${tr(NAMES[i % 8]!)} ${country(ci).code} (mẫu)`, title: tr`[Mẫu] ${tr(TITLES[(i + ci) % 10]!)}`,
      publishedAt: new Date(now - age * 86_400_000).toISOString(), durationSec: m[2] === 'm' ? 260 + hash(id) % 900 : 1260 + hash(id) % 5000,
      views: pick(id, 900, 2_400_000), likes: i % 9 === 4 ? null : pick(id + 'l', 30, 60_000), comments: pick(id + 'c', 2, 4000),
      tags: [tr('kể chuyện'), tr('tài liệu'), tr(TITLES[i % 10]!).split(' ').slice(0, 3).join(' ').toLowerCase()], thumb: picture(art, 320, 180), big: picture(art, 1280, 720), fetchedAt: now }
  }
  async search(a: SearchArgs) {
    const ci = Math.max(0, COUNTRIES.findIndex(c => c.code === a.region)), page = Number(a.cursor ?? 0)
    return { ids: Array.from({ length: 14 }, (_, i) => `mau${String(ci).padStart(2, '0')}${a.duration[0]}${String(page * 14 + i).padStart(2, '0')}--`), next: page < 2 ? String(page + 1) : null }
  }
  async videos(ids: string[]) { return ids.map(i => this.mkVideo(i)).filter(v => !!v) }
  async channels(ids: string[]) {
    return ids.flatMap((id): Channel[] => {
      const m = /^UCmau(\d\d)(\d)-+$/.exec(id); if (!m) return []
      const n = +m[2]!, now = this.clock()
      return [{ id, title: tr`${tr(NAMES[n]!)} ${country(+m[1]!).code} (mẫu)`, handle: `@mau${m[1]}${n}`, createdAt: new Date(now - pick(id + 'a', 30, 3000) * 86_400_000).toISOString(),
        subs: n === 6 ? null : pick(id, 300, 900_000), totalViews: pick(id + 't', 50_000, 90_000_000), videoCount: 24, uploads: `UUmau${m[1]}${n}`, thumb: '', fetchedAt: now }]
    })
  }
  async findChannel(by: { handle: string } | { username: string }) {
    const m = 'handle' in by ? /^@mau(\d\d)(\d)$/.exec(by.handle) : null
    return (await this.channels([`UCmau${m ? m[1] + m[2]! : '000'}${'-'.repeat(16)}`]))[0] ?? null
  }
  async findChannels(name: string) { const k = hash(name) % 10; return [0, 1, 2, 3, 4].map(i => `UCmau0${(k + i) % 10}${(k + i * 3) % 8}${'-'.repeat(16)}`) }
  async uploads(p: string) {
    const m = /^UUmau(\d\d)(\d)$/.exec(p); if (!m) return { ids: [], next: null }
    return { ids: ['m', 'l'].flatMap(d => Array.from({ length: 12 }, (_, k) => +m[2]! + 8 * k).map(i => `mau${m[1]}${d}${String(i).padStart(2, '0')}--`)), next: null }
  }
  async popular(region: string) { return this.videos((await this.search({ region, duration: 'long' } as SearchArgs)).ids) }
  async comments(video: string, cursor: string | null) {
    const page = Number(cursor ?? 0), now = this.clock()
    const list = Array.from({ length: 20 }, (_, i): Comment => { const seed = `${video}b${page * 20 + i}`; return { id: seed, author: `@nguoixem${page * 20 + i + 1}`, text: tr`[Mẫu] ${tr(SAYS[(hash(video) + page * 20 + i) % SAYS.length]!)}`, likes: pick(seed, 1, 5000), replies: hash(seed) % 12, at: new Date(now - (1 + hash(seed) % 600) * 3_600_000).toISOString() } })
    return { list, next: page < 1 ? '1' : null }
  }
  async categories() { return [{ id: '27', title: tr('Giáo dục (mẫu)') }, { id: '28', title: tr('Khoa học và công nghệ (mẫu)') }] }
}
