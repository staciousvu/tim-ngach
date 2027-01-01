import { useEffect, useMemo, useState } from 'react'
import { langOf } from '../core/categories.ts'
import { EVERY, type Extra, type Kit, nextAt, readWords } from '../core/lineup.ts'
import { ANY, countryName } from '../core/places.ts'
import { DAYS } from '../core/prefs.ts'
import type { Bunch, Said, Terms, Word } from '../core/queueai.ts'
import type { Query, QueueItem } from '../core/types.ts'
import { langIn, langName, LANGS } from '../core/wiki.ts'
import type { Keyword } from '../core/words.ts'
import { spanText } from '../core/clock.ts'
import { CategoryPicker, catName } from './CategoryPicker.tsx'
import { call, Country, dateTime, Dialog, fmt, Icon, useAi, useApp } from './lib.tsx'
import { Menu } from './Menu.tsx'
import { Options, type ScanOptions } from './Options.tsx'
import { AskButton, AskState, useAsk, Words } from './QueueAi.tsx'
import { Blank } from './Split.tsx'
import { TranslateTopics } from './Translate.tsx'
import { tr } from '../core/lang.ts'

const MAX = 30, PERIOD = Object.fromEntries(DAYS) as Record<number, string>
export const everyText = (n: number) => n === 1 ? tr('Mỗi ngày') : n === 7 ? tr('Mỗi tuần') : tr('Hai tuần một lần')
type When = '' | 'toi' | 'sang' | 'chon'
interface Draft { mode: 'tukhoa' | 'chude'; text: string; ids: string[]; o: ScanOptions | null; usual: string; group: string; when: When; at: string; every: number; bunches: Bunch[] | null; terms: Record<string, Terms>; say: string; pool: Word[]; /** Lựa chọn trước khi AI đặt theo lời người dùng, để trả lại. */ before: { o: ScanOptions; group: string } | null; set: string }
const EMPTY: Draft = { mode: 'tukhoa', text: '', ids: [], o: null, usual: '', group: '', when: '', at: '', every: 0, bunches: null, terms: {}, say: '', pool: [], before: null, set: '' }
// Giữ phần đang gõ khi người dùng sang trang khác rồi quay lại.
let draft = EMPTY
/** Còn chữ đang gõ dở thì mở sẵn khung thêm. */
export const unfinished = () => !!draft.text.trim() || draft.ids.length > 0 || draft.pool.length > 0
const low = (s: string) => s.toLowerCase(), local = (t: number) => { const d = new Date(t); return new Date(t - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16) }

