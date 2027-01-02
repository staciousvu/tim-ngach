import { DatabaseSync } from 'node:sqlite'
import { ANY } from './places.ts'
import { cleanExtra, type Extra } from './lineup.ts'
import { AppError, type Alert, type Channel, type Idea, type ItemKind, type Metric, type Niche, type NicheItem, type Query, type QueueItem, type Recent, type Row, type Unseen, type Video } from './types.ts'
import { tr } from './lang.ts'
import type { Own, Saved, Shared } from './backup.ts'
import type { Imported, Source, Table } from './csv.ts'
import { PRESETS } from './review.ts'
import type { Talk } from './assistant.ts'
import type { Att } from './attach.ts'
import type { Chat, Point } from './digest.ts'
import { cleanWatch, NONE, putCare, renamed, type Retitle, type Watch } from './follow.ts'
import type { Script } from './script.ts'
import type { Telling } from './telling.ts'
import { type Cast, cleanCast } from './voice.ts'
import type { Keyword } from './words.ts'

export const DAY = 86_400_000
export const KEEP_DAYS = 30
const SITTING = 3_600_000
/** Số lần tìm gần đây được giữ, và số ngày nhớ dấu Đã xem. */
const RECENTS = 8, PEEKS = 12, SEEN_DAYS = 365
/** Hai lần tìm chỉ khác chữ hoa, khoảng trắng hay thứ tự nước là một. */
export const queryKey = (q: Query) => JSON.stringify([Object.entries(q.terms).map(([c, t]) => [c, t.trim().replace(/\s+/g, ' ').toLowerCase()]).filter(([, t]) => t).sort(), q.days, [...q.durations].sort(), q.order])
/** Tên các chỗ app nhớ video đã thấy và lần xem. */
export const FOLLOWS = 'theodoi', channelScope = (id: string) => 'kenh:' + id, nicheScope = (id: number) => 'ngach:' + id, hitScope = (id: string) => 'moc:' + id, queueScope = (id: number) => 'hang:' + id

const SCHEMA = `
create table if not exists video(id text primary key, json text not null, at integer not null);
create table if not exists channel(id text primary key, json text not null, at integer not null);
create table if not exists prev(kind text, ref text, value integer, at integer not null, primary key(kind, ref));
create table if not exists search(key text primary key, ids text not null, at integer not null);
create table if not exists niche(id integer primary key autoincrement, json text not null);
create table if not exists item(niche integer not null references niche(id) on delete cascade, kind text, ref text, primary key(niche, kind, ref));
create table if not exists alert(id integer primary key autoincrement, kind text, ref text, metric text, target integer, fired integer);
create table if not exists keyword(id integer primary key autoincrement, text text not null, country text not null, at integer not null);
create table if not exists imported(id integer primary key autoincrement, name text not null, source text not null, at integer not null, json text not null);
create table if not exists follow(channel text primary key, at integer not null);
create table if not exists retitled(video text not null, old text not null, now text not null, at integer not null);
create table if not exists queue(id integer primary key autoincrement, json text not null);
create table if not exists idea(id integer primary key autoincrement, json text not null);
create table if not exists setting(k text primary key, v text not null);
create table if not exists spotted(scope text not null, video text not null, first integer not null, last integer not null, primary key(scope, video));
create table if not exists looked(scope text primary key, cut integer not null, at integer not null);
create table if not exists script(video text primary key, json text not null, at integer not null);
create table if not exists script_until(video text primary key, sec integer not null);
create table if not exists telling(video text primary key, json text not null);
create table if not exists script_by(video text primary key, model text not null);
create table if not exists points(video text primary key, json text not null);
create table if not exists vai(video text primary key, json text not null);
create table if not exists chats(video text primary key, json text not null);
create table if not exists talk(id integer primary key autoincrement, json text not null);
create table if not exists talk_file(id integer primary key autoincrement, talk integer not null, name text not null, kind text not null, mime text not null, data blob not null);
create table if not exists seen(video text primary key, at integer not null);
create table if not exists recent(key text primary key, json text not null, at integer not null);
create table if not exists wiki(key text primary key, month text not null, json text not null);
`
type Raw = Record<string, any>

