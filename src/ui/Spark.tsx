import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ANY, COUNTRIES } from '../core/places.ts'
import { type Ask, AVOID, cleanAsk, LIKES, MAKES, MOST, type Spark, sparkId, type Way } from '../core/spark.ts'
import { AI_NAME } from '../core/prefs.ts'
import { Swap } from './Swap.tsx'
import { call, callLive, Dialog, Icon, Nation, useAi, useApp } from './lib.tsx'
import { Blank } from './Split.tsx'
import { tr } from '../core/lang.ts'

type Asks = { [W in Way]: Extract<Ask, { way: W }> }
/** Bộ câu trả lời lần trước của mỗi cách, kèm chủ đề đã gợi ý. going: câu hỏi còn đang chờ. */
export interface LastAsk { ask: Ask; list: Spark[]; going: '' | 'moi' | 'them' }
export type LastAsks = { way: Way } & Partial<Record<Way, LastAsk>>
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

function Chips({ title, all, now, set, children }: { title: string; all: string[]; now: string[]; set(l: string[]): void; children?: ReactNode }) {
  return <div className="ask" role="group" aria-label={title}><h3>{title}</h3><div className="chips">{[...all, ...now.filter(x => !all.some(a => same(a, x)))].map(x => { const on = now.some(n => same(n, x)); return <button type="button" key={x} aria-pressed={on} onClick={() => set(on ? now.filter(n => !same(n, x)) : [...now, x])}>{all.includes(x) ? tr(x) : x}</button> })}{children}</div></div>
}
/** Hộp cho người chưa nghĩ ra chủ đề: trả lời vài câu, hoặc ghép hai thứ. Chủ đề nào cũng đi tiếp được sang Chia nhỏ. */
export function SparkDialog({ country, onPick, onClose }: { country: string; onPick(name: string, country: string): void; onClose(): void }) {
  const app = useApp(), { name: who, fee, want } = useAi()
  const [way, setWay] = useState<Way>('hoi'), [asks, setAsks] = useState<Asks>({ hoi: { way: 'hoi', likes: [], makes: [], avoid: [], country }, ghep: { way: 'ghep', pair: ['', ''], country } }), [other, setOther] = useState('')
  // lists nhớ theo bộ câu trả lời; shown là bộ đang hiện ở mỗi cách
  const [lists, setLists] = useState<Record<string, Spark[]>>({}), [shown, setShown] = useState<Partial<Record<Way, string>>>({}), [draft, setDraft] = useState<Spark[] | null>(null), [busy, setBusy] = useState<{ way: Way; more: boolean; from: number } | null>(null), [error, setError] = useState('')
  const turn = useRef(0), live = useRef(true), pane = useRef<HTMLDivElement>(null), free = useRef(false)
  const ask = asks[way], id = sparkId(ask, false), saved = shown[way] === undefined ? undefined : lists[shown[way]], mine = busy?.way === way, list = mine ? draft ?? (busy.more ? saved : undefined) : saved
  const again = shown[way] === id && !!saved, full = again && saved.length >= MOST
  const put = (p: Partial<Asks['hoi']> | Partial<Asks['ghep']>) => { setError(''); setAsks(a => ({ ...a, [way]: { ...a[way], ...p } })) }

  async function run(from: Ask, more: boolean, had: number) {
    const a = cleanAsk(from), t = ++turn.current, ok = () => live.current && t === turn.current; setError(''); setDraft(null); setBusy({ way: a.way, more, from: more ? had : 0 }); free.current = false
    try {
      const got = await callLive<Spark[], Spark[]>(sparkId(a, more), l => { if (ok() && l.length) setDraft(l) }, 'spark', a, more); if (!live.current) return
      const k = sparkId(a, false); setLists(x => ({ ...x, [k]: got })); setShown(x => ({ ...x, [a.way]: k }))
    } catch (e) { if (ok()) setError((e as Error).message) }
    if (ok()) { setDraft(null); setBusy(null) }
  }
  useEffect(() => {
    live.current = true; void app.run(async () => {
      const l = await call<LastAsks | null>('sparkLast'); if (!l || !live.current) return
      setWay(l.way); setAsks(a => ({ hoi: (l.hoi?.ask as Asks['hoi']) ?? a.hoi, ghep: (l.ghep?.ask as Asks['ghep']) ?? a.ghep }))
      for (const w of ['hoi', 'ghep'] as const) { const x = l[w]; if (x?.list.length) { const k = sparkId(x.ask, false); setLists(o => ({ ...o, [k]: x.list })); setShown(o => ({ ...o, [w]: k })) } }
      const x = l[l.way]; if (x?.going) void run(x.ask, x.going === 'them', x.list.length)
    }); return () => { live.current = false }
  }, [])
  // Xin thêm thì cuộn tới chủ đề mới đầu tiên, trừ khi người dùng đang tự cuộn.
  useLayoutEffect(() => { const box = pane.current, e = busy?.more && !free.current && box?.querySelectorAll('.spark')[busy.from]; if (box && e) box.scrollTop += e.getBoundingClientRect().top - box.getBoundingClientRect().top - 4 }, [draft])
  const hold = () => { free.current = true }
  const add = () => { const x = cleanAsk({ way: 'hoi', likes: [other] }) as Asks['hoi']; setOther(''); if (x.likes[0] && !asks.hoi.likes.some(l => same(l, x.likes[0]!))) put({ likes: [...asks.hoi.likes, x.likes[0]] }) }
  const submit = (e: FormEvent) => { e.preventDefault(); if (who && !busy && !full) void run(ask, again, saved?.length ?? 0) }
  const side = (i: 0 | 1, title: string, hint: string) => { const at = ask.way === 'ghep' ? ask.pair : ['', ''], set = (v: string) => put({ pair: i ? [at[0]!, v] : [v, at[1]!] }); return <div className="ask" role="group" aria-label={title}><h3>{title}</h3><input aria-label={title} value={LIKES.includes(at[i]!) ? tr(at[i]!) : at[i]} maxLength={60} placeholder={hint} onChange={e => set(e.target.value)} /><div className="chips">{LIKES.slice(0, 13).map(x => <button type="button" key={x} aria-pressed={same(at[i]!, x)} onClick={() => set(same(at[i]!, x) ? '' : x)}>{tr(x)}</button>)}</div></div> }
  const note = !who ? '' : mine || !saved ? tr`Chỉ gửi những gì bạn chọn cho ${who}.${fee}` : !again ? tr('Bạn đã đổi câu trả lời. Bấm Gợi ý chủ đề để có danh sách mới.') : full ? tr`Đã gợi ý ${MOST} chủ đề. Đổi câu trả lời để có ý khác.` : tr('AI không biết view thật. Bấm 10 video để có ý tưởng, hoặc Chia nhỏ rồi quét để kiểm tra.')

  return <Dialog title={tr('Chưa biết làm gì')} big onClose={onClose}>
    <div className="tabs" role="group" aria-label={tr('Cách gợi ý')}>{([['hoi', tr('Trả lời vài câu')], ['ghep', tr('Ghép ngách')]] as const).map(([k, t]) => <button type="button" key={k} aria-pressed={way === k} onClick={() => { setWay(k); setError('') }}>{t}</button>)}</div>
    {error && <p className="warn" role="alert">{error}<Swap error={error} again={() => void run(ask, again, saved?.length ?? 0)} /></p>}
    <div className="split half">
      <form id="hoi-ai" className="asks" key={way} onSubmit={submit}>
        {ask.way === 'hoi' ? <Chips title={tr('Bạn hay xem gì')} all={LIKES} now={ask.likes} set={likes => put({ likes })}><input aria-label={tr('Thứ khác bạn hay xem')} value={other} maxLength={60} placeholder={tr('Thứ khác, rồi Enter')} onChange={e => setOther(e.target.value)} onBlur={add} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add() } }} /></Chips>
          : <>{side(0, tr('Thứ nhất'), tr('Chọn bên dưới hoặc tự gõ'))}{side(1, tr('Thứ hai'), tr`Để trống thì ${who ?? 'AI'} tự chọn`)}</>}
        <label className="ask"><h3>{tr('Người xem ở đâu')}</h3><select value={ask.country} onChange={e => put({ country: e.target.value })}><option value={ANY}>{tr('Mọi nước')}</option>{COUNTRIES.map(c => <Nation key={c.code} c={c.code} />)}</select></label>
        {ask.way === 'hoi' && <><Chips title={tr('Bạn làm được kiểu nào')} all={MAKES} now={ask.makes} set={makes => put({ makes })} /><Chips title={tr('Muốn tránh')} all={AVOID} now={ask.avoid} set={avoid => put({ avoid })} /></>}
      </form>
      <div ref={pane} role="group" aria-label={tr('Chủ đề gợi ý')} aria-busy={mine} onWheel={hold} onPointerDown={hold} onKeyDown={hold}>
        {list ? <ul>{list.map((s, i) => { const half = mine && !!draft && i === list.length - 1; return <li className="spark" key={i}><div><b className={half && !s.why ? 'typing' : undefined}>{s.name}</b>{s.why && <p className={half ? 'typing' : undefined}>{s.why}</p>}</div>
          <button type="button" aria-label={tr`10 video cho ${s.name}`} title={tr('Gợi ý 10 video cụ thể cho chủ đề này')} disabled={half} onClick={() => { onClose(); app.pitch({ topic: s.name, country: ask.country, home: app.spark }) }}><Icon n="ytuong" />{tr('10 video')}</button>
          <button type="button" className="slim-text" aria-label={tr`Chia nhỏ ${s.name}`} title={tr('Chia nhỏ thành từ khóa để quét')} disabled={half} onClick={() => onPick(s.name, ask.country === ANY ? 'US' : ask.country)}><Icon n="chianho" />{tr('Chia nhỏ')}</button></li> })}</ul>
          : mine ? <><p className="split-head muted" role="status">{tr`${who} đang nghĩ chủ đề…`}</p><Blank n={8} two /></>
          : <div className="empty">{!who ? <><p>{tr('Cần một key AI để gợi ý.')}{want === 'gemini' && tr(' Key Gemini lấy miễn phí ở Google AI Studio.')}</p><button type="button" className="primary" onClick={() => { onClose(); app.go('caidat', 'key', want) }}><Icon n="chiakhoa" />{tr`Thêm key ${AI_NAME[want]}`}</button></>
            : way === 'hoi' ? <p>{tr('Chọn vài câu bên trái rồi bấm Gợi ý chủ đề. Không chọn gì cũng được.')}</p> : <p>{tr`Chọn hai thứ bạn thích, ${who} tìm ngách nằm giữa hai thứ đó. Ví dụ lịch sử với tiền bạc ra các vụ lừa tiền lớn trong lịch sử.`}</p>}</div>}
      </div>
    </div>
    <div className="acts"><p className="muted" role="status">{note}</p><button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button>
      <button form="hoi-ai" className="primary" disabled={!who || !!busy || full}><Icon n="ytuong" />{busy ? tr('Đang gợi ý…') : again ? tr('Gợi ý thêm') : tr('Gợi ý chủ đề')}</button></div>
  </Dialog>
}
