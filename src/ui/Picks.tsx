import { useEffect, useRef, useState } from 'react'
import type { Signal, Term } from '../core/hunt.ts'
import { type Find, type Found, type HuntAnswer, type HuntAsk, type HuntJob, huntKey } from '../core/huntai.ts'
import { PAID } from '../core/prefs.ts'
import { AskButton, AskState, useAsking } from './Asking.tsx'
import { Word } from './Basket.tsx'
import { call, Icon, useAi, useApp } from './lib.tsx'
import { NicheDialog } from './NicheDialog.tsx'
import { Blank } from './Split.tsx'
import { times } from './Topic.tsx'
import { lang, tr } from '../core/lang.ts'

/** Những gì trang Từ khóa cần để vẽ: chủ đề đang nóng ở một nước, câu trả lời của AI trong ngày và các từ đã bỏ. */
export interface Hot { country: string; terms: Term[]; lang: string; month: string; off: string[]; found: Found | null; said: Record<string, 'giu' | 'bo'>; hidden: string[] }
const LONG: Record<HuntJob, number> = { ngach: 3200, tu: 420, moc: 2200 }
export const useHunt = <T extends HuntAnswer>(job: HuntJob, slot: string = job) => useAsking<{ x: HuntAsk; again?: boolean }, T>(`san:${slot}`, { memo: `san-${job}`, long: LONG[job], key: q => huntKey(job, q.x), cmd: 'huntAsk', args: q => [job, q.x, q.again === true] })
/** Câu hỏi ba ngách của hôm nay, dùng chung cho trang Từ khóa và Dành cho bạn nên mỗi ngày chỉ hỏi một lần. */
export const useFound = (country: string) => useHunt<Found>('ngach', `ngach:${country}:${new Date().toDateString()}:${lang()}`)
/** Nói rõ sẽ gửi gì cho AI ở trang này. */
export function useHuntSends() { const { name } = useAi(), own = useApp().boot.prefs.me.read; return own ? tr`Gửi cho ${name ?? 'AI'} chủ đề đang nóng, từ đã lưu, tên ngách và phần Về bạn. Không gửi số liệu YouTube.` : tr`Gửi cho ${name ?? 'AI'} chủ đề đang nóng, từ đã lưu và phần Về bạn. Không gửi số liệu YouTube.` }
/** So với cùng kỳ năm trước, viết thành chữ. */
export const moveText = (s: Signal) => s.dir === 'chua' ? tr('Chưa đủ số để so') : s.dir === 'ngang' ? tr('Ngang năm trước') : s.change >= 1 ? tr`Gấp ${times(1 + s.change)} lần năm trước` : s.dir === 'len' ? tr`Tăng ${Math.round(s.change * 100)}%` : tr`Giảm ${Math.round(-s.change * 100)}%`

