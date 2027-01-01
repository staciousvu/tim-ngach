import { fold, matcher } from './filters.ts'
import { ANY, COUNTRIES } from './places.ts'
import type { Duration, Order, Query, QueueItem, QueueStatus } from './types.ts'
import { tr } from './lang.ts'

// Mọi phép tính của trang Danh sách chờ mà không cần tới kho dữ liệu, nên cả giao diện lẫn phần chạy nền đều dùng được.

export const LASTS = [7, 30, 90, 180, 365, 1095], ORDERS: Order[] = ['viewCount', 'relevance', 'date'], LENGTHS: Duration[] = ['medium', 'long']
/** Mấy ngày quét lại một lần. Không có tháng một lần, vì app chỉ giữ mã video 30 ngày nên lúc đó không còn biết video nào là mới. */
export const EVERY = [1, 7, 14]
/** Ra ít hơn từng này video thì app đề nghị cách nới. */
export const FEW = 10
const DAY = 86_400_000, WORDS = 200
const tidy = (s: unknown, max: number) => typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, max) : ''

export interface Extra { group?: string; every?: number; after?: number; mean?: string }
/** Nhóm, lặp lại và giờ hẹn của một mục; chỗ nào sai thì bỏ. now: giờ hẹn đã qua thì cũng bỏ. */
export function cleanExtra(x: any, now = 0): Extra {
  const group = tidy(x?.group, 60), mean = tidy(x?.mean, WORDS)
  return { ...(group && { group }), ...(mean && { mean }), ...(EVERY.includes(x?.every) && { every: x.every as number }), ...(typeof x?.after === 'number' && x.after > now && { after: x.after as number }) }
}
/** Lần quét sau của mục lặp lại, hoặc giờ hẹn của mục đang chờ. null: không có giờ nào. */
export const nextTime = (i: QueueItem): number | null => i.state === 'cho' ? i.after ?? null : i.every ? (i.doneAt ?? i.at) + i.every * DAY : null
/** Tới lượt quét chưa. */
export const due = (i: QueueItem, now: number) => i.state === 'cho' ? (i.after ?? 0) <= now : !!i.every && nextTime(i)! <= now
/** Mọi từ khóa của một mục, để tìm và ghi vào Excel. nameOf: chỉ từ đầu tiên, để gọi tên mục cho gọn. */
export const termOf = (q: Query) => [...new Set(Object.values(q.terms))].join(', ')
export const nameOf = (q: Query) => Object.values(q.terms)[0] ?? ''

