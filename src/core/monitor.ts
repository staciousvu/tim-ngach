import type { Store } from './db.ts'
import { HOUR, type Gate, type Service } from './service.ts'
import type { Alert, ItemKind, Row } from './types.ts'
import type { YouTube } from './youtube.ts'
import { tr } from './lang.ts'

export interface Fired { alert: Alert; title: string; value: number }
export interface MonitorResult { ran: boolean; refreshed: number; fired: Fired[]; scanned: string[]; scanErrors: string[]; /** Video của kênh theo dõi vừa chạm mốc. */ struck: Row[] }
const localDay = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` }

/** Số để so phải cách đây khoảng một ngày. Bấm cập nhật liên tiếp thì giữ số cũ hơn, không thay bằng số của vài phút trước. */
export const worthKeeping = (old: number, kept: number | null, now: number) => now - old >= 20 * HOUR || (now - old >= 6 * HOUR && (kept === null || now - kept >= 44 * HOUR))

export async function refresh(store: Store, yt: YouTube, now: number): Promise<{ refreshed: number; fired: Fired[] }> {
  const fired: Fired[] = []; let refreshed = 0
  const done = (kind: ItemKind, ref: string, title: string, value: number | null, old: { value: number | null; at: number } | null) => {
    refreshed++
    if (old && worthKeeping(old.at, store.prevAt(kind, ref), now)) store.setPrev(kind, ref, old.value, old.at)
    for (const alert of store.alerts(kind, ref))
      if (!alert.firedAt && value !== null && value >= alert.target) { store.fireAlert(alert.id, now); fired.push({ alert, title, value }) }
  }
  const vids = store.watched('video')
  if (vids.length) {
    const got = new Map((await yt.videos(vids)).map(v => [v.id, v]))
    for (const id of vids) {
      const v = got.get(id), old = store.video(id)
      if (!v) { store.dropData('video', id); continue }
      store.putVideo(v); done('video', id, v.title, v.views, old && { value: old.views, at: old.fetchedAt })
    }
  }
  const chs = store.watched('channel')
  if (chs.length) {
    const got = new Map((await yt.channels(chs)).map(c => [c.id, c]))
    for (const id of chs) {
      const c = got.get(id), old = store.channel(id)
      if (!c) { store.dropData('channel', id); continue }
      store.putChannel(c); done('channel', id, c.title, c.subs, old && { value: old.subs, at: old.fetchedAt })
    }
  }
  return { refreshed, fired }
}

export async function runDaily(store: Store, yt: YouTube, service: Service, now: number): Promise<MonitorResult> {
  const out: MonitorResult = { ran: false, refreshed: 0, fired: [], scanned: [], scanErrors: [], struck: [] }
  store.purge(now)
  if (store.setting('lastDaily') === localDay(now)) return out
  Object.assign(out, await refresh(store, yt, now), { ran: true })
  store.setSetting('lastDaily', localDay(now)) // chỉ ghi khi đã làm mới xong, lỗi mạng thì lần sau thử lại
  const gate: Gate = { stop: null }
  if (store.follows().length) try { const f = await service.feed(HOUR), now = new Set(f.struck); out.struck = f.rows.filter(r => now.has(r.video.id)); if (f.error) out.scanErrors.push(tr`Kênh theo dõi: ${f.error}`) } catch (e) { out.scanErrors.push(tr`Kênh theo dõi: ${(e as Error).message}`) }
  const auto = store.niches().filter(n => n.autoScan && n.query && n.status !== 'bo')
  for (const n of auto) {
    try {
      const r = await service.watch(n, gate)
      if (r.failed.length) out.scanErrors.push(`${n.name}: ${r.failed[0]!.message}`)
      if (r.done.length) { const cur = store.niche(n.id); if (cur) store.saveNiche({ ...cur, lastAutoScan: now }); out.scanned.push(n.name) }
    } catch (e) { out.scanErrors.push(`${n.name}: ${(e as Error).message}`) }
  }
  if (!gate.stop) try { await service.renew(auto) } catch { /* giữ số cũ, ngày mai lấy lại */ }
  return out
}
