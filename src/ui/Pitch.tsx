import { type FormEvent, useEffect, useRef, useState } from 'react'
import { ANY, COUNTRIES, countryName } from '../core/places.ts'
import { LEVELS, type Pitch, pitchId, TOP } from '../core/pitch.ts'
import { AI_NAME } from '../core/prefs.ts'
import type { Idea } from '../core/types.ts'
import { Swap } from './Swap.tsx'
import { call, callLive, Dialog, Icon, Nation, useAi, useApp } from './lib.tsx'
import { Blank } from './Split.tsx'
import { tr } from '../core/lang.ts'

/** Mở hộp gợi ý 10 video. niche: ngách sẽ chứa ý tưởng. home: quay về nơi đã đưa chủ đề sang. */
export interface PitchReq { topic: string; country?: string; niche?: number; home?(): void }
const low = (s: string) => s.trim().toLowerCase()
/** Hộp cho người đã có chủ đề mà chưa biết làm video nào: mỗi dòng là một video cụ thể, dễ làm đứng trước. */
export function PitchDialog({ req, onClose }: { req: PitchReq; onClose(): void }) {
  const app = useApp(), { name: who, fee, want } = useAi(), [word, setWord] = useState(req.topic), [country, setCountry] = useState(req.country ?? ANY), [asked, setAsked] = useState<{ topic: string; country: string } | null>(null)
  const [saved, setSaved] = useState<Pitch[]>([]), [draft, setDraft] = useState<Pitch[] | null>(null), [busy, setBusy] = useState<'' | 'moi' | 'them' | 'luu'>(''), [error, setError] = useState(''), [picked, setPicked] = useState<string[]>([]), [own, setOwn] = useState<Set<string>>(new Set())
  const turn = useRef(0), live = useRef(true), list = draft ?? saved, fresh = !asked || low(word) !== low(asked.topic) || country !== asked.country, full = saved.length >= TOP
  async function run(topic: string, where: string, more: boolean) {
    const t = ++turn.current, ok = () => live.current && t === turn.current; setError(''); setDraft(null); setBusy(more ? 'them' : 'moi'); setAsked({ topic, country: where }); if (!more) { setSaved([]); setPicked([]) }
    try { const got = await callLive<Pitch[], Pitch[]>(pitchId(topic, where, more), l => { if (ok() && l.length) setDraft(l) }, 'pitch', topic, where, more); if (ok()) setSaved(got) } catch (e) { if (ok()) setError((e as Error).message) }
    if (ok()) { setDraft(null); setBusy('') }
  }
  useEffect(() => {
    live.current = true; void app.run(async () => {
      const [ideas, had] = await Promise.all([call<Idea[]>('ideas'), req.topic.trim() ? call<Pitch[]>('pitched', req.topic, country) : []]); if (!live.current) return; setOwn(new Set(ideas.map(i => low(i.title))))
      if (had.length) { setAsked({ topic: req.topic, country }); setSaved(had) } else if (req.topic.trim() && who) void run(req.topic, country, false)
    }); return () => { live.current = false }
  }, [])
  const submit = (e: FormEvent) => { e.preventDefault(); if (word.trim() && who && !busy) void run(word.trim(), country, !fresh && saved.length > 0) }
  const add = async () => {
    setBusy('luu'); await app.run(async () => {
      const l = saved.filter(p => picked.includes(p.title)), { ids, undo } = await call<{ ids: number[]; undo: number }>('addIdeas', l, req.niche ?? null)
      onClose(); if (req.niche === undefined) app.go('ytuong'); app.reload(true); app.undo(tr`Đã thêm ${ids.length} ý tưởng. Bấm Viết kịch bản ở một thẻ để bắt đầu.`, undo, tr('Đã bỏ các ý tưởng vừa thêm.'))
    }); if (live.current) setBusy('')
  }
  const note = !who ? '' : busy === 'moi' || busy === 'them' ? tr`${who} đang nghĩ video…` : !list.length ? tr`Chỉ gửi chủ đề và tên các ý tưởng bạn đã có cho ${who}.${fee}` : picked.length ? '' : tr('Mới bắt đầu thì chọn 1 hoặc 2 video ở mức Dễ làm.')
  return <Dialog title={tr('10 video để làm')} big onClose={onClose}>
    {req.home && <div className="steps" role="navigation" aria-label={tr('Cấp đang mở')}><span><button type="button" className="text" onClick={() => { onClose(); req.home!() }}>{tr('Chủ đề gợi ý')}</button><Icon n="right" /></span><b aria-current="page">{req.topic}</b></div>}
    <form className="join" id="muoi" onSubmit={submit}><input autoFocus={!req.topic} aria-label={tr('Chủ đề')} value={word} maxLength={200} onChange={e => setWord(e.target.value)} placeholder={tr('Ví dụ: các đế chế sụp đổ')} />
      <select aria-label={tr('Người xem ở đâu')} title={tr('Người xem ở đâu')} value={country} onChange={e => setCountry(e.target.value)}><option value={ANY}>{countryName(ANY)}</option>{COUNTRIES.map(c => <Nation key={c.code} c={c.code} />)}</select>
      <button className={fresh ? 'primary' : undefined} disabled={!word.trim() || !who || !!busy || (!fresh && full)}><Icon n={fresh || !saved.length ? 'ytuong' : 'add'} />{busy === 'moi' || busy === 'them' ? tr('Đang nghĩ…') : fresh || !saved.length ? tr('Gợi ý 10 video') : tr('Thêm video khác')}</button></form>
    {error && <p className="warn" role="alert">{error}<Swap error={error} again={() => { if (word.trim()) void run(word.trim(), country, !fresh && saved.length > 0) }} /></p>}
    <div className="found pitches" role="group" aria-label={tr('Video gợi ý')} aria-busy={!!busy}>
      {list.length ? <ul>{list.map((p, i) => { const half = !!draft && i === draft.length - 1, had = own.has(low(p.title)), on = picked.includes(p.title), typing = (k: boolean) => half && k ? 'typing' : undefined
        return <li key={i}><label className="phrase"><input type="checkbox" disabled={half || had || !!draft} checked={on} onChange={() => setPicked(l => on ? l.filter(t => t !== p.title) : [...l, p.title])} />
          <span><b className={typing(!p.angle)}>{p.title}</b>{p.angle && <span className={typing(!p.why)}>{p.angle}</span>}{(p.why || had) && <small>{p.why && <em data-level={p.level}>{tr(LEVELS[p.level])}</em>}{p.why && <span className={typing(true)}>{p.why}</span>}{had && <em>{tr('Đã có trong Ý tưởng')}</em>}</small>}</span></label></li> })}</ul>
        : busy === 'moi' ? <Blank n={8} two />
        : <div className="empty">{!who ? <><p>{tr('Cần một key AI để gợi ý.')}{want === 'gemini' && tr(' Key Gemini lấy miễn phí ở Google AI Studio.')}</p><button type="button" className="primary" onClick={() => { onClose(); app.go('caidat', 'key', want) }}><Icon n="chiakhoa" />{tr`Thêm key ${AI_NAME[want]}`}</button></>
          : <p>{tr('Gõ chủ đề bạn muốn làm, app đưa ra 10 video cụ thể kèm góc kể và độ khó. Dễ làm đứng trước.')}</p>}</div>}
    </div>
    <div className="acts"><p className="muted" role="status">{note}</p><button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button>
      <button type="button" className="primary" disabled={!picked.length || !!busy} onClick={() => void add()}><Icon n="add" />{picked.length ? tr`Đưa ${picked.length} video vào Ý tưởng` : tr('Đưa vào Ý tưởng')}</button></div></Dialog>
}
