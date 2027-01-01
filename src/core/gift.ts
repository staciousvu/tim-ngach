import { cleanNiche, id as isRef, list, text, when } from './backup.ts'
import type { Store } from './db.ts'
import { cleanIdea } from './ideas.ts'
import { AppError, type Idea, type ItemKind, type Niche } from './types.ts'
import { tr } from './lang.ts'

/** Dấu nhận ra file ngách. Cố ý khác dấu của bản sao lưu: bản app cũ mà đọc nhầm file này thành bản sao lưu thì sẽ xóa hết dữ liệu đang có. */
const MARK = 'creator-manager-ngach'
/** Người gửi chọn phần nào đem theo. by: kèm tên ghi ở Về bạn. */
export interface Parts { notes: boolean; ratings: boolean; ideas: boolean; items: boolean; by: boolean }
type Kept = Pick<Niche, 'name' | 'tags' | 'notes' | 'ideas' | 'ratings' | 'preset' | 'weights' | 'query'>
/** Một ngách gửi cho người khác. Mẫu chỉ có mã, không có tên hay số liệu: app của người nhận tự lấy bằng key của họ. */
export interface Gift { app: typeof MARK; format: 1; version: string; at: number; by: string; niche: Kept; items: [ItemKind, string][]; ideas: Pick<Idea, 'title' | 'notes' | 'refs'>[] }

/** sample: đang dùng dữ liệu mẫu, mã video là giả nên không đem theo. */
export function wrap(s: Store, niche: number, p: Parts, o: { version: string; at: number; by: string; sample: boolean }): Gift {
  const n = s.niche(niche); if (!n) throw new AppError('notfound', tr('Ngách này đã bị xóa.'))
  const real = p.items && !o.sample
  return { app: MARK, format: 1, version: o.version, at: o.at, by: p.by ? o.by.trim() : '',
    niche: { name: n.name, tags: n.tags, notes: p.notes ? n.notes : '', ideas: p.notes ? n.ideas : '', ratings: p.ratings ? n.ratings : {}, preset: n.preset, weights: n.weights, query: n.query },
    items: real ? s.links().filter(l => l[0] === niche).map(l => [l[1] as ItemKind, l[2]]) : [],
    ideas: p.ideas ? s.ideas().filter(i => i.niche === niche).map(i => ({ title: i.title, notes: i.notes, refs: real ? i.refs : [] })) : [] }
}
const wrong = () => new AppError('input', tr('File này không phải file ngách của Creator Manager, hoặc đã bị hỏng.'))
/** Đọc file người khác gửi, chỉ giữ phần hợp lệ. */
export function open(raw: string): Gift {
  let x: any; try { x = JSON.parse(raw.replace(/^\ufeff/, '')) } catch { throw wrong() }
  if (x?.app === 'timngach') throw new AppError('input', tr('Đây là bản sao lưu, không phải file ngách. Mở nó ở Cài đặt, Dữ liệu, nút Khôi phục từ file.'))
  if (x?.app !== MARK) throw wrong()
  if (x.format !== 1) throw new AppError('input', tr('File ngách này do phiên bản app mới hơn tạo ra. Cập nhật app rồi mở lại.'))
  const n = cleanNiche({ ...x.niche, id: 1 }); if (!n) throw wrong()
  const items = list(x.items).filter(i => Array.isArray(i) && (i[0] === 'video' || i[0] === 'channel') && isRef(i[1])).map((i): [ItemKind, string] => [i[0], i[1]])
  return { app: MARK, format: 1, version: text(x.version, 20), at: when(x.at), by: text(x.by, 60).trim(), niche: { name: n.name, tags: n.tags, notes: n.notes, ideas: n.ideas, ratings: n.ratings, preset: n.preset, weights: n.weights, query: n.query },
    items: [...new Map(items.map(i => [i.join(), i])).values()], ideas: list(x.ideas).flatMap(i => { const c = cleanIdea(i ?? {}); return c.title ? [{ title: c.title, notes: c.notes ?? '', refs: c.refs ?? [] }] : [] }) }
}
/** Trong file có gì, để người nhận xem trước khi thêm. ratings: số mục đã chấm. */
export interface Inside { name: string; by: string; at: number; notes: boolean; ratings: number; ideas: number; videos: number; channels: number; scan: boolean }
export const inside = (g: Gift): Inside => ({ name: g.niche.name, by: g.by, at: g.at, notes: !!(g.niche.notes.trim() || g.niche.ideas.trim()), ratings: Object.keys(g.niche.ratings).length, ideas: g.ideas.length, videos: g.items.filter(i => i[0] === 'video').length, channels: g.items.filter(i => i[0] === 'channel').length, scan: !!g.niche.query })
/** Thêm thành một ngách mới, không đụng các ngách đang có. Trùng tên thì thêm số phía sau. */
export function put(s: Store, g: Gift, now: number): { id: number; name: string; back(): void } {
  const names = new Set(s.niches().map(n => n.name)); let name = g.niche.name; for (let i = 2; names.has(name); i++) name = `${g.niche.name.slice(0, 114)} (${i})`
  let id = 0; const ideas: number[] = []
  s.whole(() => {
    const n = s.createNiche(name, now); id = n.id
    s.saveNiche({ ...n, ...g.niche, name }) // tự quét để tắt: người nhận tự bật, vì mỗi ngày tốn lượt của key họ
    for (const [kind, ref] of g.items) s.addItem(id, kind, ref)
    for (const i of [...g.ideas].reverse()) ideas.push(s.addIdea({ ...i, stage: 'ytuong', niche: id, createdAt: now, updatedAt: now }).id)
  })
  return { id, name, back: () => { if (s.niche(id)) s.deleteNiche(id); for (const i of ideas) s.deleteIdea(i) } }
}
