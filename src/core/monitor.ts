import type { Store } from './db.ts'
import type { Service } from './service.ts'
import type { Alert, ItemKind } from './types.ts'
import type { YouTube } from './youtube.ts'

export interface Fired { alert: Alert; title: string; value: number }
export interface MonitorResult { ran: boolean; refreshed: number; fired: Fired[]; scanned: string[]; scanErrors: string[] }
const localDay = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` }

export async function refresh(store: Store, yt: YouTube, now: number): Promise<{ refreshed: number; fired: Fired[] }> {
  const fired: Fired[] = []; let refreshed = 0
  const done = (kind: ItemKind, ref: string, title: string, value: number | null, old: { value: number | null; at: number } | null) => {
    refreshed++
    if (old) store.setPrev(kind, ref, old.value, old.at)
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
  const out: MonitorResult = { ran: false, refreshed: 0, fired: [], scanned: [], scanErrors: [] }
  store.purge(now)
  if (store.setting('lastDaily') === localDay(now)) return out
  Object.assign(out, await refresh(store, yt, now), { ran: true })
  store.setSetting('lastDaily', localDay(now)) // chỉ ghi khi đã làm mới xong, lỗi mạng thì lần sau thử lại
  for (const n of store.niches().filter(n => n.autoScan && n.query && n.status !== 'bo')) {
    try {
      const r = await service.scan(n.query!, true)
      if (r.failed.length) out.scanErrors.push(`${n.name}: ${r.failed[0]!.message}`)
      if (r.done.length) { const cur = store.niche(n.id); if (cur) store.saveNiche({ ...cur, lastAutoScan: now }); out.scanned.push(n.name) }
    } catch (e) { out.scanErrors.push(`${n.name}: ${(e as Error).message}`) }
  }
  return out
}
