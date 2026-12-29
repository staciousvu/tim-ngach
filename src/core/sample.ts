import { COUNTRIES } from './places.ts'
import type { Channel, Comment, Video } from './types.ts'
import type { SearchArgs, YouTube } from './youtube.ts'

/** Dữ liệu giả, cố định theo từng nước, để thử app khi chưa có API key. */
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
const pick = (seed: string, lo: number, hi: number) => { const r = (hash(seed) % 10007) / 10007; return Math.round(lo * Math.pow(hi / lo, r)) }
const NAMES = ['Dòng Chảy Xưa', 'Góc Tối Hồ Sơ', 'Trạm Vũ Trụ', 'Bản Đồ Kể Chuyện', 'Xưởng Ý Tưởng', 'Nhật Ký Khắc Kỷ', 'Phòng Máy Số 9', 'Rừng Thì Thầm']
const TITLES = ['Vì sao thành phố này bị bỏ hoang?', 'Câu chuyện chưa ai kể hết', 'Bên trong công trình khó xây nhất', '10 điều thay đổi cách bạn nhìn thế giới', 'Một ngày ở nơi lạnh nhất', 'Sai lầm khiến công ty lớn sụp đổ', 'Giải thích dễ hiểu trong 15 phút', 'Bí mật nằm dưới lòng đất', 'Điều gì xảy ra nếu mặt trăng biến mất?', 'Người đã đi trước thời đại']
const SAYS = ['Phần cuối hay quá, mong có tập tiếp theo.', 'Vì sao bạn không nói về nguồn tư liệu?', 'Giọng đọc hơi nhanh, nghe không kịp.', 'Bạn làm video về La Mã được không?', 'Xem lần thứ ba rồi mà vẫn cuốn.', 'Nhạc nền to hơn cả giọng nói.', 'Chỗ phút thứ năm giải thích dễ hiểu nhất tôi từng nghe.']
const country = (i: number) => COUNTRIES[i]!
export class SampleYouTube implements YouTube {
  private clock: () => number
  constructor(clock: () => number = Date.now) { this.clock = clock }
  private mkVideo(id: string): Video | null {
    const m = /^mau(\d\d)([ml])(\d\d)--$/.exec(id); if (!m) return null
    const ci = +m[1]!, i = +m[3]!, now = this.clock(), age = 1 + hash(id) % 27, ch = `${m[1]}${i % 8}`
    return { id, channelId: `UCmau${ch}${'-'.repeat(16)}`, channelTitle: `${NAMES[i % 8]} ${country(ci).code} (mẫu)`, title: `[Mẫu] ${TITLES[(i + ci) % 10]}`,
      publishedAt: new Date(now - age * 86_400_000).toISOString(), durationSec: m[2] === 'm' ? 260 + hash(id) % 900 : 1260 + hash(id) % 5000,
      views: pick(id, 900, 2_400_000), likes: i % 9 === 4 ? null : pick(id + 'l', 30, 60_000), comments: pick(id + 'c', 2, 4000),
      tags: ['kể chuyện', 'tài liệu', TITLES[i % 10]!.split(' ').slice(0, 3).join(' ').toLowerCase()], thumb: '', fetchedAt: now }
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
      return [{ id, title: `${NAMES[n]} ${country(+m[1]!).code} (mẫu)`, handle: `@mau${m[1]}${n}`, createdAt: new Date(now - pick(id + 'a', 30, 3000) * 86_400_000).toISOString(),
        subs: n === 6 ? null : pick(id, 300, 900_000), totalViews: pick(id + 't', 50_000, 90_000_000), videoCount: pick(id + 'n', 6, 700), uploads: `UUmau${m[1]}${n}`, thumb: '', fetchedAt: now }]
    })
  }
  async findChannel(by: { handle: string } | { username: string }) {
    const m = 'handle' in by ? /^@mau(\d\d)(\d)$/.exec(by.handle) : null
    return (await this.channels([`UCmau${m ? m[1] + m[2]! : '000'}${'-'.repeat(16)}`]))[0] ?? null
  }
  async uploads(p: string) {
    const m = /^UUmau(\d\d)(\d)$/.exec(p); if (!m) return { ids: [], next: null }
    return { ids: ['m', 'l'].flatMap(d => Array.from({ length: 12 }, (_, k) => +m[2]! + 8 * k).map(i => `mau${m[1]}${d}${String(i).padStart(2, '0')}--`)), next: null }
  }
  async popular(region: string) { return this.videos((await this.search({ region, duration: 'long' } as SearchArgs)).ids) }
  async comments(video: string, cursor: string | null) {
    const page = Number(cursor ?? 0), now = this.clock()
    const list = Array.from({ length: 20 }, (_, i): Comment => { const seed = `${video}b${page * 20 + i}`; return { id: seed, author: `@nguoixem${page * 20 + i + 1}`, text: `[Mẫu] ${SAYS[(hash(video) + page * 20 + i) % SAYS.length]}`, likes: pick(seed, 1, 5000), replies: hash(seed) % 12, at: new Date(now - (1 + hash(seed) % 600) * 3_600_000).toISOString() } })
    return { list, next: page < 1 ? '1' : null }
  }
  async categories() { return [{ id: '27', title: 'Giáo dục (mẫu)' }, { id: '28', title: 'Khoa học và công nghệ (mẫu)' }] }
}
