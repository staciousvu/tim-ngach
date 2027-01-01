import { type ReactNode, useEffect, useRef, useState } from 'react'
import { type Advised, type Bulletin, type DayAnswer, type DayAsk, type DayJob, type Meaning, type Pitch, todayKey } from '../core/todayai.ts'
import { AskButton, AskState, useAsking } from './Asking.tsx'
import { call, Dialog, Icon, useAi, useApp } from './lib.tsx'
import { Blank } from './Split.tsx'
import { tr } from '../core/lang.ts'

const LONG: Record<DayJob, number> = { chude: 450, hoi: 1100, diemtin: 1500, nghia: 900 }
/** Một câu hỏi AI ở trang Dành cho bạn. Hỏi rồi trong ngày thì main trả lại câu cũ, again là hỏi lại từ đầu. */
export const useDay = <T extends DayAnswer>(job: DayJob, slot: string = job) => useAsking<{ x: DayAsk; again?: boolean }, T>(`ngay:${slot}`, { memo: `homnay-${job}`, long: LONG[job], key: q => todayKey(job, q.x), cmd: 'todayAsk', args: q => [job, q.x, q.again === true] })
/** Nói rõ sẽ gửi gì cho AI. */
export function useSends() { const { name } = useAi(), own = useApp().boot.prefs.me.read; return own ? tr`Gửi cho ${name ?? 'AI'} phần Về bạn, tên ngách, tên ý tưởng và từ đang lên. Không gửi số liệu YouTube.` : tr`Gửi cho ${name ?? 'AI'} phần Về bạn và từ đang lên. Không gửi số liệu YouTube.` }

/** Lưu một ý thành ý tưởng video, hoặc lưu rồi mở luôn trang Viết kịch bản. Bấm hai lần thì vẫn là một ý tưởng. */
export function useKeep(saved?: () => void) {
  const app = useApp(), made = useRef(new Map<string, number>()), [, draw] = useState(0)
  const keep = async (p: Pitch & { angle?: string }): Promise<number | undefined> => {
    const had = made.current.get(p.title); if (had) return had
    const r = await app.run(() => call<{ ids: number[]; undo: number }>('addIdeas', [{ title: p.title, angle: p.angle, notes: p.why }], null)); if (!r) return undefined
    const id = r.ids[0] ?? (await app.run(() => call<{ id: number; title: string }[]>('ideas')))?.find(i => i.title.toLowerCase() === p.title.toLowerCase())?.id; if (!id) return undefined
    made.current.set(p.title, id); draw(n => n + 1); saved?.(); if (r.undo) app.undo(tr('Đã lưu vào Ý tưởng video.'), r.undo, tr('Đã bỏ ý tưởng vừa lưu.'), () => { made.current.delete(p.title); draw(n => n + 1); saved?.() }); return id
  }
  return { keep, has: (p: Pitch) => made.current.has(p.title), write: (p: Pitch & { angle?: string }, leave?: () => void) => void keep(p).then(id => { if (id) { leave?.(); app.write(id) } }) }
}
/** Các ý video AI đưa ra, mỗi ý đi tiếp được ngay. */
function Pitches({ list, country, busy, leave, saved }: { list: Pitch[]; country: string; busy: boolean; leave(): void; saved?(): void }) {
  const app = useApp(), k = useKeep(saved)
  return <ul className="aideas">{list.map((p, i) => { const half = busy && i === list.length - 1; return <li key={i}><div><b className={half && !p.why ? 'typing' : undefined}>{p.title}</b>{p.why && <p className={half ? 'typing' : undefined}>{p.why}</p>}</div>
    <div className="rowacts"><button type="button" disabled={half || k.has(p)} className={k.has(p) ? 'kept' : undefined} onClick={() => void k.keep(p)}><Icon n={k.has(p) ? 'check' : 'ytuong'} />{k.has(p) ? tr('Đã lưu') : tr('Lưu ý tưởng')}</button><button type="button" disabled={half} onClick={() => k.write(p, leave)}><Icon n="sua" />{tr('Viết kịch bản')}</button>
      {p.keyword && <button type="button" disabled={half} title={tr`Tìm trên YouTube: ${p.keyword}`} onClick={() => { leave(); app.fillSearch(p.keyword, country) }}><Icon n="tim" />{tr('Tìm video')}</button>}</div></li> })}</ul>
}
/** Khung chung của các hộp nhờ AI: mở ra là hỏi luôn, chữ hiện tới đâu thấy tới đó, xong thì hỏi lại được. */
function AiDialog({ title, a, x, now, again, children, foot, onClose }: { title: string; a: ReturnType<typeof useDay<any>>; x: DayAsk; now: string; again: string; children: ReactNode; foot?: ReactNode; onClose(): void }) {
  const { name } = useAi(), sends = useSends(), same = JSON.stringify(a.x?.x) === JSON.stringify(x)
  useEffect(() => { if (name && !(same && (a.busy || a.got))) void a.ask({ x }) }, [JSON.stringify(x), name])
  return <Dialog title={title} big onClose={onClose}><div className="aibox">
    {name && same && <AskState a={a} sent={tr('Đã gửi từ đang lên và phần Về bạn')} now={now} />}
    <div className="aibox-body" aria-busy={a.busy}>{!name ? <div className="empty"><p>{tr('Phần này cần một key AI. Gemini có gói miễn phí.')}</p><AskButton text="" run={() => {}} leave={onClose} /></div> : same && a.shown ? children : a.error && same ? null : <Blank n={5} two />}</div>
    <div className="acts">{foot}<span className="grow" />{name && <AskButton text={again} off={a.busy} sends={sends} run={() => void a.ask({ x, again: true })} />}<button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button></div></div></Dialog>
}
const Fact = ({ name, text, typing }: { name: string; text?: string; typing: boolean }) => text ? <section><h3>{name}</h3><p className={typing ? 'typing' : undefined}>{text}</p></section> : null

