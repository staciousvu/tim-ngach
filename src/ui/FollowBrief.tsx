import { type ReactNode, useEffect, useState } from 'react'
import { type Brief, tale, topicWords, WINDOW } from '../core/follow.ts'
import type { Channel, Row } from '../core/types.ts'
import { agoText } from './ChanNumbers.tsx'
import { Peek } from './Cover.tsx'
import type { Asking } from './FollowAi.tsx'
import { QuickCard, Reel } from './Reel.tsx'
import { date, Dialog, fmt, Icon, type IconName, useApp } from './lib.tsx'
import { type Action, Menu } from './Menu.tsx'
import { Perch } from './Perch.tsx'
import { rowActions, VideoCard } from './Results.tsx'
import { Said } from './Verdict.tsx'
import { tr } from '../core/lang.ts'

type Part = 'moc' | 'detai' | 'ten' | 'im'
/** Các việc làm tiếp từ điểm tin, trang giữ để mọi chỗ dùng chung. */
export interface Acts { /** on false: bỏ dấu. */ done(ids: string[], on?: boolean): void; has(id: string): boolean; ask(x: Asking): void; topic(r: Row): void; pause(c: Channel): void; drop(c: Channel): void }
/** Việc làm tiếp với một video, đứng trên các việc chung của mọi danh sách video. */
export function useNext(a: Acts) {
  const app = useApp()
  return (r: Row): Action[] => [a.has(r.video.id) ? { icon: 'hoantac', text: tr('Bỏ dấu đã xử lý'), run: () => a.done([r.video.id], false) } : { icon: 'check', text: tr('Đánh dấu đã xử lý'), run: () => a.done([r.video.id]) }, { icon: 'ai', text: tr('Tóm tắt, có nên làm không'), run: () => a.ask({ job: 'tom', rows: [r], picked: [r.video.id] }) }, { icon: 'thuanh', text: tr('Đặt cạnh ảnh bìa của bạn'), run: () => app.tryThumb('', [r]) }, { icon: 'doben', text: tr('Kiểm tra đề tài'), run: () => a.topic(r) }]
}
/** Điểm tin ở đầu trang: bốn ô đếm, bấm ô nào thì phần đó mở ra ngay bên dưới. */
export function BriefBoard({ b, act, children }: { b: Brief; act: Acts; children?: ReactNode }) {
  const app = useApp(), next = useNext(act), [part, setPart] = useState<Part | null>(null), [max, setMax] = useState(4), story = tale(b), fresh = b.hits.filter(h => h.fresh).length
  const size: Record<Part, number> = { moc: b.hits.length, detai: b.shared.length, ten: b.titles.length, im: b.quiet.length }, first = (['moc', 'detai', 'ten', 'im'] as const).find(k => size[k]) ?? null, now = part && size[part] ? part : first; useEffect(() => setMax(4), [now])
  const TILE: [Part, IconName, string, string][] = [['moc', 'co', tr('Video chạm mốc'), fresh ? tr`${fresh} video vừa chạm` : b.hits[0]?.row.video.title ?? tr('Chưa video nào tới mốc của kênh')], ['detai', 'nguoi', tr('Nhiều kênh cùng làm'), b.shared[0]?.text ?? tr('Chưa thấy đề tài nào trùng nhau')], ['ten', 'sua', tr('Đổi tiêu đề'), b.titles[0]?.row.video.channelTitle ?? tr('App báo khi kênh đổi tên video')], ['im', 'yen', tr`Im từ ${WINDOW} ngày`, b.quiet[0]?.channel.title ?? tr('Kênh nào cũng đang đăng đều')]]
  return <section className="fbrief" aria-label={tr('Điểm tin')}><div className="part-head"><h2>{tr('Điểm tin')}</h2><p className="source-note">{tr`Trong ${WINDOW} ngày qua, so với mốc view của từng kênh.`}</p>{children}</div>
    {story && <p className="ftale" data-cat={app.boot.prefs.cat || undefined}><Icon n={app.boot.prefs.cat ? 'loa' : 'info'} /><span>{app.boot.prefs.cat ? tr`Mèo kể: ${story}` : story}</span><Perch id={`theodoi|${story}`} /></p>}
    <div className="ftiles" role="group" aria-label={tr('Chọn phần tin')}>{TILE.map(([k, icon, name, note]) => <button key={k} type="button" aria-pressed={now === k} disabled={!size[k]} onClick={() => setPart(k)}><span><Icon n={icon} />{name}</span><b>{fmt(size[k])}</b><small title={note}>{note}</small></button>)}</div>
    {now === 'moc' && <><ul className="cards fhits">{b.hits.slice(0, max).map(h => <VideoCard key={h.row.video.id} r={{ ...h.row, fresh: h.fresh }} rows={b.hits.map(x => x.row)} noCountry note={<p className="fmark"><Icon n="co" />{tr`Qua mốc ${fmt(h.mark)} view của kênh`}</p>}
      buttons={<div className="rowacts"><button type="button" onClick={() => act.ask({ job: 'tom', rows: [h.row], picked: [h.row.video.id] })}><Icon n="ai" />{tr('Có nên làm?')}</button><button type="button" className="only" aria-label={tr`Đánh dấu đã xử lý: ${h.row.video.title}`} title={tr('Đánh dấu đã xử lý')} onClick={() => act.done([h.row.video.id])}><Icon n="check" /></button><Menu label={tr`Thao tác khác với ${h.row.video.title}`} items={[...next(h.row).slice(2), ...rowActions(app, h.row, false, b.hits.map(x => x.row))]} /></div>} />)}</ul>
      {b.hits.length > max && <button type="button" className="more" onClick={() => setMax(max + 8)}><Icon n="down" />{tr`Hiện thêm ${fmt(Math.min(8, b.hits.length - max))} video`}</button>}</>}
    {now === 'detai' && <ul className="flist">{b.shared.map(s => <li key={s.text}><div className="ftopic"><b>{s.text}</b><small>{tr`${s.channels} kênh, ${s.rows.length} video`}</small></div><div className="fpeeks">{s.rows.slice(0, 4).map(r => <div key={r.video.id}><Peek r={r} rows={s.rows} /><span><b title={r.video.title}>{r.video.title}</b><small>{tr`${r.video.channelTitle}, ${fmt(r.video.views)} view`}</small></span></div>)}</div>
      <div className="rowacts"><button type="button" onClick={() => act.ask({ job: 'so', rows: s.rows, picked: pair(s.rows) })}><Icon n="doi" />{tr('So hai kênh')}</button><button type="button" onClick={() => app.topic(s.text)}><Icon n="doben" />{tr('Độ bền chủ đề')}</button><button type="button" onClick={() => app.lands(s.text)}><Icon n="nuoc" />{tr('So nước')}</button><button type="button" onClick={() => app.idea(s.rows.map(r => r.video))}><Icon n="ytuong" />{tr('Lưu thành ý tưởng')}</button><button type="button" className="only" aria-label={tr`Đánh dấu đã xử lý: ${s.text}`} title={tr('Đánh dấu đã xử lý')} onClick={() => act.done(s.rows.map(r => r.video.id))}><Icon n="check" /></button></div></li>)}</ul>}
    {now === 'ten' && <ul className="flist frenamed">{b.titles.slice(0, 20).map(t => <li key={t.row.video.id}><Peek r={t.row} rows={b.titles.map(x => x.row)} /><dl><div><dt>{tr('Cũ')}</dt><dd>{t.old}</dd></div><div><dt>{tr('Mới')}</dt><dd><b>{t.now}</b></dd></div></dl><small>{tr`${t.row.video.channelTitle}, app thấy ngày ${date(new Date(t.at).toISOString())}`}{t.times > 1 && tr`, đã đổi ${t.times} lần`}</small>
      <div className="rowacts"><button type="button" onClick={() => app.idea(t.row.video)}><Icon n="ytuong" />{tr('Lưu thành ý tưởng')}</button><button type="button" className="only" aria-label={tr`Đánh dấu đã xử lý: ${t.now}`} title={tr('Đánh dấu đã xử lý')} onClick={() => act.done([t.row.video.id])}><Icon n="check" /></button><Menu label={tr`Thao tác khác với ${t.now}`} items={[...next(t.row).slice(1), ...rowActions(app, t.row, false, b.titles.map(x => x.row))]} /></div></li>)}</ul>}
    {now === 'im' && <ul className="flist fquiet">{b.quiet.map(({ channel: c, last, days }) => <li key={c.id}>{c.thumb ? <img className="ava" src={c.thumb} alt="" loading="lazy" /> : <span className="noimg ava" />}<div><button type="button" className="title asbtn" title={tr('Soi kênh này')} onClick={() => app.openChannel(c.id)}>{c.title}</button><small>{tr`Im ${days} ngày, video gần nhất ${agoText(last)}`}</small></div><Said id={c.id} />
      <div className="rowacts"><button type="button" onClick={() => act.pause(c)}><Icon n="pause" />{tr('Tạm ngưng')}</button><button type="button" onClick={() => act.drop(c)}><Icon n="del" />{tr('Bỏ theo dõi')}</button></div></li>)}</ul>}
    {!now && <p className="empty">{tr('Chưa có gì đáng báo. Hạ mốc view ở thẻ kênh để thấy nhiều video hơn, hoặc bấm Cập nhật.')}</p>}</section>
}
/** Hai video đầu tiên của hai kênh khác nhau. */
const pair = (rows: Row[]) => { const a = rows[0]!, b = rows.find(r => r.video.channelId !== a.video.channelId); return [a, b].flatMap(r => r ? [r.video.id] : []) }
/** Chọn chữ để đem đi kiểm tra: đề tài có bền không, nước nào quan tâm. */
export function TopicCheck({ r, onClose }: { r: Row; onClose(): void }) {
  const app = useApp(), words = topicWords(r.video), [text, setText] = useState(words[0] ?? ''), go = (f: (t: string) => void) => { const t = text.trim(); if (t) { onClose(); f(t) } }
  return <Dialog title={tr('Kiểm tra đề tài')} wide onClose={onClose}><div className="fcheck"><p className="muted">{r.video.title}</p><label className="block">{tr('Chủ đề cần kiểm tra')}<input autoFocus value={text} maxLength={100} placeholder={tr('Gõ tên người, nơi hoặc sự kiện')} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') go(app.topic) }} /></label>
    {words.length > 1 && <div className="chips">{words.map(w => <button key={w} type="button" aria-pressed={w === text} onClick={() => setText(w)}>{w}</button>)}</div>}
    <ul className="fways">{([['doben', tr('Độ bền chủ đề'), tr('Người ta còn đọc về nó sau nhiều năm không, theo Wikipedia.'), app.topic], ['nuoc', tr('So nước'), tr('Nước nào quan tâm và có người xem đủ đông.'), app.lands], ['tim', tr('Tìm video cùng đề tài'), tr('Đưa vào ô tìm ở Tìm ngách, bạn chọn nước rồi quét.'), (t: string) => app.fillSearch(t, '')]] as [IconName, string, string, (t: string) => void][]).map(([icon, name, note, f]) => <li key={icon}><button type="button" disabled={!text.trim()} onClick={() => go(f)}><Icon n={icon} /><span><b>{name}</b><small>{note}</small></span><Icon n="right" /></button></li>)}</ul>
    <div className="acts"><button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button></div></div></Dialog>
}
const reported = new Set<string>()
/** Bản rút gọn ở trang Dành cho bạn. Có video vừa chạm mốc thì mèo báo một lần. all: tổng số video chạm mốc. */
export function FollowDigest({ b }: { b: Brief & { all: number } }) {
  const app = useApp(), story = tale(b), fresh = b.hits.some(h => h.fresh), open = () => app.go('theodoi'); useEffect(() => { if (story && fresh && !reported.has(story)) { reported.add(story); app.mew(story) } }, [story, fresh])
  const lines: [IconName, string][] = [...(b.all ? [['co', tr`${b.all} video chạm mốc đang chờ xem`] as [IconName, string]] : []), ...b.shared.slice(0, 1).map((s): [IconName, string] => ['nguoi', tr`${s.channels} kênh cùng làm về "${s.text}"`]), ...b.titles.slice(0, 1).map((t): [IconName, string] => ['sua', tr`${t.row.video.channelTitle} đổi tên một video`]), ...b.quiet.slice(0, 1).map((q): [IconName, string] => ['yen', tr`${q.channel.title} im ${q.days} ngày`])]
  if (!lines.length) return null; const rows = b.hits.map(h => h.fresh ? { ...h.row, fresh: true } : h.row)
  return <section className="part" aria-label={tr('Điểm tin kênh theo dõi')}><div className="part-head"><h2>{tr('Điểm tin kênh theo dõi')}</h2><p className="source-note">{tr`Trong ${WINDOW} ngày qua, so với mốc view của từng kênh.`}</p><button type="button" className="soft" onClick={open}>{tr('Mở Kênh theo dõi')}<Icon n="right" /></button></div><div className="chips">{lines.map(([icon, text]) => <button key={icon} type="button" onClick={open}><Icon n={icon} />{text}</button>)}</div>{rows.length > 0 && <Reel label={tr('Video chạm mốc')}>{rows.map(r => <QuickCard key={r.video.id} r={r} rows={rows} />)}</Reel>}</section>
}
