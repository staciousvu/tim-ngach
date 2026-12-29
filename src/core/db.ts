import { DatabaseSync } from 'node:sqlite'
import type { Alert, Channel, ItemKind, Metric, Niche, NicheItem, Video } from './types.ts'
import { PRESETS } from './review.ts'

export const DAY = 86_400_000
export const KEEP_DAYS = 30

const SCHEMA = `
create table if not exists video(id text primary key, json text not null, at integer not null);
create table if not exists channel(id text primary key, json text not null, at integer not null);
create table if not exists prev(kind text, ref text, value integer, at integer not null, primary key(kind, ref));
create table if not exists search(key text primary key, ids text not null, at integer not null);
create table if not exists niche(id integer primary key autoincrement, json text not null);
create table if not exists item(niche integer not null references niche(id) on delete cascade, kind text, ref text, primary key(niche, kind, ref));
create table if not exists alert(id integer primary key autoincrement, kind text, ref text, metric text, target integer, fired integer);
create table if not exists quota(day text primary key, searches integer not null, units integer not null);
create table if not exists setting(k text primary key, v text not null);
`
type Raw = Record<string, any>

export class Store {
  db: DatabaseSync
  constructor(file: string) {
    this.db = new DatabaseSync(file)
    this.db.exec('pragma journal_mode=wal; pragma foreign_keys=on;' + SCHEMA)
  }
  close() { this.db.close() }
  private all(sql: string, ...p: any[]): Raw[] { return this.db.prepare(sql).all(...p) as Raw[] }
  private get(sql: string, ...p: any[]): Raw | undefined { return this.db.prepare(sql).get(...p) as Raw | undefined }
  private run(sql: string, ...p: any[]) { return this.db.prepare(sql).run(...p) }

  /** Xóa mọi dữ liệu YouTube đã quá 30 ngày. Nội dung người dùng tự nhập không bị đụng tới. */
  purge(now: number) {
    const min = now - KEEP_DAYS * DAY
    for (const t of ['video', 'channel', 'search', 'prev']) this.run(`delete from ${t} where at <= ?`, min)
  }

  putVideo(v: Video) { this.run('insert or replace into video values(?,?,?)', v.id, JSON.stringify(v), v.fetchedAt) }
  putChannel(c: Channel) { this.run('insert or replace into channel values(?,?,?)', c.id, JSON.stringify(c), c.fetchedAt) }
  video(id: string): Video | null { const r = this.get('select json from video where id=?', id); return r ? JSON.parse(r.json) : null }
  channel(id: string): Channel | null { const r = this.get('select json from channel where id=?', id); return r ? JSON.parse(r.json) : null }
  dropData(kind: ItemKind, ref: string) {
    this.run(`delete from ${kind === 'video' ? 'video' : 'channel'} where id=?`, ref)
    this.run('delete from prev where kind=? and ref=?', kind, ref)
  }
  setPrev(kind: ItemKind, ref: string, value: number | null, at: number) {
    this.run('insert or replace into prev values(?,?,?,?)', kind, ref, value, at)
  }

  putSearch(key: string, ids: string[], at: number) { this.run('insert or replace into search values(?,?,?)', key, JSON.stringify(ids), at) }
  search(key: string, newerThan: number): { ids: string[]; at: number } | null {
    const r = this.get('select ids, at from search where key=? and at > ?', key, newerThan)
    return r ? { ids: JSON.parse(r.ids), at: r.at } : null
  }

  niches(): Niche[] {
    return this.all('select id, json from niche').map(r => ({ ...JSON.parse(r.json), id: r.id }) as Niche)
      .sort((a, b) => b.updatedAt - a.updatedAt)
  }
  niche(id: number): Niche | null { const r = this.get('select json from niche where id=?', id); return r ? { ...JSON.parse(r.json), id } : null }
  createNiche(name: string, now: number): Niche {
    const n: Omit<Niche, 'id'> = {
      name, status: 'xem', tags: [], notes: '', ideas: '', ratings: {}, preset: 'antoan',
      weights: { ...PRESETS.antoan!.weights }, targetViews: null, rpmLow: null, rpmHigh: null,
      query: null, autoScan: false, lastAutoScan: null, aiText: '', createdAt: now, updatedAt: now,
    }
    const id = Number(this.run('insert into niche(json) values(?)', JSON.stringify(n)).lastInsertRowid)
    return { ...n, id }
  }
  saveNiche(n: Niche) { const { id, ...rest } = n; this.run('update niche set json=? where id=?', JSON.stringify(rest), id) }
  deleteNiche(id: number) { this.run('delete from niche where id=?', id); this.dropOrphans() }

  addItem(niche: number, kind: ItemKind, ref: string) { this.run('insert or ignore into item values(?,?,?)', niche, kind, ref) }
  removeItem(niche: number, kind: ItemKind, ref: string) {
    this.run('delete from item where niche=? and kind=? and ref=?', niche, kind, ref); this.dropOrphans()
  }
  private dropOrphans() {
    for (const t of ['alert', 'prev'])
      this.run(`delete from ${t} where not exists(select 1 from item where item.kind=${t}.kind and item.ref=${t}.ref)`)
  }
  items(niche: number): NicheItem[] {
    return this.all('select kind, ref from item where niche=? order by rowid', niche).map(r => {
      const p = this.get('select value, at from prev where kind=? and ref=?', r.kind, r.ref)
      return {
        kind: r.kind, ref: r.ref,
        video: r.kind === 'video' ? this.video(r.ref) : null,
        channel: r.kind === 'channel' ? this.channel(r.ref) : null,
        previous: p ? { value: p.value, at: p.at } : null, alerts: this.alerts(r.kind, r.ref),
      }
    })
  }
  /** Mục đang theo dõi: thuộc ít nhất một ngách chưa bỏ. */
  watched(kind: ItemKind): string[] {
    const live = new Set(this.niches().filter(n => n.status !== 'bo').map(n => n.id))
    return [...new Set(this.all('select niche, ref from item where kind=?', kind).filter(r => live.has(r.niche)).map(r => r.ref as string))]
  }

  alerts(kind: ItemKind, ref: string): Alert[] {
    return this.all('select * from alert where kind=? and ref=? order by target', kind, ref)
      .map(r => ({ id: r.id, kind: r.kind, ref: r.ref, metric: r.metric, target: r.target, firedAt: r.fired }))
  }
  addAlert(kind: ItemKind, ref: string, metric: Metric, target: number) {
    this.run('insert into alert(kind,ref,metric,target) values(?,?,?,?)', kind, ref, metric, target)
  }
  fireAlert(id: number, at: number) { this.run('update alert set fired=? where id=?', at, id) }
  deleteAlert(id: number) { this.run('delete from alert where id=?', id) }

  quota(day: string) { const r = this.get('select searches, units from quota where day=?', day); return { searches: (r?.searches ?? 0) as number, units: (r?.units ?? 0) as number } }
  setQuota(day: string, searches: number, units: number) { this.run('insert or replace into quota values(?,?,?)', day, searches, units) }

  setting(k: string): string | null { return (this.get('select v from setting where k=?', k)?.v as string) ?? null }
  setSetting(k: string, v: string) { this.run('insert or replace into setting values(?,?)', k, v) }
}