/** Chủ đề nóng của một nước, đọc lại khi có gì đó vừa đổi trong app. */
export function useHot(country: string, on: boolean) {
  const app = useApp(), [state, setState] = useState<{ hot: Hot | null; error: string; busy: boolean }>({ hot: null, error: '', busy: true }), [n, again] = useState(0), force = useRef(false)
  useEffect(() => {
    if (!on || !country) return; let live = true; setState(s => ({ hot: s.hot?.country === country ? s.hot : null, error: '', busy: true }))
    const fresh = force.current; force.current = false; call<Hot>('hunt', country, fresh).then(hot => { if (live) setState({ hot, error: '', busy: false }) }, e => { if (live) setState(s => ({ ...s, error: (e as Error).message, busy: false })) }); return () => { live = false }
  }, [country, on, n, app.changed, app.boot.sample, app.boot.prefs.lang])
  return { ...state, set: (p: Partial<Hot>) => setState(s => ({ ...s, hot: s.hot && { ...s.hot, ...p } })), again: () => { force.current = true; again(x => x + 1) } }
}
// Mỗi lần mở app chỉ tự hỏi một lần cho mỗi nước, hỏng thì để người dùng bấm lại.
const tried = new Set<string>()
/** Ba ngách đáng xem hôm nay. AI miễn phí thì tự chọn khi mở trang, AI tính tiền thì đợi người dùng bấm. */
export function Picks({ country, on, h, home }: { country: string; on: boolean; h: ReturnType<typeof useHot>; /** Đang nằm ở trang Dành cho bạn. */ home?: boolean }) {
  const app = useApp(), { name, who } = useAi(), sends = useHuntSends(), a = useFound(country), found = a.shown ?? (a.busy ? null : h.hot?.found ?? null), said = h.hot?.said ?? {}, [making, setMaking] = useState<Find | null>(null), day = `${country}|${new Date().toDateString()}|${app.boot.prefs.lang}`
  const run = (again = false) => void a.ask({ x: { country }, again }), ready = !!h.hot?.terms.length, half = (i: number) => a.busy && i === (found?.picks.length ?? 0) - 1 && !found?.groups.length, all = !!found?.picks.length && !a.busy && found.picks.every(p => said[p.name])
  useEffect(() => { if (!on || !who || PAID[who] || !ready || h.hot!.found || a.busy || a.got || tried.has(day)) return; tried.add(day); run() }, [on, who, ready, day])
  const judge = (p: Find, keep: boolean) => void app.run(async () => {
    const r = await call<{ said: Hot['said']; undo: number }>('judge', country, p, keep); h.set({ said: r.said }); app.reload(true)
    app.undo(keep ? tr`Đã giữ "${p.name}", các từ nằm trong tab Của bạn.` : tr`Đã bỏ "${p.name}", AI sẽ không gợi ý lại.`, r.undo, tr('Đã hoàn tác.')); app.mew(keep ? tr('Ngách này thơm đấy, giữ kỹ nha!') : tr('Không hợp thì bỏ, mình tìm cái khác.'))
  })
  return <section className="part finds" aria-label={tr('Ngách đáng xem hôm nay')} aria-busy={a.busy}><div className="part-head"><h2>{tr('Ngách đáng xem hôm nay')}</h2><p className="source-note">{name ? tr`${name} chọn từ chủ đề đang nóng trên Google và Wikipedia.` : tr('AI chọn từ chủ đề đang nóng trên Google và Wikipedia.')}</p>
      {home && <button type="button" onClick={() => app.go('tukhoa')}><Icon n="tukhoa" />{tr('Mở Từ khóa')}</button>}{found && name && <AskButton text={tr('3 ngách khác')} off={a.busy} sends={sends} run={() => run(true)} />}</div>
    {(a.busy || a.error) && <AskState a={a} sent={tr('Đã gửi chủ đề đang nóng và phần Về bạn')} now={found?.groups.length ? tr`Đang xếp chủ đề nóng thành cụm, được ${found.groups.length} cụm…` : tr`Đang viết ngách thứ ${Math.max(1, found?.picks.length ?? 1)}…`} />}
    {found?.picks.length ? <ul className="findlist">{found.picks.map((p, i) => { const s = said[p.name]; return <li key={i} data-said={s}><h3 className={half(i) && !p.why ? 'typing' : undefined}>{p.name}</h3>{p.why && <p className={half(i) && !p.words.length ? 'typing' : undefined}>{p.why}</p>}
        <div className="wordrow">{p.words.map(w => <Word key={w.text} h={{ text: w.text, country, set: p.name }} vi={w.vi} off={half(i)} />)}</div>
        <div className="findacts">{s === 'giu' ? <><span className="kept"><Icon n="check" />{tr('Đã giữ')}</span><button type="button" onClick={() => setMaking(p)}><Icon n="luu" />{tr('Thành ngách')}</button></> : s === 'bo' ? <span className="kept"><Icon n="clear" />{tr('Đã bỏ')}</span>
          : <><button type="button" className="primary" disabled={a.busy} title={tr('Cất các từ khóa này vào tab Của bạn')} onClick={() => judge(p, true)}><Icon n="check" />{tr('Giữ')}</button><button type="button" disabled={a.busy} onClick={() => judge(p, false)}><Icon n="clear" />{tr('Bỏ qua')}</button></>}</div></li> })}</ul>
      : a.busy || h.busy ? <Blank n={3} two /> : !a.error && <div className="empty"><p>{h.error || (!ready ? tr('Chưa đọc được chủ đề đang nóng nào. Thử đổi nước hoặc quay lại sau.') : name ? tr`${name} sẽ đọc chủ đề đang nóng rồi chọn 3 ngách làm được lâu dài, kèm lý do và từ khóa để quét thử.` : tr('Mỗi ngày AI chọn sẵn 3 ngách làm được lâu dài, kèm lý do và từ khóa để quét thử. Gemini có gói miễn phí.'))}</p>{ready ? <AskButton text={tr('Chọn 3 ngách')} main sends={sends} run={() => run()} /> : <button type="button" onClick={h.again}><Icon n="refresh" />{tr('Thử lại')}</button>}</div>}
    {all && <p className="soft-text">{tr('Xem hết rồi. Mai có 3 ngách mới.')}</p>}
    {making && <NicheDialog name={making.name} words={making.words.map(w => w.text)} country={country} onClose={() => setMaking(null)} />}</section>
}
/** Ba ngách đặt ở trang Dành cho bạn. */
export const HomePicks = ({ country, on }: { country: string; on: boolean }) => <Picks country={country} on={on} h={useHot(country, on)} home />