/** Trả lời ô hỏi ở đầu trang. */
export function AskDialog({ text, country, onNext, onClose, saved }: { text: string; country: string; onNext(text: string): void; onClose(): void; saved?(): void }) {
  const app = useApp(), a = useDay<Advised>('hoi'), r = a.shown, [more, setMore] = useState('')
  return <AiDialog title={text} a={a} x={{ text, country }} now={tr('Đang viết câu trả lời…')} again={tr('Trả lời lại')} onClose={onClose} foot={<button type="button" title={tr('Mở trang Chat với AI để hỏi qua lại nhiều lượt')} onClick={() => { onClose(); app.ask(text) }}><Icon n="hoi" />{tr('Hỏi tiếp trong Chat với AI')}</button>}>
    {r && <><p className={`lead${a.busy && !r.ideas.length ? ' typing' : ''}`}>{r.say}</p><Pitches list={r.ideas} country={country} busy={a.busy} leave={onClose} saved={saved} />
      {!a.busy && <form className="askbar" onSubmit={e => { e.preventDefault(); if (more.trim()) { onNext(more.trim()); setMore('') } }}><input value={more} maxLength={500} aria-label={tr('Hỏi câu khác')} placeholder={tr('Hỏi câu khác…')} onChange={e => setMore(e.target.value)} /><button disabled={!more.trim()}><Icon n="gui" />{tr('Hỏi')}</button></form>}</>}</AiDialog>
}
/** Điểm tin các từ đang lên trên Google. */
export function BulletinDialog({ country, place, onExplain, onClose }: { country: string; place: string; onExplain(text: string): void; onClose(): void }) {
  const app = useApp(), a = useDay<Bulletin>('diemtin'), r = a.shown
  return <AiDialog title={tr`Điểm tin xu hướng ở ${place}`} a={a} x={{ country }} now={r?.words.length ? tr`Đang viết từ thứ ${r.words.length}…` : tr('Đang đọc các từ đang lên…')} again={tr('Điểm tin lại')} onClose={onClose}>
    {r && <><p className={`lead${a.busy && !r.words.length ? ' typing' : ''}`}>{r.say}</p><ul className="aideas">{r.words.map((w, i) => { const half = a.busy && i === r.words.length - 1; return <li key={w.text}><div><b>{w.text}</b>{w.vi && <small>{w.vi}</small>}{w.fit && !half && <span className="fit"><Icon n="check" />{tr('Hợp kênh bạn')}</span>}{w.why && <p className={half ? 'typing' : undefined}>{w.why}</p>}</div>
      <div className="rowacts"><button type="button" disabled={half} onClick={() => onExplain(w.text)}><Icon n="ai" />{tr('Giải nghĩa')}</button><button type="button" disabled={half} onClick={() => { onClose(); app.fillSearch(w.text, country) }}><Icon n="tim" />{tr('Tìm video')}</button></div></li> })}</ul></>}</AiDialog>
}
/** Giải nghĩa một từ đang lên, hoặc một chủ đề đang được đọc nhiều. */
export function MeaningDialog({ text, about, country, onClose, saved }: { text: string; about?: string; country: string; onClose(): void; saved?(): void }) {
  const app = useApp(), a = useDay<Meaning>('nghia'), r = a.shown
  return <AiDialog title={text} a={a} x={{ text, country, about }} now={r?.ideas.length ? tr`Đang nghĩ góc làm video thứ ${r.ideas.length}…` : tr('Đang giải nghĩa…')} again={tr('Giải nghĩa lại')} onClose={onClose} foot={<button type="button" onClick={() => { onClose(); app.topic(text) }}><Icon n="doben" />{tr('Xem độ bền chủ đề')}</button>}>
    {r && <><p className={`lead${a.busy && !r.what ? ' typing' : ''}`}>{r.vi}</p><div className="facts2"><Fact name={tr('Là gì')} text={r.what} typing={a.busy && !r.why} /><Fact name={tr('Vì sao đang được quan tâm')} text={r.why} typing={a.busy && !r.ideas.length} /></div>{r.ideas.length > 0 && <h3>{tr('Góc làm video')}</h3>}<Pitches list={r.ideas} country={country} busy={a.busy} leave={onClose} saved={saved} /></>}</AiDialog>
}