/** Khung thêm từ khóa: một ô danh sách để gõ hoặc dán, AI ngồi bên cạnh, rồi tới lựa chọn quét. items: danh sách đang có, để báo từ đã quét. usual: một mục thường mất bao nhiêu giây. onDone: đã thêm xong. */
export function QueueAdd({ items, usual: pace, onDone, onClose }: { items: QueueItem[]; usual: number | null; onDone(): void; onClose: (() => void) | null }) {
  const app = useApp(), { name: who, fee } = useAi(), [d, setD] = useState(draft), [choosing, setChoosing] = useState(false), [busy, setBusy] = useState(false), [from, setFrom] = useState<'luu' | 'len' | null>(null), [kits, setKits] = useState<Kit[]>([]), [naming, setNaming] = useState<string | null>(null)
  const set = (p: Partial<Draft>) => { draft = { ...draft, ...p }; setD(draft) }
  const talk = useAsk<Said>('loi'), deeper = useAsk<Word[]>('thieu', 'thieu:them'), turn = useAsk<Terms[]>('dich'), sort = useAsk<Bunch[]>('nhom', 'nhom:them')
  useEffect(() => { void call<Kit[]>('kits').then(setKits, () => {}) }, [])
  const lines = useMemo(() => readWords(d.text), [d.text]), mine = new Set(lines.map(low)), n = d.mode === 'tukhoa' ? lines.length : d.ids.length, twice = d.text.split('\n').filter(l => l.trim()).length - lines.length
  // Chưa chỉnh gì, hoặc vừa đổi mặc định trong Cài đặt, thì dùng mặc định.
  const usual = JSON.stringify(app.boot.prefs.scan), o = d.o && d.usual === usual ? d.o : app.boot.prefs.scan, { countries, ...rest } = o, places = countries.length ? countries : [ANY]
  const setO = (p: Partial<ScanOptions>) => set({ o: { ...o, ...p }, usual }), write = (l: string[]) => set({ text: l.join('\n') }), append = (l: string[]) => { const had = new Set(readWords(draft.text).map(low)); set({ text: [...readWords(draft.text), ...l.filter(t => !had.has(low(t)))].join('\n') }) }
  const old = useMemo(() => new Set(items.flatMap(i => Object.values(i.query.terms).map(low))), [items]), seen = lines.filter(t => old.has(low(t)))

  // AI gợi ý. Bấm Tìm thêm góc khác thì nối vào sau các từ đã có.
  const suggested = talk.busy || (talk.got && !d.pool.length) ? (talk.shown as Said | null)?.words ?? [] : [...d.pool, ...(deeper.busy ? (deeper.shown as Word[] | null) ?? [] : [])], writing = (talk.busy && !!talk.part) || (deeper.busy && !!deeper.part), fresh = suggested.filter(w => !mine.has(low(w.text)))
  const flip = (t: string, on: boolean) => on ? append([t]) : write(lines.filter(l => low(l) !== low(t)))
  async function ask(say = d.say) {
    if (!say.trim() || talk.busy || deeper.busy) return; set({ say, pool: [], before: null, set: '' }); deeper.clear()
    const r = await talk.ask({ text: say, country: countries[0] ?? ANY, had: readWords(draft.text) }) as Said | undefined; if (!r) return
    const told = [r.countries.map(countryName).join(', '), r.days ? tr`đăng trong ${tr(PERIOD[r.days] ?? '')}` : '', r.group && tr`nhóm “${r.group}”`].filter(Boolean).join(', ')
    set({ pool: r.words, ...(told && { before: { o, group: draft.group }, set: told, group: r.group || draft.group, o: { ...o, ...(r.countries.length && { countries: r.countries }), ...(r.days && { days: r.days }) }, usual }) })
    app.mew(tr`AI gợi ý xong ${r.words.length} từ khóa rồi đó!`)
  }
  const more = async () => { const r = await deeper.ask({ words: [...new Set([...draft.pool.map(w => w.text), ...readWords(draft.text)])].slice(0, 100), country: countries[0] ?? ANY }) as Word[] | undefined; if (r) { set({ pool: [...draft.pool, ...r.filter(w => !draft.pool.some(p => low(p.text) === low(w.text)))] }); deeper.clear() } }

  // Mỗi nước một thứ tiếng: mỗi tiếng một cột, sửa được trước khi thêm.
  const tongues = [...new Set(countries.map(langOf))], canTurn = d.mode === 'tukhoa' && lines.length > 0 && countries.length > 0 && (tongues.some(l => l !== 'en') || lines.some(t => /[^\x00-\x7f]/.test(t))), head = (l: string) => countries.filter(c => langOf(c) === l)
  const said = (t: string, l: string) => { const live = turn.busy && turn.x?.words ? (turn.shown as Terms[] | null)?.[turn.x.words.indexOf(t)] : undefined; return d.terms[low(t)]?.[head(l)[0]!] ?? live?.[head(l)[0]!] ?? '' }
  const raw = canTurn ? lines.filter(t => tongues.some(l => !said(t, l))) : [], turned = canTurn && lines.some(t => tongues.some(l => said(t, l))), hand = (t: string, l: string, v: string) => set({ terms: { ...draft.terms, [low(t)]: { ...draft.terms[low(t)], ...Object.fromEntries(head(l).map(c => [c, v])) } } })
  const translate = async () => { const words = raw.slice(0, 200), r = await turn.ask({ words, countries }) as Terms[] | undefined; if (!r) return; const next = { ...draft.terms }; words.forEach((t, i) => { if (r[i] && Object.keys(r[i]).length) next[low(t)] = { ...next[low(t)], ...r[i] } }); set({ terms: next }); app.mew(tr('Dịch xong rồi, bạn xem lại nhé!')) }

  // Chia nhóm. Từ bị xóa khỏi ô thì cũng rời nhóm.
  const split = (d.bunches ?? (sort.busy ? sort.shown as Bunch[] | null : null))?.map(b => ({ ...b, words: b.words.filter(w => mine.has(low(w))) })).filter(b => b.words.length) ?? null
  const group = async () => { const r = await sort.ask({ words: lines.slice(0, 200) }) as Bunch[] | undefined; if (r) { set({ bunches: r }); app.mew(tr`Chia thành ${r.filter(b => b.name).length} nhóm rồi nha!`) } }

  const after = d.when === 'chon' ? Date.parse(d.at) || 0 : d.when ? nextAt(d.when, Date.now()) : 0, ready = n > 0 && rest.durations.length > 0 && !(d.when === 'chon' && after <= Date.now())
  const query = (t: string): Query => ({ terms: Object.fromEntries(places.map(c => [c, (d.terms[low(t)]?.[c] ?? '').trim() || t])), ...rest })
  async function add() {
    setBusy(true); const extra = (group: string): Extra => ({ ...(group.trim() && { group }), ...(d.every && { every: d.every }), ...(after && { after }) })
    await app.run(async () => {
      const inside = new Set(split?.flatMap(b => b.words.map(low)) ?? [])
      const sets = d.mode === 'chude' ? [{ list: await Promise.all(d.ids.map(async id => { const t = await call<Record<string, string>>('terms', id); return { terms: Object.fromEntries(places.map(c => [c, t[c]!])), ...rest } })), extra: extra(d.group) }]
        : split ? [...split.flatMap(b => rowsOf(b.words, extra(b.name || d.group))), ...rowsOf(lines.filter(t => !inside.has(low(t))), extra(d.group))] : rowsOf(lines, extra(d.group))
      const { added, undo } = await call<{ added: number; undo: number }>('queueFill', sets.filter(s => s.list.length))
      app.undo(added ? tr`Đã thêm ${added} mục vào danh sách chờ.` : tr('Các mục này đã có trong danh sách chờ.'), undo, tr('Đã bỏ các mục vừa thêm.'))
      set({ ...EMPTY, mode: d.mode, o: d.o, usual: d.usual }); talk.clear(); deeper.clear(); turn.clear(); sort.clear(); onDone()
    }); setBusy(false)
  }
  /** Nghĩa của từ khóa: chữ người dùng gõ khi nó đã được dịch, không thì nghĩa AI viết kèm. */
  const meanOf = (t: string, q: Query) => { const first = Object.values(q.terms)[0]!; return low(first) !== low(t) ? t : d.pool.find(w => low(w.text) === low(t))?.vi ?? '' }, rowsOf = (l: string[], x: Extra) => l.map(t => { const q = query(t); return { list: [q], extra: { ...x, mean: meanOf(t, q) } } })
  const openFile = () => app.run(async () => { const f = await call<{ name: string; words: string[] } | null>('wordsFromFile'); if (!f) return; if (!f.words.length) return app.toast(tr`File "${f.name}" không có từ khóa nào đọc được.`, true); append(f.words); app.toast(tr`Đã lấy ${fmt(f.words.length)} từ khóa từ "${f.name}".`) })
  const shape = ({ name: _, ...k }: Kit) => JSON.stringify([k.countries.toSorted(), k.days, k.durations, k.order]), now = shape({ name: '', ...o }), kit = kits.find(k => shape(k) === now), keepKits = (l: Kit[]) => app.run(async () => setKits(await call('setKits', l)))
  const groups = [...new Set(items.flatMap(i => i.group ?? []))]

  return <form className="scan q-add" onSubmit={e => { e.preventDefault(); if (ready && !busy) void add() }}>
    <div className="q-head"><div className="tabs" role="group" aria-label={tr('Thêm từ')}>{([['tukhoa', tr('Từ khóa')], ['chude', tr('Thể loại')]] as const).map(([m, t]) => <button type="button" key={m} aria-pressed={d.mode === m} onClick={() => set({ mode: m })}>{t}</button>)}</div>
      {onClose && <button type="button" className="ghost" onClick={onClose}><Icon n="up" />{tr('Thu gọn')}</button>}</div>
    {d.mode === 'tukhoa' ? <div className="q-cols">
      <section><label className="block">{tr('Danh sách sẽ thêm, mỗi dòng một từ khóa')}<textarea rows={9} value={d.text} spellCheck={false} onChange={e => set({ text: e.target.value })} placeholder={tr('Gõ, hoặc dán từ Excel và bất cứ đâu')}
          onPaste={e => { const t = e.clipboardData.getData('text'); if (!/\t|^\s*([-*•]|\d+[.)])\s/m.test(t)) return; e.preventDefault(); append(readWords(t)) }} /></label>
        <div className="q-under"><Menu icon="import" label={tr('Lấy từ chỗ khác')} start items={[{ icon: 'import', text: tr('Mở file CSV'), note: tr('vidIQ, Google Trends, Excel'), run: () => void openFile() }, { icon: 'tukhoa', text: tr('Từ khóa đã lưu'), run: () => setFrom('luu') }, { icon: 'doben', text: tr('Chủ đề đang lên'), note: tr('Theo Wikipedia'), run: () => setFrom('len') }]} />
          <p className="muted" aria-live="polite">{lines.length ? tr`${fmt(lines.length)} từ khóa` : tr('Chưa có từ khóa nào')}{twice > 0 && lines.length > 0 && tr`, đã bỏ ${twice} dòng trùng`}</p>{lines.length > 0 && <button type="button" className="text" onClick={() => set({ text: '', bunches: null })}>{tr('Xóa hết')}</button>}</div>
        {seen.length > 0 && <p className="q-seen"><Icon n="info" /><span>{tr`${seen.length} từ đã có trong danh sách chờ: ${seen.slice(0, 3).join(', ')}${seen.length > 3 ? '…' : ''}`}</span><button type="button" className="text" onClick={() => write(lines.filter(t => !old.has(low(t))))}>{tr('Bỏ các từ này')}</button></p>}</section>
      <section className="q-ai" aria-busy={talk.busy || deeper.busy}><h3><Icon n="ai" />{tr('Chưa biết gõ gì? Nhờ AI')}</h3>
        <div className="join"><input aria-label={tr('Chủ đề hoặc điều bạn muốn quét')} value={d.say} maxLength={2000} placeholder={tr('Gõ chủ đề, hoặc nói bạn muốn quét gì')} onChange={e => set({ say: e.target.value })} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); if (who) void ask() } }} /><AskButton text={tr('Gợi ý')} off={!d.say.trim() || talk.busy || deeper.busy} run={() => void ask()} /></div>
        <AskState a={talk} sent={tr`Đã gửi lời của bạn cho ${who ?? 'AI'}`} now={tr`${who ?? 'AI'} đang viết từ khóa thứ ${(talk.shown as Said | null)?.words.length ?? 0}…`} /><AskState a={deeper} sent={tr`Đã gửi các từ đang có cho ${who ?? 'AI'}`} now={tr`${who ?? 'AI'} đang tìm góc khác…`} />
        {d.set && <p className="q-seen"><Icon n="check" /><span>{tr`App đã đặt theo lời bạn: ${d.set}.`}</span>{d.before && <button type="button" className="text" onClick={() => set({ o: d.before!.o, usual, group: d.before!.group, before: null, set: '' })}>{tr('Trả lại như cũ')}</button>}</p>}
        {suggested.length > 0 ? <Words list={suggested} writing={writing} has={t => mine.has(low(t))} flip={flip} /> : talk.busy ? <Blank n={5} two /> : <div className="q-try"><p className="muted">{tr('Ví dụ:')}</p>{[tr('hãng đồ ăn nhanh'), tr('10 từ khóa về lịch sử La Mã ở Mỹ và Anh, 3 tháng gần đây'), tr('các vụ mất tích bí ẩn ở Nhật')].map(t => <button type="button" key={t} className="text" onClick={() => who ? void ask(t) : set({ say: t })}>{t}</button>)}</div>}
        {suggested.length > 0 && !talk.busy && <div className="q-under">{fresh.length > 0 && !writing && <button type="button" onClick={() => append(fresh.map(w => w.text))}><Icon n="check" />{tr`Lấy cả ${fresh.length} từ`}</button>}<button type="button" className="ghost" disabled={deeper.busy} onClick={() => void more()}><Icon n="add" />{tr('Tìm thêm góc khác')}</button></div>}
        {who && !suggested.length && !talk.busy && <p className="q-fine muted">{tr`Chỉ gửi chữ bạn gõ và tên nước cho ${who}.${fee}`}</p>}</section></div>
      : <div className="chosen"><button type="button" onClick={() => setChoosing(true)}><Icon n="filter" />{d.ids.length ? tr('Đổi thể loại') : tr('Chọn thể loại')}</button><p className="muted">{d.ids.length ? d.ids.map(catName).join('; ') : tr`Tối đa ${MAX} thể loại mỗi lần. App điền từ khóa cho từng nước.`}</p></div>}

    <div className="q-set"><h3>{tr('Quét thế nào')}</h3><div className="chips">{kits.map(k => <button type="button" key={k.name} aria-pressed={k === kit} title={[k.countries.map(countryName).join(', ') || tr('Mọi nước'), tr(PERIOD[k.days] ?? '')].join(', ')} onClick={() => setO({ countries: k.countries, days: k.days, durations: k.durations, order: k.order })}>{k.name}</button>)}
        {naming !== null ? <span className="join"><input autoFocus aria-label={tr('Tên mẫu')} value={naming} maxLength={40} placeholder={tr('Ví dụ: Nhật, 3 tháng')} onChange={e => setNaming(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setNaming(null) } if (e.key === 'Enter') { e.preventDefault(); if (naming.trim()) { void keepKits([{ name: naming, ...o }, ...kits]); setNaming(null) } } }} /><button type="button" disabled={!naming.trim()} onClick={() => { void keepKits([{ name: naming, ...o }, ...kits]); setNaming(null) }}><Icon n="save" />{tr('Lưu mẫu')}</button></span>
          : kit ? <button type="button" className="ghost" onClick={() => void keepKits(kits.filter(k => k !== kit))}><Icon n="del" />{tr`Xóa mẫu "${kit.name}"`}</button> : <button type="button" className="ghost" onClick={() => setNaming('')}><Icon n="save" />{tr('Lưu lựa chọn này thành mẫu')}</button>}</div></div>
    <Options v={o} set={setO}>
      <label className="field">{tr('Khi nào quét')}<select value={d.when} onChange={e => { const when = e.target.value as When; set({ when, ...(when === 'chon' && !d.at && { at: local(nextAt('toi', Date.now())) }) }) }}><option value="">{tr('Ngay khi tới lượt')}</option><option value="toi">{tr('Tối, lúc 21:00')}</option><option value="sang">{tr('Sáng, lúc 7:00')}</option><option value="chon">{tr('Chọn giờ…')}</option></select></label>
      {d.when === 'chon' && <label className="field">{tr('Giờ quét')}<input type="datetime-local" value={d.at} min={local(Date.now())} onChange={e => set({ at: e.target.value })} /></label>}
      <label className="field">{tr('Quét lặp lại')}<select value={d.every} onChange={e => set({ every: +e.target.value })}><option value={0}>{tr('Không lặp')}</option>{EVERY.map(x => <option key={x} value={x}>{everyText(x)}</option>)}</select></label>
      <label className="field">{tr('Nhóm')}<input list="q-groups" value={d.group} maxLength={60} placeholder={tr('Không bắt buộc')} onChange={e => set({ group: e.target.value })} /><datalist id="q-groups">{groups.map(g => <option key={g} value={g} />)}</datalist></label>
    </Options>
    {d.mode === 'chude' && <TranslateTopics ids={d.ids} countries={countries} onDone={() => {}} />}

    {canTurn && <section className="q-turn" aria-busy={turn.busy}><div className="q-under"><Icon n="dich" /><p><b>{tr('Mỗi nước một thứ tiếng')}</b><small>{turned && !raw.length ? tr('Xem lại bản dịch, sửa thẳng trong ô nếu cần.') : tr('Quét bằng tiếng của từng nước thì ra nhiều video bản xứ hơn. Không dịch thì app dùng đúng chữ bạn gõ.')}</small></p><span className="grow" />{raw.length > 0 && !turn.busy && <AskButton text={turned ? tr`Dịch ${raw.length} từ còn lại` : tr`Dịch ${raw.length} từ khóa`} run={() => void translate()} />}</div>
      <AskState a={turn} sent={tr`Đã gửi từ khóa cho ${who ?? 'AI'}`} now={tr`${who ?? 'AI'} đang dịch, xong ${((turn.shown as Terms[] | null) ?? []).filter(t => Object.keys(t).length).length} trong ${turn.x?.words?.length ?? 0} từ khóa…`} at={((turn.shown as Terms[] | null) ?? []).filter(t => Object.keys(t).length).length} total={turn.x?.words?.length ?? 0} />
      {(turned || turn.busy) && <div className="scroll"><table className="q-table"><thead><tr><th>{tr('Từ khóa')}</th>{tongues.map(l => <th key={l}><Country list={head(l)} max={2} /></th>)}</tr></thead><tbody>{lines.map(t => <tr key={low(t)}><td>{t}</td>{tongues.map(l => <td key={l}><input aria-label={tr`${t} ở ${countryName(head(l)[0]!)}`} value={said(t, l)} maxLength={200} disabled={turn.busy} placeholder={turn.busy ? '…' : t} onChange={e => hand(t, l, e.target.value)} /></td>)}</tr>)}</tbody></table></div>}</section>}
    {d.mode === 'tukhoa' && (lines.length >= 4 || sort.busy) && <section className="q-turn" aria-busy={sort.busy}><div className="q-under"><Icon n="folder" /><p><b>{tr('Chia thành nhóm')}</b><small>{split ? tr('Sửa tên nhóm thẳng trong ô. Mỗi nhóm có tiến độ riêng.') : tr('AI đọc các từ khóa rồi gom những từ cùng chủ đề vào một nhóm có tên.')}</small></p><span className="grow" />{!sort.busy && (split ? <button type="button" className="ghost" onClick={() => { set({ bunches: null }); sort.clear() }}><Icon n="clear" />{tr('Bỏ chia nhóm')}</button> : <AskButton text={tr('Chia nhóm bằng AI')} run={() => void group()} />)}</div>
      <AskState a={sort} sent={tr`Đã gửi ${lines.length} từ khóa cho ${who ?? 'AI'}`} now={tr`${who ?? 'AI'} đang chia nhóm…`} />
      {split && <ul className="q-bunches">{split.map((b, i) => <li key={i}><input aria-label={tr('Tên nhóm')} value={b.name} maxLength={60} disabled={sort.busy} placeholder={tr('Không có nhóm')} onChange={e => set({ bunches: split.map((x, k) => k === i ? { ...x, name: e.target.value } : x) })} /><p className="muted">{b.words.join(', ')}</p></li>)}</ul>}</section>}

    <div className="go"><button className="primary" disabled={!ready || busy}><Icon n="add" />{busy ? tr('Đang thêm…') : n ? tr`Thêm ${n} mục` : tr('Thêm vào danh sách')}</button>
      <p className="muted">{!rest.durations.length ? tr('Chọn ít nhất một độ dài.') : d.when === 'chon' && after <= Date.now() ? tr('Giờ quét phải ở phía trước.') : after ? tr`App quét lúc ${dateTime(after)}, miễn là app đang mở hoặc chạy nền.` : !n ? tr('Thêm từ khóa trước, rồi app tự quét lần lượt.') : pace ? tr`Quét hết khoảng ${spanText(n * (pace + 2))}.` : tr('App quét lần lượt, bạn cứ làm việc khác.')}</p></div>
    {choosing && <CategoryPicker now={d.ids} max={MAX} onClose={() => setChoosing(false)} onPick={ids => { setChoosing(false); set({ ids }) }} />}
    {from && <Source kind={from} old={old} onClose={() => setFrom(null)} onPick={l => { setFrom(null); append(l); app.toast(tr`Đã lấy ${l.length} từ khóa.`) }} />}
  </form>
}