export class Store {
  db: DatabaseSync
  constructor(file: string) {
    this.db = new DatabaseSync(file)
    this.db.exec('pragma journal_mode=wal; pragma foreign_keys=on;' + SCHEMA)
    if (!this.all('pragma table_info(keyword)').some(c => c.name === 'bo')) this.db.exec("alter table keyword add column bo text not null default ''") // bản trước 1.45.0 chưa có bộ từ khóa
  }
  close() { this.db.close() }
  private all(sql: string, ...p: any[]): Raw[] { return this.db.prepare(sql).all(...p) as Raw[] }
  private get(sql: string, ...p: any[]): Raw | undefined { return this.db.prepare(sql).get(...p) as Raw | undefined }
  private run(sql: string, ...p: any[]) { return this.db.prepare(sql).run(...p) }

  /** Xóa mọi dữ liệu YouTube đã quá 30 ngày. Nội dung người dùng tự nhập không bị đụng tới. */
  purge(now: number) {
    const min = now - KEEP_DAYS * DAY
    for (const t of ['video', 'channel', 'search', 'prev']) this.run(`delete from ${t} where at <= ?`, min)
    this.run('delete from spotted where last <= ?', min); this.run('delete from retitled where at <= ?', min)
    this.run('delete from seen where at <= ?', now - SEEN_DAYS * DAY)
  }

  putVideo(v: Video) {
    const old = this.get("select json_extract(json, '$.title') t from video where id=?", v.id)?.t as string | undefined
    if (old && renamed(old, v.title) && this.followedAt(v.channelId)) this.run('insert into retitled values(?,?,?,?)', v.id, old, v.title, v.fetchedAt)
    this.run('insert or replace into video values(?,?,?)', v.id, JSON.stringify(v), v.fetchedAt)
  }
  /** Các lần video của kênh theo dõi đổi tên. */
  retitles(): Retitle[] { return this.all('select video, old, now, at from retitled order by at desc').map(r => ({ id: r.video, old: r.old, now: r.now, at: r.at })) }
  /** Ghim, tạm ngưng và video đã xử lý ở trang Kênh theo dõi. */
  watch(): Watch { try { return cleanWatch(JSON.parse(this.setting('theodoi') ?? '{}')) } catch { return NONE } }
  putChannel(c: Channel) { this.run('insert or replace into channel values(?,?,?)', c.id, JSON.stringify(c), c.fetchedAt) }
  video(id: string): Video | null { const r = this.get('select json from video where id=?', id); return r ? JSON.parse(r.json) : null }
  channel(id: string): Channel | null { const r = this.get('select json from channel where id=?', id); return r ? JSON.parse(r.json) : null }
  /** Mọi kênh đang có số trong máy. */
  channelsHere(): Channel[] { return this.all('select json from channel').map(r => JSON.parse(r.json)) }
  /** Mã của mọi video hoặc kênh đang có số trong máy. */
  refs(kind: ItemKind): string[] { return this.all(`select id from ${kind === 'video' ? 'video' : 'channel'}`).map(r => r.id) }
  dropData(kind: ItemKind, ref: string) {
    this.run(`delete from ${kind === 'video' ? 'video' : 'channel'} where id=?`, ref)
    this.run('delete from prev where kind=? and ref=?', kind, ref)
  }
  setPrev(kind: ItemKind, ref: string, value: number | null, at: number) {
    this.run('insert or replace into prev values(?,?,?,?)', kind, ref, value, at)
  }

  prevAt(kind: ItemKind, ref: string): number | null { return (this.get('select at from prev where kind=? and ref=?', kind, ref)?.at as number) ?? null }