const BULLET = /^\s*(?:[-*•–·▪◦>]+|\d{1,3}[.)])\s+/
/** Đọc chữ dán từ bất cứ đâu thành từng từ khóa: mỗi dòng một từ, nhiều cột thì lấy cột có chữ đầu tiên, chỉ một dòng thì tách theo dấu phẩy. */
export function readWords(text: string): string[] {
  const lines = text.normalize('NFC').split(/\r?\n/).filter(l => l.trim()), cells = lines.length === 1 && !lines[0]!.includes('\t') ? lines[0]!.split(/[,;]/) : lines.map(l => l.split('\t').find(c => /\p{L}/u.test(c)) ?? '')
  const out = new Map<string, string>()
  for (const c of cells) { const t = tidy(c.replace(BULLET, '').trim().replace(/^#+/, '').replace(/^["'“”«»]+|["'“”«»]+$/g, ''), WORDS); if (t && /[\p{L}\p{N}]/u.test(t) && !out.has(t.toLowerCase())) out.set(t.toLowerCase(), t) }
  return [...out.values()]
}

export type Show = '' | 'cho' | 'xong' | 'loi' | 'moi' | 'it'
export type Sort = '' | 'video' | 'luc' | 'ten'
export interface View { text?: string; state?: Show; country?: string; sort?: Sort }
export const isFew = (i: QueueItem) => i.state === 'xong' && i.count !== null && i.count < FEW
/** Lọc và xếp. Để mặc định thì mục đang quét đứng đầu, rồi mục lỗi, mục đang chờ theo đúng thứ tự sẽ quét, cuối cùng là mục mới xong. */
export function arrange(items: QueueItem[], v: View, running: number | null): QueueItem[] {
  const hit = matcher(v.text), rank = (i: QueueItem) => i.id === running ? 0 : { loi: 1, cho: 2, xong: 3 }[i.state]
  const l = items.filter(i => hit(`${termOf(i.query)} ${i.mean ?? ''} ${i.group ?? ''}`) && (!v.country || v.country in i.query.terms) && (!v.state || (v.state === 'moi' ? !!i.fresh : v.state === 'it' ? isFew(i) : i.state === v.state)))
  if (v.sort === 'video') return l.sort((a, b) => (b.count ?? -1) - (a.count ?? -1))
  if (v.sort === 'luc') return l.sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))
  if (v.sort === 'ten') return l.sort((a, b) => fold(termOf(a.query)).localeCompare(fold(termOf(b.query))))
  return l.sort((a, b) => rank(a) - rank(b) || (a.state === 'xong' && b.state === 'xong' ? (b.doneAt ?? 0) - (a.doneAt ?? 0) : 0))
}
export interface Block { name: string; items: QueueItem[]; /** Mọi mục của nhóm, kể cả mục đang bị lọc mất. */ every: QueueItem[]; done: number; all: number }
/** Chia các mục đang hiện thành nhóm, theo thứ tự nhóm được thêm vào. Mục không có nhóm đứng cuối. */
export function blocks(shown: QueueItem[], all: QueueItem[]): Block[] {
  const names = [...new Set(all.map(i => i.group ?? ''))].sort((a, b) => Number(!a) - Number(!b))
  return names.flatMap(name => {
    const mine = (i: QueueItem) => (i.group ?? '') === name, items = shown.filter(mine), every = all.filter(mine)
    return items.length ? [{ name, items, every, done: every.filter(i => i.state === 'xong').length, all: every.length }] : []
  })
}

export interface Patch { days?: number; durations?: Duration[]; order?: Order; /** Nước quét. Nước đang có thì giữ từ khóa riêng của nó, nước mới dùng từ khóa đầu tiên. Rỗng: mọi nước. */ countries?: string[]; terms?: Record<string, string> }
export function changeQuery(q: Query, p: Patch): Query {
  const first = Object.values(q.terms)[0] ?? '', terms = p.terms ?? (p.countries && Object.fromEntries((p.countries.length ? p.countries : [ANY]).map(c => [c, q.terms[c] ?? first])))
  const next = { ...q, ...(terms && { terms }), ...(p.days !== undefined && { days: p.days }), ...(p.durations?.length && { durations: p.durations }), ...(p.order && { order: p.order }) }
  return JSON.stringify(next) === JSON.stringify(q) ? q : next
}
/** Các cách nới cho mục ra ít video, cách nào đã rộng nhất rồi thì không nêu. */
export function wider(q: Query): { kind: 'ngay' | 'nuoc' | 'dai'; patch: Patch }[] {
  const days = [90, 365, 1095].find(n => n > q.days)
  return [...(days ? [{ kind: 'ngay' as const, patch: { days } }] : []), ...(ANY in q.terms ? [] : [{ kind: 'nuoc' as const, patch: { countries: [ANY] } }]), ...(q.durations.length < 2 ? [{ kind: 'dai' as const, patch: { durations: LENGTHS } }] : [])]
}

/** Mục nào quét lượt thứ mấy, theo đúng thứ tự trong kho. */
export const turns = (items: QueueItem[], running: number | null, now: number) => new Map(items.filter(i => i.state === 'cho' && i.id !== running && due(i, now)).map((i, n) => [i.id, n + 1]))

/** Nghỉ giữa hai mục, giây. */
export const PAUSE = 2
/** Còn khoảng bao nhiêu giây thì hết mục tới lượt, theo thời gian thật của các mục trước. null: chưa đoán được hoặc không có gì để quét. */
export function left(s: Pick<QueueStatus, 'items' | 'running' | 'paused' | 'wait' | 'since' | 'usual'>, now: number): number | null {
  if (s.wait || s.usual === null || (s.paused && s.running === null)) return null
  const rest = s.paused ? 0 : s.items.filter(i => i.id !== s.running && due(i, now)).length; if (!rest && s.running === null) return null
  return Math.round((s.running === null ? 0 : Math.max(0, s.usual - (now - (s.since ?? now)) / 1000)) + rest * (s.usual + PAUSE))
}
/** Giờ hẹn sẵn: tối là 21 giờ gần nhất, sáng là 7 giờ gần nhất. */
export function nextAt(when: 'toi' | 'sang', now: number): number {
  const d = new Date(now); d.setHours(when === 'toi' ? 21 : 7, 0, 0, 0); if (d.getTime() <= now) d.setDate(d.getDate() + 1); return d.getTime()
}

/** Mẫu quét: các lựa chọn hay dùng, đặt tên để bấm một lần là xong. */
export interface Kit { name: string; countries: string[]; days: number; durations: Duration[]; order: Order }
export function cleanKits(x: unknown): Kit[] {
  const out = new Map<string, Kit>()
  for (const k of Array.isArray(x) ? x : []) {
    const name = tidy(k?.name, 40), durations = LENGTHS.filter(d => k?.durations?.includes?.(d)), key = name.toLowerCase(); if (!name || !durations.length || out.has(key)) continue
    out.set(key, { name, countries: COUNTRIES.map(c => c.code).filter(c => k.countries?.includes?.(c)), days: LASTS.includes(k.days) ? k.days : 30, durations, order: ORDERS.includes(k.order) ? k.order : 'viewCount' })
  }
  return [...out.values()].slice(0, 20)
}

/** Lời báo khi quét xong cả danh sách. since: chỉ kể các mục xong từ lúc đó. */
export function doneText(items: QueueItem[], since: number): string | null {
  const l = items.filter(i => i.state !== 'cho' && (i.doneAt ?? 0) >= since), fresh = l.reduce((n, i) => n + (i.fresh ?? 0), 0), bad = l.filter(i => i.state === 'loi').length
  return l.length ? `${[tr`Đã quét ${l.length} từ khóa`, fresh && tr`có ${fresh} video mới`, bad && tr`${bad} mục bị lỗi`].filter(Boolean).join(', ')}.` : null
}
/** Câu ngắn con mèo nói khi một mục vừa quét xong. null: không có gì mới để kể. */
export function catLine(was: QueueItem[], now: QueueItem[]): string | null {
  const old = new Map(was.map(i => [i.id, i])), i = now.filter(x => x.state !== 'cho' && old.has(x.id) && old.get(x.id)!.doneAt !== x.doneAt).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))[0]; if (!i) return null
  const t = nameOf(i.query), name = t.length > 40 ? t.slice(0, 39).trim() + '…' : t
  return i.state === 'loi' ? tr`“${name}” bị lỗi rồi, bạn xem thử nhé!` : i.fresh ? tr`Quét xong “${name}”: ${i.fresh} video mới!` : i.count ? tr`Quét xong “${name}”: ${i.count} video!` : tr`Quét xong “${name}” mà không có video nào. Thử từ ngắn hơn nhé!`
}