/** Chọn từ khóa đã lưu, hoặc chủ đề đang được đọc nhiều hơn hẳn trên Wikipedia. */
function Source({ kind, old, onPick, onClose }: { kind: 'luu' | 'len'; old: Set<string>; onPick(l: string[]): void; onClose(): void }) {
  const [lang, setLang] = useState<string>(LANGS.includes(localStorage.wiki) ? localStorage.wiki : 'en'), [list, setList] = useState<{ text: string; note: string }[] | null>(null), [error, setError] = useState(''), [picked, setPicked] = useState<Set<string>>(new Set()), app = useApp()
  useEffect(() => {
    let live = true; setList(null); setError(''); setPicked(new Set())
    const got = kind === 'luu' ? call<Keyword[]>('keywords').then(l => l.map(k => ({ text: k.text, note: k.country ? countryName(k.country) : tr('Mọi nước') }))) : call<{ list: { title: string; about: string }[] }>('wikiRising', lang).then(r => r.list.map(x => ({ text: x.title, note: x.about })))
    got.then(l => { if (live) setList([...new Map(l.map(x => [low(x.text), x])).values()]) }, e => { if (live) setError((e as Error).message) }); return () => { live = false }
  }, [kind, lang])
  const flip = (t: string) => setPicked(s => { const n = new Set(s); if (!n.delete(t)) n.add(t); return n }), all = !!list?.length && picked.size === list.length
  return <Dialog title={kind === 'luu' ? tr('Từ khóa đã lưu') : tr('Chủ đề đang lên')} onClose={onClose}>
    {kind === 'len' && <label className="inline">{tr('Wikipedia')}<select value={lang} onChange={e => setLang(e.target.value)}>{LANGS.map(l => <option key={l} value={l}>{langName(l)}</option>)}</select></label>}
    {error ? <p className="warn" role="alert">{error}</p> : !list ? <><p className="muted" role="status">{kind === 'len' ? tr`Đang xem bài nào được đọc nhiều hơn hẳn trên Wikipedia ${langIn(lang)}…` : tr('Đang đọc…')}</p><Blank n={6} two /></>
      : list.length ? <div className="q-words tall">{list.map(x => <label key={x.text} className="phrase"><input type="checkbox" checked={picked.has(x.text)} onChange={() => flip(x.text)} /><span><span>{x.text}</span><small>{[x.note, old.has(low(x.text)) && tr('đã có trong danh sách chờ')].filter(Boolean).join(', ')}</small></span></label>)}</div>
      : <div className="empty"><p>{kind === 'luu' ? tr('Bạn chưa lưu từ khóa nào.') : tr('Chưa lấy được danh sách. Thử ngôn ngữ khác.')}</p>{kind === 'luu' && <button type="button" onClick={() => { onClose(); app.go('tukhoa') }}><Icon n="tukhoa" />{tr('Mở trang Từ khóa')}</button>}</div>}
    <div className="acts">{!!list?.length && <button type="button" className="ghost" onClick={() => setPicked(all ? new Set() : new Set(list.map(x => x.text)))}><Icon n={all ? 'clear' : 'check'} />{all ? tr('Bỏ chọn hết') : tr('Chọn hết')}</button>}<button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button><button type="button" className="primary" disabled={!picked.size} onClick={() => onPick([...picked])}><Icon n="add" />{picked.size ? tr`Lấy ${picked.size} từ` : tr('Lấy')}</button></div></Dialog>
}