  putSearch(key: string, ids: string[], next: string | null, at: number) { this.run('insert or replace into search values(?,?,?)', key, JSON.stringify({ ids, next }), at) }
  search(key: string, newerThan: number): { ids: string[]; next: string | null; at: number } | null {
    const r = this.get('select ids, at from search where key=? and at > ?', key, newerThan), v = r && JSON.parse(r.ids)
    return r && !Array.isArray(v) ? { ...v, at: r.at } : null // bản cũ lưu mảng, không có dấu trang: coi như chưa quét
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
  /** Xóa ngách cùng mọi thứ đi theo nó. Gọi hàm trả về để hoàn tác. */
  deleteNiche(id: number): () => void {
    const mine = (t: string) => `exists(select 1 from item i where i.niche=? and i.kind=${t}.kind and i.ref=${t}.ref)`, scope = nicheScope(id)
    return this.erase([['niche', 'id=?', id], ['item', 'niche=?', id], ['alert', mine('alert'), id], ['prev', mine('prev'), id], ['spotted', 'scope=?', scope], ['looked', 'scope=?', scope]],
      () => { this.run('delete from niche where id=?', id); this.dropOrphans(); this.forget(scope) })
  }
  /** Làm việc xóa f rồi trả về hàm chép lại đúng những dòng đã mất, giữ nguyên mã và thứ tự. parts: các dòng có thể bị xóa ở từng bảng. */
  private erase(parts: [table: string, where: string, ...any[]][], f: () => void): () => void {
    const had = parts.flatMap(([t, where, ...p]) => this.all(`select ${t === 'item' ? 'rowid, ' : ''}* from ${t} where ${where}`, ...p).map(r => ({ t, r, k: Object.keys(r) })))
    this.whole(f)
    const lost = had.filter(({ t, r, k }) => !this.get(`select 1 from ${t} where ${k.map(c => `${c} is ?`).join(' and ')}`, ...Object.values(r)))
    return () => this.whole(() => { for (const { t, r, k } of lost) {
      this.run(`insert or ignore into ${t}(${k.join()}) values(${k.map(() => '?').join()})`, ...Object.values(r))
      if (t === 'item') this.addItem(r.niche, r.kind, r.ref) // chỗ cũ đã có mẫu khác thì xếp xuống cuối, còn hơn là mất
    } })
  }

  // Video mới: app nhớ mã video đã từng thấy ở mỗi kênh, mỗi ngách. first = 0 là video có sẵn từ đầu, không tính là mới.
  known(scope: string): Set<string> { return new Set(this.all('select video from spotted where scope=?', scope).map(r => r.video as string)) }
  spot(list: { scope: string; id: string; first: number }[], now: number) {
    if (!list.length) return
    const add = this.db.prepare('insert into spotted values(?,?,?,?) on conflict(scope, video) do update set last=excluded.last')
    this.whole(() => { for (const x of list) add.run(x.scope, x.id, x.first, now) })
  }
  /** Các video thấy lần đầu sau mốc này, mới thấy đứng trước. */
  spots(scope: string, after: number): { id: string; first: number }[] { return this.all('select video, first from spotted where scope=? and first > ? order by first desc', scope, Math.max(after, 0)).map(r => ({ id: r.video, first: r.first })) }
  /** Quên một kênh hay một ngách, để lần sau bắt đầu lại từ đầu. */
  forget(scope: string) { this.run('delete from spotted where scope=?', scope); this.run('delete from looked where scope=?', scope) }
  lookedAt(scope: string): number { return (this.get('select at from looked where scope=?', scope)?.at as number) ?? 0 }
  cut(scope: string): number { return (this.get('select cut from looked where scope=?', scope)?.cut as number) ?? 0 }
  /** Người dùng đang xem. Quay lại trong vòng một giờ vẫn tính là một lần xem, để nhãn Mới không mất khi đang xem dở. Trả về lần xem trước. */
  look(scope: string, now: number): number {
    const r = this.get('select cut, at from looked where scope=?', scope), cut = !r ? 0 : now - r.at > SITTING ? r.at : r.cut
    this.run('insert or replace into looked values(?,?,?)', scope, cut, now); return cut
  }
  unseen(): Unseen {
    const out: Unseen = { follow: 0, niches: {} }
    for (const r of this.all(`select s.scope, count(*) n from spotted s join video v on v.id=s.video left join looked l on l.scope = case when s.scope like 'moc:%' then '${FOLLOWS}' else s.scope end where (s.scope like 'moc:%' or s.scope like 'ngach:%') and s.first > coalesce(l.at, 0) group by s.scope`))
      if (r.scope.startsWith('moc:')) out.follow += r.n; else out.niches[+r.scope.slice(6)] = r.n
    return out
  }

  addItem(niche: number, kind: ItemKind, ref: string) { this.run('insert or ignore into item values(?,?,?)', niche, kind, ref) }
  /** Lưu nhiều mục một lúc. back chỉ bỏ những mục vừa thêm, mục có sẵn từ trước thì còn nguyên. */
  addItems(niche: number, kind: ItemKind, refs: string[]): { added: number; back(): void } {
    const fresh = [...new Set(refs)].filter(r => !this.get('select 1 from item where niche=? and kind=? and ref=?', niche, kind, r))
    this.whole(() => { for (const r of fresh) this.addItem(niche, kind, r) })
    return { added: fresh.length, back: () => this.whole(() => { for (const r of fresh) this.run('delete from item where niche=? and kind=? and ref=?', niche, kind, r); this.dropOrphans() }) }
  }
  /** Gọi hàm trả về để hoàn tác. Mốc báo và số cũ của mẫu cũng về theo. */
  removeItem(niche: number, kind: ItemKind, ref: string): () => void {
    const back = this.erase([['item', 'niche=? and kind=? and ref=?', niche, kind, ref], ['alert', 'kind=? and ref=?', kind, ref], ['prev', 'kind=? and ref=?', kind, ref]],
      () => { this.run('delete from item where niche=? and kind=? and ref=?', niche, kind, ref); this.dropOrphans() })
    return () => { if (!this.niche(niche)) throw new AppError('notfound', tr('Ngách này đã bị xóa.')); back() }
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
  /** Video, kênh đang nằm ở những ngách nào. Khóa là loại và mã, ví dụ video:abc. */
  saved(): Record<string, string[]> {
    const out: Record<string, string[]> = {}
    for (const r of this.all("select i.kind, i.ref, json_extract(n.json, '$.name') name from item i join niche n on n.id=i.niche order by i.rowid")) (out[`${r.kind}:${r.ref}`] ??= []).push(r.name)
    return out
  }
  /** Video người dùng đã mở xem. Đây là dấu của người dùng, không phải số liệu YouTube. */
  seen(): string[] { return this.all('select video from seen order by video').map(r => r.video as string) }
  see(video: string, on: boolean, now: number) { if (on) this.run('insert or replace into seen values(?,?)', video, now); else this.run('delete from seen where video=?', video) }
  recents(): Recent[] { return this.all('select json, at from recent order by at desc').map(r => ({ query: JSON.parse(r.json), at: r.at })) }
  putRecent(q: Query, now: number) {
    this.run('insert or replace into recent values(?,?,?)', queryKey(q), JSON.stringify(q), now)
    this.run('delete from recent where key not in (select key from recent order by at desc limit ?)', RECENTS)
  }
  dropRecent(q: Query) { this.run('delete from recent where key=?', queryKey(q)) }
  /** Mục cần cập nhật hằng ngày: thuộc một ngách chưa bỏ, hoặc là video mẫu của ý tưởng chưa đăng. */
  watched(kind: ItemKind): string[] {
    const live = new Set(this.niches().filter(n => n.status !== 'bo').map(n => n.id))
    const ideas = kind === 'video' ? this.ideas().filter(i => i.stage !== 'dang').flatMap(i => i.refs) : []
    return [...new Set([...this.all('select niche, ref from item where kind=?', kind).filter(r => live.has(r.niche)).map(r => r.ref as string), ...ideas])]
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

  keywords(): Keyword[] { return this.all('select id, text, country, at, bo from keyword order by id desc').map(({ bo, ...k }) => ({ ...k, ...(bo && { set: bo }) }) as Keyword) }
  /** Trả về false nếu từ khóa này đã có ở cùng nước. */
  addKeyword(text: string, country: string, at: number, set = ''): boolean {
    const k = text.toLowerCase()
    if (this.keywords().some(x => x.country === country && x.text.toLowerCase() === k)) return false
    this.run('insert into keyword(text,country,at,bo) values(?,?,?,?)', text, country, at, set); return true
  }
  /** Xóa rồi trả về hàm lấy lại đúng những từ đó. */
  deleteKeywords(ids: number[]): () => void { const mine = new Set(ids), was = this.keywords().filter(k => mine.has(k.id)); for (const k of was) this.run('delete from keyword where id=?', k.id); return () => { for (const k of was) this.run('insert or ignore into keyword(id,text,country,at,bo) values(?,?,?,?,?)', k.id, k.text, k.country, k.at, k.set ?? '') } }
  /** Xếp các từ đã lưu vào bộ. Tên rỗng: bỏ ra khỏi bộ. Trả về hàm xếp lại như cũ. */
  putSets(sets: { name: string; ids: number[] }[]): () => void { const was = this.keywords(), put = (id: number, name: string) => this.run('update keyword set bo=? where id=?', name, id); for (const s of sets) for (const id of s.ids) put(id, s.name); return () => { for (const k of was) put(k.id, k.set ?? '') } }

  follows(): string[] { return this.all('select channel from follow order by at desc, rowid desc').map(r => r.channel as string) }
  follow(channel: string, at: number) { this.run('insert or ignore into follow values(?,?)', channel, at) }
  followedAt(channel: string): number { return (this.get('select at from follow where channel=?', channel)?.at as number) ?? 0 }
  unfollow(channel: string) { this.run('delete from follow where channel=?', channel); this.forget(channelScope(channel)); this.forget(hitScope(channel)); const w = this.watch(); if (w.care[channel]) this.setSetting('theodoi', JSON.stringify(putCare(w, channel, { pin: false, off: false }))) } // theo dõi lại thì bắt đầu như kênh mới

  private rows<T extends { id: number }>(table: 'queue' | 'idea' | 'talk'): T[] { return this.all(`select id, json from ${table} order by id`).map(r => ({ ...JSON.parse(r.json), id: r.id }) as T) }
  private write<T extends { id: number }>(table: 'queue' | 'idea' | 'talk', x: T) { const { id, ...rest } = x; this.run(`update ${table} set json=? where id=?`, JSON.stringify(rest), id) }
  /** Theo thứ tự sẽ quét. */
  queue(): QueueItem[] { return this.rows<QueueItem>('queue').sort((a, b) => (a.pos ?? a.id) - (b.pos ?? b.id)) }
  addQueue(query: Query, at: number, extra: Extra = {}): number { const x: Omit<QueueItem, 'id'> = { query, state: 'cho', note: '', count: null, at, doneAt: null, ...extra }; return Number(this.run('insert into queue(json) values(?)', JSON.stringify(x)).lastInsertRowid) }
  /** Ghi đè nhiều mục một lúc, mục đã xóa thì thêm lại đúng chỗ cũ. */
  putQueue(list: QueueItem[]) { const put = this.db.prepare('insert or replace into queue(id, json) values(?,?)'); this.whole(() => { for (const { id, ...x } of list) put.run(id, JSON.stringify(x)) }) }
  setQueue(id: number, p: Partial<QueueItem>) { const x = this.queue().find(i => i.id === id); if (x) this.write('queue', { ...x, ...p, id }) }
  deleteQueue(id: number) { this.run('delete from queue where id=?', id) }

  // Các cuộc trò chuyện với AI, mới nhất đứng đầu. App để ở kho lựa chọn (prefs.db) chứ không theo kho YouTube, để hỏi cách lấy key rồi thêm key xong thì cuộc trò chuyện vẫn còn. Tệp đính kèm nằm ở bảng riêng để đọc danh sách không phải đọc cả tệp.
  talks(): Talk[] { return this.rows<Talk>('talk').sort((a, b) => b.at - a.at) }
  talk(id: number): Talk | null { const r = this.get('select json from talk where id=?', id); return r ? { ...JSON.parse(r.json), id } : null }
  addTalk(title: string, at: number): Talk { const x = { title, at, list: [] }; return { id: Number(this.run('insert into talk(json) values(?)', JSON.stringify(x)).lastInsertRowid), ...x } }
  saveTalk(x: Talk) { this.write('talk', x) }
  deleteTalk(id: number): () => void { return this.erase([['talk', 'id=?', id], ['talk_file', 'talk=?', id]], () => { this.run('delete from talk where id=?', id); this.run('delete from talk_file where talk=?', id) }) }
  addTalkFile(talk: number, name: string, kind: Att['kind'], mime: string, data: Uint8Array): Att { return { id: Number(this.run('insert into talk_file(talk,name,kind,mime,data) values(?,?,?,?,?)', talk, name, kind, mime, data).lastInsertRowid), name, kind, size: data.length } }
  talkFile(id: number): { talk: number; name: string; kind: Att['kind']; mime: string; data: Uint8Array } | null { const r = this.get('select talk, name, kind, mime, data from talk_file where id=?', id); return r ? r as any : null }
  ideas(): Idea[] { return this.rows<Idea>('idea').sort((a, b) => b.updatedAt - a.updatedAt) }
  addIdea(x: Omit<Idea, 'id'>): Idea { return { ...x, id: Number(this.run('insert into idea(json) values(?)', JSON.stringify(x)).lastInsertRowid) } }
  saveIdea(x: Idea) { this.write('idea', x) }
  deleteIdea(id: number): () => void { return this.erase([['idea', 'id=?', id]], () => { this.run('delete from idea where id=?', id) }) }

  /** Kịch bản do người dùng dán vào nên không theo hạn 30 ngày của dữ liệu YouTube. */
  script(video: string): Script | null { const r = this.get('select json, at, sec, model from script left join script_until using(video) left join script_by using(video) where video=?', video); return r ? { lines: JSON.parse(r.json), at: r.at, ...(r.sec !== null && { until: r.sec }), ...(r.model !== null && { by: r.model }) } : null }
  putScript(video: string, s: Script) { this.run('insert or replace into script values(?,?,?)', video, JSON.stringify(s.lines), s.at); this.run('delete from script_until where video=?', video); if (s.until !== undefined) this.run('insert into script_until values(?,?)', video, s.until); this.run('delete from script_by where video=?', video); if (s.by) this.run('insert into script_by values(?,?)', video, s.by) }
  dropScript(video: string) { for (const t of ['script', 'script_until', 'script_by', 'telling', 'points', 'chats', 'vai']) this.run(`delete from ${t} where video=?`, video) }
  /** Cách kể của một video, do AI phân tích từ kịch bản. */
  telling(video: string): Telling | null { const r = this.get('select json from telling where video=?', video); return r ? JSON.parse(r.json) : null }
  putTelling(video: string, t: Telling) { this.run('insert or replace into telling values(?,?)', video, JSON.stringify(t)) }
  tellings(): [string, Telling][] { return this.all('select * from telling order by video').map(r => [r.video, JSON.parse(r.json)]) }
  scripts(): Saved[] { return this.all('select * from script left join script_until using(video) left join script_by using(video) order by at, video').map(r => ({ video: r.video, at: r.at, lines: JSON.parse(r.json), ...(r.sec !== null && { until: r.sec }), ...(r.model !== null && { by: r.model }) })) }
  /** Ý chính AI đã rút ra, chưa có thì là null. */
  /** Ai nói câu nào trong video, và giọng bạn chọn cho từng người. Kịch bản đã đổi thì coi như chưa có. */
  cast(video: string): Cast | null { const r = this.get('select json from vai where video=?', video); return r ? cleanCast(JSON.parse(r.json), this.script(video)?.lines.length ?? 0) : null }
  putCast(video: string, c: Cast) { this.run('insert or replace into vai values(?,?)', video, JSON.stringify(c)) }
  points(video: string): Point[] | null { const r = this.get('select json from points where video=?', video); return r ? JSON.parse(r.json) : null }
  putPoints(video: string, l: Point[]) { this.run('insert or replace into points values(?,?)', video, JSON.stringify(l)) }
  allPoints(): [string, Point[]][] { return this.all('select * from points order by video').map(r => [r.video, JSON.parse(r.json)]) }
  /** Các câu đã hỏi AI về kịch bản của video này, cũ trước. */
  chats(video: string): Chat[] { const r = this.get('select json from chats where video=?', video); return r ? JSON.parse(r.json) : [] }
  putChats(video: string, l: Chat[]) { this.run('insert or replace into chats values(?,?)', video, JSON.stringify(l)) }
  allChats(): [string, Chat[]][] { return this.all('select * from chats order by video').map(r => [r.video, JSON.parse(r.json)]) }

  /** Mọi video dài còn trong máy, mỗi video một dòng, kèm các nước đã tìm thấy nó. Không gọi YouTube. */
  stock(minSeconds: number): Row[] {
    const where = new Map<string, string[]>()
    for (const r of this.all('select key, ids from search')) {
      let k: unknown; try { k = JSON.parse(r.key) } catch { continue }
      if (!Array.isArray(k)) continue
      const v = JSON.parse(r.ids), c = String(k[1])
      for (const id of (Array.isArray(v) ? v : v.ids) as string[]) { const l = where.get(id); if (!l) where.set(id, [c]); else if (!l.includes(c)) l.push(c) }
    }
    const channels = new Map(this.all('select id, json from channel').map(r => [r.id as string, JSON.parse(r.json) as Channel]))
    return this.all('select json from video').map(r => JSON.parse(r.json) as Video).filter(v => v.durationSec >= minSeconds)
      .map(video => { const countries = (where.get(video.id) ?? []).filter(c => c !== ANY); return { country: countries[0] ?? '', countries, video, channel: channels.get(video.channelId) ?? null } })
  }

  /** Thẻ của mọi video còn trong máy, mỗi thẻ một lần, video lấy gần nhất đứng trước. */
  tags(): string[] { return [...new Set(this.all("select value from video, json_each(video.json, '$.tags') order by video.at desc").map(r => String(r.value)))] }

  imports(): Imported[] { return this.all('select * from imported order by id desc').map(r => ({ ...JSON.parse(r.json), id: r.id, name: r.name, source: r.source, at: r.at }) as Imported) }
  addImport(name: string, source: Source, t: Table, at: number): number { return Number(this.run('insert into imported(name,source,at,json) values(?,?,?,?)', name, source, at, JSON.stringify(t)).lastInsertRowid) }
  setImportSource(id: number, source: Source) { this.run('update imported set source=? where id=?', source, id) }
  deleteImport(id: number) { this.run('delete from imported where id=?', id) }

  /** Phần dùng cho sao lưu. */
  links(): [number, string, string][] { return this.all('select niche, kind, ref from item order by rowid').map(r => [r.niche, r.kind, r.ref]) }
  allAlerts(): Alert[] { return this.all('select * from alert order by id').map(r => ({ id: r.id, kind: r.kind, ref: r.ref, metric: r.metric, target: r.target, firedAt: r.fired })) }
  rawImports(): Shared['files'] { return this.all('select name, source, at, json from imported order by id').map(r => ({ name: r.name, source: r.source, at: r.at, json: r.json })) }
  /** Làm trọn vẹn hoặc không làm gì: hỏng giữa chừng thì dữ liệu cũ còn nguyên. */
  /** Làm trọn một chuỗi thay đổi, hỏng giữa chừng thì coi như chưa làm gì. Không lồng nhau được. */
  whole(f: () => void) { this.db.exec('begin immediate'); try { f(); this.db.exec('commit') } catch (e) { this.db.exec('rollback'); throw e } }
  /** Thay toàn bộ nội dung người dùng tự làm. Dữ liệu YouTube đang có không bị đụng tới, trừ số cũ để so. */
  replaceOwn(o: Own, now: number) {
    this.whole(() => {
      for (const t of ['item', 'niche', 'alert', 'prev', 'keyword', 'follow', 'queue', 'idea', 'spotted', 'looked']) this.run(`delete from ${t}`)
      for (const { id, ...n } of o.niches) this.run('insert or ignore into niche(id, json) values(?,?)', id, JSON.stringify(n))
      for (const i of o.items) this.addItem(i[0], i[1] as ItemKind, i[2])
      for (const a of o.alerts) this.run('insert into alert(kind,ref,metric,target,fired) values(?,?,?,?,?)', a.kind, a.ref, a.metric, a.target, a.firedAt)
      this.dropOrphans()
      for (const k of o.keywords) this.addKeyword(k.text, k.country, k.at, k.set)
      o.follows.forEach((c, i) => this.follow(c, now - o.follows.length + i)) // tính như vừa theo dõi, để video cũ không thành video mới
      for (const q of o.queue) { const { group, every, after, mean, ...query } = q as Query & Extra; this.addQueue(query, now, cleanExtra({ group, every, after, mean }, now)) }
      for (const { id, ...x } of o.ideas) this.run('insert or ignore into idea(id, json) values(?,?)', id, JSON.stringify(x))
      if (o.notes) this.setSetting('kenhghi', JSON.stringify(o.notes)); if (o.heard) this.setSetting('kenhnoi', JSON.stringify(o.heard)); if (o.watch) this.setSetting('theodoi', JSON.stringify(o.watch)); if (o.molds) this.setSetting('khuon', JSON.stringify(o.molds))
      if (o.tellings) { this.run('delete from telling'); for (const [video, t] of o.tellings) this.putTelling(video, t) }
      if (o.points) { this.run('delete from points'); for (const [video, l] of o.points) this.putPoints(video, l) }
      if (o.chats) { this.run('delete from chats'); for (const [video, l] of o.chats) this.putChats(video, l) }
      if (o.scripts) { for (const t of ['script', 'script_until', 'script_by']) this.run(`delete from ${t}`); for (const { video, ...s } of o.scripts) this.putScript(video, s) } // bản sao lưu cũ chưa có phần này thì giữ nguyên
    })
  }
  replaceShared(s: Shared) {
    this.whole(() => {
      this.run('delete from imported'); for (const f of s.files) this.run('insert into imported(name,source,at,json) values(?,?,?,?)', f.name, f.source, f.at, f.json)
      if (s.talks) { this.run('delete from talk'); this.run('delete from talk_file'); for (const { id, ...t } of s.talks) this.run('insert or ignore into talk(id, json) values(?,?)', id, JSON.stringify(t)) }
      // Bản sao lưu cũ chưa có lựa chọn cá nhân (canhan) thì giữ lựa chọn đang dùng.
      for (const k of ['filters', 'danhcho', 'dich', 'theme']) this.run('delete from setting where k=?', k)
      for (const [k, v] of Object.entries(s.settings)) this.setSetting(k, v)
    })
  }

  /** Các kênh vừa soi, mới nhất đứng trước. Chỉ nhớ mã kênh, số liệu đọc từ bảng channel; quá hạn 30 ngày thì kênh không hiện nữa. */
  peeks(): Channel[] { return this.peeked().map(i => this.channel(i)).filter(c => c !== null) }
  peek(id: string) { this.setSetting('vuasoi', JSON.stringify([id, ...this.peeked().filter(i => i !== id)].slice(0, PEEKS))) }
  dropPeek(id: string) { this.setSetting('vuasoi', JSON.stringify(this.peeked().filter(i => i !== id))) }
  private peeked(): string[] { return JSON.parse(this.setting('vuasoi') ?? '[]') }

  /** Lượt đọc Wikipedia là số mở, chỉ đổi mỗi tháng một lần nên giữ lại để đỡ phải hỏi lại. */
  wiki<T>(key: string, month: string): T | null { const r = this.get('select json from wiki where key=? and month=?', key, month); return r ? JSON.parse(r.json) : null }
  putWiki(key: string, month: string, v: unknown) { this.run('delete from wiki where month<>?', month); this.run('insert or replace into wiki values(?,?,?)', key, month, JSON.stringify(v)) }

  setting(k: string): string | null { return (this.get('select v from setting where k=?', k)?.v as string) ?? null }
  setSetting(k: string, v: string) { this.run('insert or replace into setting values(?,?)', k, v) }
}
