import { useEffect, useRef, useState } from 'react'
import { minutesOf, progress, sections, whole } from '../core/draft.ts'
import { localDate } from '../core/ideas.ts'
import type { Idea, Niche, Stage, Video } from '../core/types.ts'
import { Peek } from './Cover.tsx'
import { call, date, Dialog, fmt, Icon, Link, useApp } from './lib.tsx'
import { Menu } from './Menu.tsx'
import { pickedText } from './Pick.tsx'
import { tr, trs } from '../core/lang.ts'

type Full = Idea & { videos: (Video | null)[] }
export const STAGES: [Stage, string][] = [['ytuong', 'Ý tưởng'], ['kichban', 'Kịch bản'], ['dung', 'Dựng'], ['dang', 'Đã đăng']]
const watch = (id: string) => `https://www.youtube.com/watch?v=${id}`
const watchId = (s = '') => /(?:v=|youtu\.be\/|\/live\/|\/embed\/)([\w-]{11})(?![\w-])/.exec(s)?.[1]
const begun = (i: Idea) => !!i.draft && (i.draft.parts.length > 0 || sections(i.draft).some(p => p.text.trim())), written = (i: Idea) => !!i.draft && sections(i.draft).some(p => p.text.trim())
/** Việc nên làm ở bước này, hiện ngay trên thẻ. */
function Tool({ i, open }: { i: Full; open(): void }) {
  const app = useApp(), { done, of } = progress(i.draft), write = i.stage === 'ytuong' || i.stage === 'kichban'
  if (i.stage === 'dang') return i.link && watchId(i.link) ? null : <button onClick={open}><Icon n="add" />{tr('Thêm link video')}</button>
  if (i.stage === 'dung' && !written(i)) return <button onClick={() => app.tryThumb(i.title)}><Icon n="thuanh" />{tr('Thử ảnh bìa')}</button>
  return <button onClick={() => app.write(i.id)}><Icon n={write ? 'sua' : 'kichban'} />{!write ? tr('Xem kịch bản') : begun(i) ? of ? tr`Viết tiếp, xong ${done}/${of} đoạn` : tr('Viết tiếp') : tr('Viết kịch bản')}</button>
}
/** first: ý tưởng cần mở ngay, khi đi tới từ trang Ngách đã lưu. */
export function Ideas({ first, onOpened }: { first: number | null; onOpened(): void }) {
  const app = useApp(), [list, setList] = useState<Full[] | null>(null), [niches, setNiches] = useState<Niche[]>([]), [name, setName] = useState(''), [id, setId] = useState<number | null>(first), [del, setDel] = useState<Full | null>(null), [over, setOver] = useState<Stage | null>(null), drag = useRef<number | null>(null)
  const load = () => app.run(async () => { setList(await call('ideas')); setNiches(await call('niches')) })
  useEffect(() => { void load() }, [app.changed, app.boot.sample])
  useEffect(() => { if (first === null) return; setId(first); onOpened() }, [first])
  const move = (x: number, stage: Stage) => { if (list?.find(i => i.id === x)?.stage === stage) return; setList(l => l!.map(i => i.id === x ? { ...i, stage } : i)); void app.run(() => call('patchIdea', x, { stage })).then(load) }
  const open = list?.find(i => i.id === id)
  return <><header className="head"><h1>{tr('Ý tưởng video')}</h1><p>{tr('Kéo thẻ sang cột kế tiếp khi xong một bước.')}</p></header>
    <form className="join wide" onSubmit={e => { e.preventDefault(); if (name.trim()) void app.run(async () => { await call('addIdea', { title: name }); setName(''); await load() }) }}><input aria-label={tr('Ý tưởng mới')} value={name} maxLength={200} onChange={e => setName(e.target.value)} placeholder={tr('Ví dụ: Vì sao La Mã sụp đổ, kể bằng bản đồ')} /><button className="primary" disabled={!name.trim()}><Icon n="add" />{tr('Thêm')}</button><button type="button" title={tr('Có chủ đề mà chưa biết làm video nào')} onClick={() => app.pitch({ topic: '' })}><Icon n="ytuong" />{tr('Gợi ý 10 video')}</button></form>
    {list && !list.length && <div className="empty"><p>{tr('Chưa có ý tưởng nào. Nhập ở trên, hoặc bấm dấu ba chấm cạnh một video rồi chọn Lưu thành ý tưởng.')}</p><p>{tr('Chưa biết bắt đầu từ đâu thì để app gợi ý chủ đề, rồi gợi ý 10 video cho chủ đề đó.')}</p><button className="primary" onClick={app.spark}><Icon n="ytuong" />{tr('Chưa biết làm gì')}</button></div>}
    {list && list.length > 0 && <div className="board">{STAGES.map(([k, t], n) => { const mine = list.filter(i => i.stage === k); return <section key={k} aria-label={trs(t, 'bước')} className={over === k ? 'over' : undefined} onDragOver={e => { if (drag.current !== null) { e.preventDefault(); setOver(k) } }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Element)) setOver(null) }} onDrop={e => { e.preventDefault(); setOver(null); if (drag.current !== null) move(drag.current, k); drag.current = null }}>
      <h2>{trs(t, 'bước')}<span>{mine.length || ''}</span></h2>
      <ul>{mine.map(i => { const v = i.videos.find(x => x?.thumb), niche = niches.find(x => x.id === i.niche); return <li key={i.id} draggable onDragStart={e => { drag.current = i.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', i.title) }} onDragEnd={() => { drag.current = null; setOver(null) }}>
        {v && <img src={v.thumb} alt="" loading="lazy" draggable={false} />}
        <button className="asbtn title" onClick={() => setId(i.id)}>{i.title}</button>
        <p>{[niche?.name, i.stage === 'dang' ? i.posted && tr`Đăng ngày ${date(i.posted)}` : i.refs.length > 0 && tr`${i.refs.length} video mẫu`].filter(Boolean).join(', ')}</p>
        <footer><Tool i={i} open={() => setId(i.id)} />
          <Menu label={tr`Thao tác với ${i.title}`} items={[{ icon: 'hoi' as const, text: tr('Hỏi AI'), run: () => app.ask(tr`Ý tưởng @${i.title} nên kể theo góc nào?`, { kind: 'ytuong', id: i.id, title: i.title }) }, ...(i.stage === 'dang' && watchId(i.link) ? [{ icon: 'open' as const, text: tr('Mở video đã đăng'), run: () => void call('openLink', watch(watchId(i.link)!)) }] : []), ...STAGES.map(([s, name], m) => ({ s, name, m })).filter(x => x.s !== k).map(x => ({ icon: (x.m > n ? 'right' : 'back') as 'right' | 'back', text: tr`Chuyển sang ${trs(x.name, 'bước')}`, run: () => move(i.id, x.s) })), { icon: 'del' as const, text: tr('Xóa ý tưởng'), run: () => setDel(i) }]} /></footer></li> })}</ul></section> })}</div>}
    {open && !app.covered && <Edit key={open.id} i={open} niches={niches} onSimilar={async v => { await load(); app.similar(v, '') }} onWrite={() => { setId(null); app.write(open.id) }} onClose={() => { setId(null); void load() }} onDelete={() => { setId(null); setDel(open) }} />}
    {del && <Dialog title={tr('Xóa ý tưởng này?')} onClose={() => setDel(null)}><p>{tr`Ghi chú và danh sách video mẫu của "${del.title}" sẽ bị xóa. Lỡ tay thì bấm Hoàn tác ngay sau đó.`}</p><div className="acts"><button autoFocus onClick={() => setDel(null)}><Icon n="back" />{tr('Giữ lại')}</button><button className="danger" onClick={() => app.run(async () => { const back = await call<number>('deleteIdea', del.id); setDel(null); app.undo(tr('Đã xóa ý tưởng.'), back, tr('Đã lấy lại ý tưởng.')); await load() })}><Icon n="del" />{tr('Xóa ý tưởng')}</button></div></Dialog>}</>
}
/** onSimilar: lưu xong mới mở trang khác, để khi quay lại hộp này mở ra với chữ mới nhất. */
function Edit({ i, niches, onSimilar, onWrite, onClose, onDelete }: { i: Full; niches: Niche[]; onWrite(): void; onSimilar(v: Video): Promise<void>; onClose(): void; onDelete(): void }) {
  const app = useApp(), [x, setX] = useState(i), [cut, setCut] = useState<{ ref: string; at: number } | null>(null), pending = useRef<Partial<Idea>>({}), timer = useRef(0)
  const flush = async () => { clearTimeout(timer.current); const p = pending.current; if (Object.keys(p).length) { pending.current = {}; await app.run(() => call('patchIdea', i.id, p)) } }
  useEffect(() => { const f = () => { void flush() }; window.addEventListener('blur', f); window.addEventListener('beforeunload', f); return () => { window.removeEventListener('blur', f); window.removeEventListener('beforeunload', f); void flush() } }, [])
  const alike = async (v: Video) => { await flush(); await onSimilar(v) }, shots = x.refs.flatMap(r => { const v = x.videos[i.refs.indexOf(r)]; return v ? [{ country: '', video: v, channel: null }] : [] })
  const patch = (p: Partial<Idea>) => { setX({ ...x, ...p }); Object.assign(pending.current, p); clearTimeout(timer.current); timer.current = window.setTimeout(flush, 400) }
  return <Dialog title={tr('Ý tưởng')} wide onClose={async () => { await flush(); onClose() }}>
    <label className="block">{tr('Tên')}<input value={x.title} maxLength={200} onChange={e => patch({ title: e.target.value })} /></label>
    <div className="filters"><label>{tr('Bước')}<select value={x.stage} onChange={e => { const stage = e.target.value as Stage; patch({ stage, ...(stage === 'dang' && !x.posted && { posted: localDate(Date.now()) }) }) }}>{STAGES.map(([k, t]) => <option key={k} value={k}>{trs(t, 'bước')}</option>)}</select></label>
      <label className="grow">{tr('Ngách')}<select value={niches.some(n => n.id === x.niche) ? x.niche! : ''} onChange={e => patch({ niche: e.target.value ? +e.target.value : null })}><option value="">{tr('Chưa gắn ngách')}</option>{niches.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}</select></label></div>
    {x.stage !== 'dang' && <Craft x={x} write={async () => { await flush(); onWrite() }} thumb={async () => { await flush(); app.tryThumb(x.title) }} />}
    {x.stage === 'dang' && <div className="filters"><label className="grow">{tr('Link video đã đăng')}<input value={x.link ?? ''} maxLength={300} onChange={e => patch({ link: e.target.value })} placeholder="youtube.com/watch?v=…" /></label><label>{tr('Ngày đăng')}<input type="date" value={x.posted ?? ''} onChange={e => patch({ posted: e.target.value })} /></label></div>}
    {x.stage === 'dang' && x.link && !watchId(x.link) && <p className="muted">{tr('Link này chưa đúng dạng link một video YouTube.')}</p>}
    <label className="block">{tr('Dàn ý và ghi chú')}<textarea rows={7} value={x.notes} onChange={e => patch({ notes: e.target.value })} placeholder={tr('Góc kể, đoạn mở đầu, nguồn tư liệu cần tìm…')} /></label>
    <div className="block"><h3>{tr('Video mẫu')}</h3>{x.refs.length ? <ul className="refs">{x.refs.map((r, n) => { const v = x.videos[i.refs.indexOf(r)]; return <li key={r}>{v ? <Peek r={{ country: '', video: v, channel: null }} rows={shots} similar={alike} /> : <span className="noimg" />}<div><Link href={watch(r)} className="title">{v?.title ?? tr('Mở video trên YouTube')}</Link><p className="muted">{v ? tr`${v.channelTitle}, ${fmt(v.views)} view, ${app.boot.sample ? tr('số liệu mẫu') : tr('theo YouTube')} ngày ${date(v.fetchedAt)}` : tr('Số liệu quá 30 ngày nên đã xóa.')}</p></div><button onClick={() => { setCut({ ref: r, at: n }); patch({ refs: x.refs.filter((_, m) => m !== n) }) }}><Icon n="clear" />{tr('Bỏ mẫu')}</button>{v && <Menu label={tr`Thao tác khác với ${v.title}`} items={[{ icon: 'play', text: tr('Xem video'), run: () => app.cover({ country: '', video: v, channel: null }, shots, { film: true, similar: alike }) }, { icon: 'tim', text: tr('Tìm video tương tự'), run: () => alike(v) }, { icon: 'binhluan', text: tr('Đọc bình luận'), run: () => app.comments(v) }, { icon: 'kichban', text: tr('Lấy kịch bản'), run: () => app.script(v) }]} />}</li> })}</ul>
      : <p className="muted">{tr('Chưa có. Bấm dấu ba chấm cạnh một video rồi chọn Lưu thành ý tưởng để thêm.')}</p>}
      {cut && <p className="muted cut" role="status">{tr('Đã bỏ mẫu.')} <button className="text" onClick={() => { patch({ refs: x.refs.toSpliced(cut.at, 0, cut.ref) }); setCut(null) }}>{tr('Hoàn tác')}</button></p>}</div>
    <div className="acts"><button onClick={async () => { await flush(); onDelete() }}><Icon n="del" />{tr('Xóa')}</button><button onClick={async () => { await flush(); app.ask(tr`Ý tưởng @${x.title} nên kể theo góc nào?`, { kind: 'ytuong', id: i.id, title: x.title }) }}><Icon n="hoi" />{tr('Hỏi AI')}</button>{x.stage !== 'dung' && <button onClick={async () => { await flush(); app.tryThumb(x.title) }}><Icon n="thuanh" />{tr('Thử ảnh bìa')}</button>}<button className={x.stage === 'dang' ? 'primary' : undefined} onClick={async () => { await flush(); onClose() }}><Icon n="check" />{tr('Xong')}</button></div></Dialog>
}
/** Công cụ của bước đang đứng: viết kịch bản, hoặc những thứ cần khi dựng. */
function Craft({ x, write, thumb }: { x: Full; write(): void; thumb(): void }) {
  const app = useApp(), d = x.draft, { done, of } = progress(d), long = d && minutesOf(whole(d, x.title), d.lang), has = written(x), build = x.stage === 'dung'
  const copy = () => navigator.clipboard.writeText(whole(d!, x.title)).then(() => app.toast(tr('Đã sao chép kịch bản.')), () => app.toast(tr('Không sao chép được. Bấm vào app rồi thử lại.'), true))
  return <section className="craft" aria-label={build ? tr('Dựng video') : trs('Kịch bản', 'bước')}><div><h3>{build ? tr('Dựng video') : trs('Kịch bản', 'bước')}</h3><p className="muted">{begun(x) ? [of > 0 && tr`Đã viết ${done} trong ${of} đoạn`, !!long && tr`đọc khoảng ${long} phút`].filter(Boolean).join(', ') || tr('Mới có đoạn mở đầu.') : tr('Chọn góc kể, app lập dàn ý và viết từng đoạn cho bạn duyệt.')}</p></div>
    {build && has && <button onClick={() => void copy()}><Icon n="chep" />{tr('Sao chép kịch bản')}</button>}{build && <button onClick={thumb}><Icon n="thuanh" />{tr('Thử ảnh bìa')}</button>}<button className={build ? undefined : 'primary'} onClick={write}><Icon n={build && has ? 'kichban' : 'sua'} />{build && has ? tr('Xem kịch bản') : begun(x) ? tr('Viết tiếp') : tr('Viết kịch bản')}</button></section>
}
/** Lưu một video mẫu vào ý tưởng mới hoặc ý tưởng đang có. */
export function IdeaDialog({ videos, saved, onClose }: { videos: Pick<Video, 'id' | 'title'>[]; saved?(): void; onClose(): void }) {
  const app = useApp(), [list, setList] = useState<Idea[] | null>(null), [pick, setPick] = useState('moi'), [name, setName] = useState(''), refs = videos.map(v => v.id)
  useEffect(() => { void app.run(async () => setList((await call<Idea[]>('ideas')).filter(i => i.stage !== 'dang'))) }, [])
  const ok = () => app.run(async () => { const { title, undo = 0 } = pick === 'moi' ? await call<Idea & { undo?: number }>('addIdea', { title: name, refs }) : await call<{ title: string; undo: number }>('addIdeaRefs', +pick, refs); app.reload(true); saved?.(); app.undo(tr`Đã lưu vào ý tưởng "${title}".`, undo, tr`Đã bỏ phần vừa lưu khỏi "${title}".`); onClose() })
  return <Dialog title={tr('Lưu thành ý tưởng')} onClose={onClose}><p className="muted">{videos.length === 1 ? tr`Video mẫu: ${videos[0]!.title}` : pickedText('video', videos.length)}</p>{list && <form onSubmit={e => { e.preventDefault(); if (pick !== 'moi' || name.trim()) void ok() }}>
    {list.length > 0 && <label className="block">{tr('Lưu vào')}<select value={pick} onChange={e => setPick(e.target.value)}><option value="moi">{tr('Ý tưởng mới')}</option>{list.map(i => <option key={i.id} value={i.id}>{i.title}</option>)}</select></label>}
    {pick === 'moi' && <label className="block">{tr('Tên ý tưởng của bạn')}<input autoFocus value={name} maxLength={200} onChange={e => setName(e.target.value)} placeholder={tr('Bạn sẽ kể chuyện này theo góc nào?')} /></label>}
    <div className="acts"><button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button><button className="primary" disabled={pick === 'moi' && !name.trim()}><Icon n="save" />{tr('Lưu')}</button></div></form>}</Dialog>
}
