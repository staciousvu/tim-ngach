import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import { ANY, COUNTRIES, countryName } from '../core/places.ts'
import { type Branch, DEPTH, type Phrase, splitId, WIDTH } from '../core/split.ts'
import type { Query, ScanResult } from '../core/types.ts'
import { clean, longPhrases } from '../core/words.ts'
import { AI_NAME } from '../core/prefs.ts'
import { Swap } from './Swap.tsx'
import { call, callLive, Dialog, Icon, Nation, useAi, useApp } from './lib.tsx'
import { lang, tr } from '../core/lang.ts'

/** Một cụm đã chọn, kèm nước sẽ quét. */
interface Picked { text: string; country: string }
const REAL = -1, NONE = -2, id = (p: Picked) => p.country + '\0' + p.text.toLowerCase(), slot = (path: string[], country: string) => [country, ...path].join('\0').toLowerCase()
// Chỉ nhớ khi đã có ngách để hiện. Quét xong một cụm rồi mở lại thì về đúng cây đang xem, thay vì chia nhỏ chính cụm vừa quét.
let last: { path: string[]; country: string; at: number; trees: Record<string, Branch[]>; lang: string } | null = null
const inTree = (t: string) => !!last && last.lang === lang() && (last.path[0]!.toLowerCase() === t || Object.values(last.trees).some(l => l.some(b => b.phrases.some(p => p.text.toLowerCase() === t))))

