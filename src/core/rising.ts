/** Một dòng trong bảng 1000 bài đọc nhiều nhất tháng của Wikipedia. */
export type Top = [title: string, views: number]
/** Một chủ đề đang lên. times: gấp mấy lần mức cao hơn trong hai mốc: tháng trước và cùng tháng năm trước. least: trước đó bài chưa vào bảng nên chỉ biết là ít nhất gấp chừng đó. */
export interface Rise { title: string; views: number; times: number; least: boolean }
/** Tên trang chủ và các nhóm trang không phải bài viết của một Wikipedia. */
export interface Site { main: string; spaces: string[] }

const SYSTEM = ['special', 'wikipedia', 'file', 'image', 'portal', 'template', 'category', 'help', 'user', 'user talk', 'talk', 'mediawiki', 'draft', 'module']
// Trang nội dung người lớn luôn đứng cao trong bảng nhưng không làm video YouTube được.
const ADULT = /xxx|xnxx|xvideo|xhamster|porn|porno|hentai|onlyfans|brazzers|redtube|youporn|\bsex|sexual|sexe\b|sexo\b|masturb|penis|vagina|vulva|clitoris|nudity|fellat|cunniling|tình dục|khiêu dâm|âm hộ|dương vật|âm đạo|thủ dâm|hiếp dâm|cực khoái|av女優|セックス|性行為|性器|ポルノ|アダルト|色情|性交|性愛|阴茎|섹스|포르노|음경|성관계|सेक्स|सम्भोग|जनित्र|เพศสัมพันธ์|ร่วมเพศ|อวัยวะเพศ|جنس[يى]|إباحي|seks|cinsel/i
const plain = (t: string) => t.replace(/_/g, ' ').trim()
/**
 * Các bài đọc nhiều tháng này mà cao hơn hẳn cả tháng trước lẫn cùng tháng năm trước. So với năm trước để bỏ các dịp năm nào cũng có.
 * Bài lên nhiều và có nhiều người đọc đứng trước.
 */
export function rising(now: Top[], prev: Top[], year: Top[], site: Site, most = 30): Rise[] {
  const skip = new Set([...SYSTEM, ...site.spaces.map(s => s.toLowerCase())].filter(Boolean)), was = (l: Top[]) => ({ at: new Map(l), floor: l.length ? Math.min(...l.map(x => x[1])) : 0 }), a = was(prev), b = was(year)
  return now.flatMap(([raw, views]): Rise[] => {
    const title = plain(raw), space = title.includes(':') ? title.slice(0, title.indexOf(':')).toLowerCase() : ''
    if (!title || title === '-' || title === plain(site.main) || title === 'Main Page' || (space && skip.has(space)) || /\.(php|html?)$/i.test(title) || ADULT.test(title)) return []
    const p = a.at.get(raw), y = b.at.get(raw), base = Math.max(p ?? a.floor, y ?? b.floor), times = base ? views / base : 0
    return times >= 1.5 ? [{ title, views, times: Math.round(times * 10) / 10, least: base === (p === undefined ? a.floor : NaN) || base === (y === undefined ? b.floor : NaN) }] : []
  }).sort((x, y) => y.views * (1 - 1 / y.times) - x.views * (1 - 1 / x.times)).slice(0, most)
}
