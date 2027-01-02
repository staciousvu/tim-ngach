import { useEffect, useMemo, useRef, useState } from 'react'
import { brief, groupsOf, NONE, type Watch } from '../core/follow.ts'
import type { Channel, Feed, Row } from '../core/types.ts'
import { type Asking, FollowAsk } from './FollowAi.tsx'
import { type Acts, BriefBoard, TopicCheck, useNext } from './FollowBrief.tsx'
import { FollowHints, FollowList } from './FollowList.tsx'
import { call, dateTime, Dialog, fmt, Icon, type IconName, useAi, useApp, useVisible } from './lib.tsx'
import { Results } from './Results.tsx'
import { usual, Waiting } from './Waiting.tsx'
import { tr, trs } from '../core/lang.ts'

const DAY = 86_400_000
/** cho: chưa xử lý, moc: chạm mốc của kênh, moi: mới từ lần xem trước, xong: đã xử lý. */
type Show = 'cho' | 'moc' | 'moi' | 'xong'
export function Follow({ on }: { on: boolean }) {
  const app = useApp(), [feed, setFeed] = useState<Feed | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [link, setLink] = useState(''), [adding, setAdding] = useState(false), [watch, setWatch] = useState<Watch>(NONE)
  const [tab, setTab] = useState<'video' | 'kenh'>('video'), [days, setDays] = useState(30), [show, setShow] = useState<Show>('cho'), [niche, setNiche] = useState(''), [asking, setAsking] = useState<Asking | null>(null), [topic, setTopic] = useState<Row | null>(null), [hinting, setHinting] = useState(false), seen = useVisible(), turn = useRef(0), { name: who } = useAi()
  const ids = app.follows, key = ids.join(), last = useRef<{ key: string; at: number; changed: number } | null>(null)
  async function load(fresh = false) {
    // Tải lại ngầm thì không đổi gì trên trang, để menu đang mở không bị đóng.
    const t = ++turn.current, quiet = !fresh && last.current?.key === key; last.current = { key, at: Date.now(), changed: app.changed }; if (!quiet) setBusy(true); setError('')
    try { const f = await call<Feed>('feed', fresh, true); if (t === turn.current) setFeed(f); app.readUnseen() } catch (e) { if (t === turn.current) { setError((e as Error).message); last.current = null } }
    if (t === turn.current) setBusy(false)
  }
  const reread = () => app.run(async () => setWatch(await call<Watch>('watch')))
  useEffect(() => { if (on) void reread() }, [on, app.changed, key])
  useEffect(() => { if (on && seen && ids.length && (last.current?.key !== key || last.current.changed !== app.changed || Date.now() - last.current.at > DAY / 24)) void load() }, [on, seen, key, app.changed])
  const put = (cmd: string, args: unknown[], m: string, done: string, after?: () => void) => void app.run(async () => { const r = await call<{ watch: Watch; undo: number }>(cmd, ...args); setWatch(r.watch); after?.(); app.undo(m, r.undo, done, reread) })
  const act: Acts & { pin(c: Channel): void } = {
    has: id => id in watch.done, ask: setAsking, topic: setTopic, drop: c => app.follow(c.id, c.title),
    done: (l, yes = true) => put('watchDone', [l, yes], yes ? tr`Đã đánh dấu xử lý ${l.length} video.` : tr`Đã bỏ dấu xử lý của ${l.length} video.`, tr('Đã hoàn tác.')),
    pin: c => { const pin = !watch.care[c.id]?.pin; put('watchCare', [c.id, { pin }], pin ? tr`Đã ghim ${c.title}.` : tr`Đã bỏ ghim ${c.title}.`, tr('Đã hoàn tác.')) },
    // Theo dõi lại thì đọc video ngay, vì lúc tạm ngưng app không đọc kênh này.
    pause: c => { const off = !watch.care[c.id]?.off; put('watchCare', [c.id, { off }], off ? tr`Đã tạm ngưng ${c.title}.` : tr`Đã theo dõi lại ${c.title}.`, tr('Đã hoàn tác.'), () => void load()) },
  }, next = useNext(act)
  const mine = useMemo(() => new Set(ids.filter(i => !watch.care[i]?.off)), [key, watch]), all = useMemo(() => feed?.rows.filter(r => mine.has(r.video.channelId)) ?? [], [feed, mine]), channels = useMemo(() => feed?.channels.filter(c => mine.has(c.id)) ?? [], [feed, mine]), owners = useMemo(() => new Map(feed?.rows.map(r => [r.video.id, r.video.channelId]) ?? []), [feed])
  const told = useMemo(() => feed && brief({ rows: all, channels, notes: app.verdicts, watch, titles: feed.titles, since: feed.since, now: Date.now() }), [feed, all, channels, app.verdicts, watch]), groups = useMemo(() => groupsOf(channels, app.saved, owners, watch), [channels, app.saved, owners, watch])
  const group = groups.find(g => g.kind + g.name === niche), since = new Date(Date.now() - days * DAY).toISOString(), hits = useMemo(() => new Set(told?.hits.map(h => h.row.video.id)), [told])
  const lists = useMemo(() => { const here = group ? all.filter(r => group.ids.includes(r.video.channelId)) : all, open = here.filter(r => !(r.video.id in watch.done)); return { cho: open.filter(r => r.video.publishedAt >= since), moc: open.filter(r => hits.has(r.video.id)), moi: open.filter(r => r.fresh), xong: here.filter(r => r.video.id in watch.done) } satisfies Record<Show, Row[]> }, [all, group, watch, hits, days])
  const gone = feed?.gone.filter(i => mine.has(i)) ?? [], rows = lists[show], reading = useMemo(() => told ? [...new Map([...told.hits.map(h => h.row), ...lists.moi, ...[...lists.cho].sort((a, b) => a.video.publishedAt < b.video.publishedAt ? 1 : -1)].map(r => [r.video.id, r])).values()].slice(0, 30) : [], [told, lists])
  const add = () => { setAdding(true); void app.run(async () => { const r = await call<{ title: string; had: boolean; follows: string[] }>('followLink', link); app.setFollows(r.follows); setLink(''); app.toast(r.had ? tr`Bạn đang theo dõi ${r.title} rồi.` : tr`Đã theo dõi ${r.title}.`) }).then(() => setAdding(false)) }
  const CHIPS: [Show, IconName, string][] = [['cho', 'theodoi', tr('Chưa xử lý')], ['moc', 'co', tr('Chạm mốc')], ['moi', 'moi', tr('Mới')], ['xong', 'check', tr('Đã xử lý')]]
  return <><header className="head"><h1>{tr('Kênh theo dõi')}</h1><p>{tr('App đọc video mới của các kênh bạn chọn và chỉ ra cái đáng xem. Không dùng lượt tìm.')}</p></header>
    <div className="fadd"><form className="join wide" onSubmit={e => { e.preventDefault(); if (link.trim() && !adding) add() }}><input aria-label={tr('Link kênh cần theo dõi')} value={link} onChange={e => setLink(e.target.value)} placeholder={tr('Dán link kênh hoặc link một video của kênh')} /><button className="primary" disabled={!link.trim() || adding}><Icon n="add" />{adding ? tr('Đang thêm…') : tr('Theo dõi')}</button></form>{ids.length > 0 && <button type="button" onClick={() => setHinting(true)}><Icon n="ytuong" />{tr('Gợi ý kênh')}</button>}</div>
    {!ids.length ? <><div className="empty"><p>{tr('Bạn chưa theo dõi kênh nào.')}</p><p>{tr('Dán link ở trên, hoặc bấm dấu ba chấm cạnh một video hay kênh rồi chọn Theo dõi kênh này.')}</p><button onClick={() => app.go('kho')}><Icon n="kho" />{tr('Tìm kênh trong kho')}</button></div>{on && <FollowHints quiet />}</> : <>
      {(error || feed?.error) && <p className="warn">{error || tr`Chưa cập nhật xong: ${feed!.error}`}</p>}
      {gone.length > 0 && <p className="warn">{tr`${fmt(gone.length)} kênh không còn trên YouTube.`} <button className="text" onClick={() => app.run(async () => { let l = ids; for (const i of gone) l = await call<string[]>('follow', i, false); app.setFollows(l) })}>{tr('Bỏ theo dõi các kênh này')}</button></p>}
      {told && channels.length > 0 && <BriefBoard b={told} act={act}><div className="acts"><button type="button" disabled={reading.length < 2} title={who ? tr`Gửi lời nói của các video bạn chọn cho ${who}` : undefined} onClick={() => setAsking({ job: 'tin', rows: reading, picked: reading.filter(r => r.fresh || hits.has(r.video.id)).slice(0, 5).map(r => r.video.id) })}><Icon n="ai" />{tr('Viết bản tin')}</button><button type="button" disabled={busy} onClick={() => void load(true)}><Icon n="refresh" />{busy ? tr('Đang lấy…') : tr('Cập nhật')}</button></div></BriefBoard>}
      <div className="tabs" role="group" aria-label={tr('Phần xem')}><button aria-pressed={tab === 'video'} onClick={() => setTab('video')}>{trs('Video')}</button><button aria-pressed={tab === 'kenh'} onClick={() => setTab('kenh')}>{tr`Kênh đang theo dõi (${fmt(ids.length)})`}</button></div>
      {tab === 'video' && feed && <div className="bar fbar"><div className="chips" role="group" aria-label={tr('Chọn video')}>{CHIPS.map(([k, icon, name]) => <button key={k} type="button" aria-pressed={show === k} disabled={!lists[k].length && show !== k} onClick={() => setShow(k)}><Icon n={icon} />{name} <b>{fmt(lists[k].length)}</b></button>)}</div><span className="grow" />
        {groups.length > 1 && <label className="inline">{tr('Ngách')}<select value={group ? niche : ''} onChange={e => setNiche(e.target.value)}><option value="">{tr('Mọi kênh')}</option>{groups.map(g => <option key={g.kind + g.name} value={g.kind + g.name}>{g.kind === 'ngach' ? g.name : tr('Chưa xếp vào ngách nào')}</option>)}</select></label>}
        {show === 'cho' && <label className="inline">{tr('Đăng trong')}<select value={days} onChange={e => setDays(+e.target.value)}><option value={7}>{tr('7 ngày')}</option><option value={30}>{tr('30 ngày')}</option><option value={90}>{tr('90 ngày')}</option><option value={3650}>{tr('Mọi lúc')}</option></select></label>}</div>}
      {tab === 'video' && <p className="source-note">{tr`${app.boot.sample ? tr('Số liệu mẫu, không phải từ YouTube') : tr('Số liệu từ YouTube')}${feed?.fetchedAt ? tr`, lấy lúc ${dateTime(feed.fetchedAt)}` : ''}. App đọc tối đa 200 video gần nhất của mỗi kênh.`}{!!feed && tr` Mới: thấy sau ${feed.since ? tr`lần xem trước, ${dateTime(feed.since)}` : tr('khi bạn theo dõi kênh')}.`}</p>}
      {tab === 'kenh' ? <FollowList watch={watch} owners={owners} act={act} /> : !feed ? !error && <Waiting text={tr('Đang lấy dữ liệu…')} look={usual()} />
        : rows.length ? <Results key={show} rows={rows} noCountry videoOnly folded sortBy="published" more={r => next(r)} bulk={{ icon: show === 'xong' ? 'hoantac' : 'check', text: show === 'xong' ? tr('Bỏ dấu đã xử lý') : tr('Đánh dấu đã xử lý'), run: l => act.done(l, show !== 'xong') }} /> : busy ? <Waiting text={tr('Đang lấy dữ liệu…')} look={usual()} />
          : <p className="empty">{!channels.length ? tr('Mọi kênh đều đang tạm ngưng. Mở phần Kênh đang theo dõi để theo dõi lại.') : show === 'moc' ? tr('Chưa có video nào tới mốc của kênh. Hạ mốc ở phần Kênh đang theo dõi nếu muốn thấy nhiều hơn.') : show === 'moi' ? tr('Không còn video mới nào chờ xem.') : show === 'xong' ? tr('Bạn chưa đánh dấu xử lý video nào.') : lists.xong.length ? tr('Đã xử lý hết video trong khoảng ngày này. Chọn khoảng dài hơn để xem thêm.') : tr('Các kênh này chưa đăng video dài nào trong khoảng ngày đã chọn. Chọn khoảng dài hơn.')}</p>}</>}
    {hinting && <Dialog title={tr('Kênh nên theo dõi')} wide onClose={() => setHinting(false)}><FollowHints /><div className="acts"><button type="button" onClick={() => setHinting(false)}><Icon n="clear" />{tr('Đóng')}</button></div></Dialog>}
    {asking && <FollowAsk key={asking.job + asking.picked.join()} x={asking} done={act.done} topic={r => { setAsking(null); setTopic(r) }} onClose={() => setAsking(null)} />}
    {topic && <TopicCheck r={topic} onClose={() => setTopic(null)} />}</>
}