/** Khung chờ khi AI chưa viết chữ nào. */
export const Blank = ({ n, two }: { n: number; two?: boolean }) => <div className={two ? 'blank two' : 'blank'} aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} />)}</div>
/** Hộp chia một chủ đề lớn thành các ngách nhỏ, mỗi ngách có các cụm từ chi tiết để chọn và quét. */
export function SplitDialog({ text, country: first, opts, result, home, onClose }: { /** Quay về nơi đã đưa chủ đề này sang. */ home?(): void; text: string; country: string; opts: Omit<Query, 'terms'>; result: { data: ScanResult; query: Query | null } | null; onClose(): void }) {
  const app = useApp(), start = clean(text), back = start && inTree(start.toLowerCase()) ? last : null, { name: who, fee, want } = useAi()
  const [word, setWord] = useState(back?.path[0] ?? start), [country, setCountry] = useState(back?.country ?? first), [path, setPath] = useState<string[]>(back?.path ?? []), [trees, setTrees] = useState(back?.trees ?? {}), [at, setAt] = useState(back?.at ?? NONE), [draft, setDraft] = useState<Branch[] | null>(null)
  const [busy, setBusy] = useState<'' | 'chia' | 'them' | 'viec'>(''), [error, setError] = useState(''), [note, setNote] = useState(''), [picked, setPicked] = useState<Picked[]>([]), turn = useRef(0), live = useRef(true)
  // draft là phần AI đang viết. Mục cuối của nó còn dở nên chưa cho chọn.
  const saved = trees[slot(path, country)], list = draft ?? saved, cur = list?.[at] ?? null, writing = !!draft && at === draft.length - 1

  async function load(to: string[], where: string, more = false) {
    const key = slot(to, where), old = trees[key], t = ++turn.current; setPath(to); setCountry(where); setError(''); setNote('')
    setDraft(null)
    if (old && !more) { setBusy(''); if (at !== REAL) setAt(Math.max(0, old.findIndex(b => b.name === path[to.length]))); return }
    if (!who) return setBusy('')
    setBusy(more ? 'them' : 'chia'); if (!more) setAt(NONE)
    const from = more ? old?.length ?? 0 : 0; let opened = false; const jump = (l: Branch[]) => { if (!opened && l.length > from) { opened = true; setAt(from) } } // mở ngách mới đầu tiên một lần, sau đó để người dùng tự xem
    try {
      const got = await callLive<Branch[], Branch[]>(splitId(to, where, more), l => { if (live.current && t === turn.current && l.length) { setDraft(l); jump(l) } }, 'split', to, where, more); if (!live.current) return
      setTrees(x => ({ ...(to[0] === path[0] ? x : {}), [key]: got })); if (t === turn.current) jump(got)
    } catch (e) { if (live.current && t === turn.current) { setError((e as Error).message); if (opened) setAt(old ? 0 : NONE) } }
    if (live.current && t === turn.current) { setDraft(null); setBusy('') }
  }
  useEffect(() => { live.current = true; if (!back && start) void load([start], first); return () => { live.current = false } }, [])
  useEffect(() => { if (saved) last = { path, country, at, trees, lang: lang() } }, [path, country, at, trees])

  // Chữ thật từ lần quét gần nhất. Vừa quét đúng chủ đề này hoặc một cụm trong cây thì lấy hết, không thì chỉ lấy cụm có chứa từ đang chia.
  const terms = [...new Set(Object.values(result?.query?.terms ?? {}).filter(Boolean))], ours = terms.some(t => [t.toLowerCase()].some(k => k === path[0]?.toLowerCase() || inTree(k)))
  const real = useMemo(() => result && path.length ? longPhrases(result.data.rows, ours ? '' : path[0]!).slice(0, 80) : [], [result, path, ours])
  const shown: (Phrase & Picked)[] = at === REAL ? real.map(s => ({ text: s.text, vi: '', country: s.country || ANY })) : (cur?.phrases ?? []).map(p => ({ ...p, country }))
  const has = new Set(picked.map(id)), every = shown.length > 0 && shown.every(p => has.has(id(p)))
  const toggle = (p: Picked) => { setNote(''); setPicked(l => has.has(id(p)) ? l.filter(x => id(x) !== id(p)) : [...l, { text: p.text, country: p.country }]) }
  const all = () => { setNote(''); const now = new Set(shown.map(id)); setPicked(l => every ? l.filter(x => !now.has(id(x))) : [...l, ...shown.filter(p => !has.has(id(p))).map(({ text, country }) => ({ text, country }))]) }
  const work = async (f: () => Promise<void>) => { setBusy('viec'); setError(''); setNote(''); try { await f() } catch (e) { if (live.current) setError((e as Error).message) } if (live.current) setBusy('') }
  const save = () => work(async () => { let n = 0; for (const p of picked) if (await call<boolean>('addKeyword', p.text, p.country === ANY ? '' : p.country)) n++; setNote(n ? tr`Đã lưu ${n} từ khóa vào trang Từ khóa.` : tr('Các từ này đã lưu từ trước.')) })
  /** Một từ thì quét ngay tại trang này. Nhiều từ thì xếp vào danh sách chờ để app quét lần lượt. */
  const scan = () => work(async () => {
    const queries = picked.map(p => ({ terms: { [p.country]: p.text }, ...opts }))
    if (queries.length === 1) { onClose(); app.openQuery(queries[0]!); return }
    const n = await call<number>('queueAdd', queries); onClose(); app.go('hangcho'); app.toast(n ? tr`Đã thêm ${n} mục vào danh sách chờ.` : tr('Các mục này đã có trong danh sách chờ.'))
  })
  const submit = (e: FormEvent) => { e.preventDefault(); const w = clean(word); if (w) void load([w], country) }
  const branch = (b: Branch, i: number) => <button key={i} type="button" className="cat" aria-pressed={at === i} onClick={() => setAt(i)}><span><b className={draft && i === draft.length - 1 ? 'typing' : undefined}>{b.name}</b></span></button>

  return <Dialog title={tr('Chia nhỏ ngách')} big onClose={onClose}>
    <form className="join" onSubmit={submit}><input autoFocus={!start} aria-label={tr('Chủ đề lớn')} value={word} maxLength={100} onChange={e => setWord(e.target.value)} placeholder={tr('Ví dụ: finance')} />
      <select aria-label={tr('Nước')} title={tr('Cụm từ viết bằng tiếng của nước này')} value={country} onChange={e => path.length ? void load(path, e.target.value) : setCountry(e.target.value)}><option value={ANY}>{countryName(ANY)}</option>{COUNTRIES.map(c => <Nation key={c.code} c={c.code} />)}</select>
      <button className="primary" disabled={!clean(word) || !who || busy === 'chia'}><Icon n="chianho" />{tr('Chia nhỏ')}</button></form>
    {(path.length > 1 || home) && <div className="steps" role="navigation" aria-label={tr('Cấp đang mở')}>{home && <span><button type="button" className="text" onClick={home}>{tr('Chủ đề gợi ý')}</button><Icon n="right" /></span>}{path.map((p, i) => i === path.length - 1 ? <b key={i} aria-current="page">{p}</b> : <span key={i}><button type="button" className="text" onClick={() => void load(path.slice(0, i + 1), country)}>{p}</button><Icon n="right" /></span>)}</div>}
    {error && <p className="warn" role="alert">{error}{!list && who && path.length > 0 && <> <button type="button" className="text" onClick={() => void load(path, country)}>{tr('Thử lại')}</button></>}<Swap error={error} again={() => void load(path, country, !!list)} /></p>}
    <div className="split">
      <div role="group" aria-label={tr('Ngách nhỏ')} aria-busy={!!draft || busy === 'chia'}>
        {busy === 'chia' && !draft && <Blank n={8} />}
        {list && <>{list.map(branch)}{!(draft && busy === 'chia') && list.length < WIDTH && who && <button type="button" className="cat more-cat" disabled={!!busy} onClick={() => void load(path, country, true)}><Icon n="add" /><span>{busy === 'them' ? tr('Đang nghĩ thêm…') : tr('Thêm ngách khác')}</span></button>}</>}
        {real.length > 0 && <button type="button" className="cat real" aria-pressed={at === REAL} onClick={() => setAt(REAL)}><Icon n="play" /><span><b>{tr('Chữ trên YouTube')}</b><small>{tr('Từ lần quét gần nhất')}</small></span></button>}
      </div>
      <div role="group" aria-label={tr('Cụm từ')} key={at + slot(path, country)}>
        {shown.length > 0 || cur ? <>
          <div className="split-head"><p className="muted">{at === REAL ? tr`${app.boot.sample ? tr('Chữ mẫu, không phải từ YouTube') : tr('Chữ lấy từ thẻ và tiêu đề video trên YouTube')}. Lần quét: ${terms.join(', ')}.` : <span className={writing && !shown.length ? 'typing' : undefined}>{cur!.who}</span>}</p>
            {!writing && <button type="button" className="ghost" onClick={all}><Icon n={every ? 'clear' : 'check'} />{every ? tr('Bỏ chọn hết') : tr('Chọn hết')}</button>}
            {cur && path.length < DEPTH && who && <button type="button" disabled={!!busy} onClick={() => void load([...path, cur.name], country)}><Icon n="chianho" />{tr('Chia nhỏ tiếp')}</button>}</div>
          {shown.map((p, i) => { const half = writing && i === shown.length - 1; return <label key={i} className="phrase"><input type="checkbox" disabled={half} checked={!half && has.has(id(p))} onChange={() => toggle(p)} /><span><span className={half && !p.vi ? 'typing' : undefined}>{p.text}</span>{p.vi && <small className={half ? 'typing' : undefined}>{p.vi}</small>}</span></label> })}</>
          : busy === 'chia' ? <><p className="split-head muted" role="status">{tr`${who} đang chia nhỏ "${path.at(-1)!}"…`}</p><Blank n={6} two /></>
          : <div className="empty">{!who ? <><p>{tr('Cần một key AI để chia nhỏ.')}{want === 'gemini' && tr(' Key Gemini lấy miễn phí ở Google AI Studio.')}</p><button type="button" className="primary" onClick={() => { onClose(); app.go('caidat', 'key', want) }}><Icon n="chiakhoa" />{tr`Thêm key ${AI_NAME[want]}`}</button></>
            : !path.length ? <p>{tr('Gõ một chủ đề lớn rồi bấm Chia nhỏ. App gợi ý các ngách nhỏ và cụm từ chi tiết người xem hay gõ.')}</p> : error ? <p>{tr('Chưa có ngách nào để hiện.')}</p> : null}</div>}
      </div>
    </div>
    {picked.length > 0 && <div className="picked">{picked.map(p => <button type="button" key={id(p)} aria-label={tr`Bỏ ${p.text}`} onClick={() => toggle(p)}>{p.text} ×</button>)}</div>}
    <div className="acts"><p className="muted" role="status">{note || (picked.length > 1 ? tr('App xếp các từ này vào Danh sách chờ và quét lần lượt.') : at === REAL ? tr('Đây là chữ người làm video đã dùng. App không biết từ nào được tìm nhiều.') : who && list ? tr('AI chỉ gợi ý, chưa chắc nhiều người gõ đúng như vậy. Quét để xem video thật.') : who ? tr`Chỉ gửi từ khóa và tên nước cho ${who}.${fee}` : '')}</p>
      <button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button><button type="button" disabled={!picked.length || busy === 'viec'} onClick={() => void save()}><Icon n="save" />{tr('Lưu từ khóa')}</button>
      <button type="button" className="primary" disabled={!picked.length || busy === 'viec'} onClick={() => void scan()}><Icon n="play" />{picked.length ? tr`Quét ${picked.length} từ đã chọn` : tr('Quét')}</button></div>
  </Dialog>
}
