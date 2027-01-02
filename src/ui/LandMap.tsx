import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { lasting, moveText, rank } from '../core/hunt.ts'
import { groupName, groupOf, type Land, type Picked, TONGUE_LANDS } from '../core/lands.ts'
import { countryName } from '../core/places.ts'
import { wikiLang } from '../core/wiki.ts'
import { COLS, dots, LINES, SPOT, spread } from '../core/worldmap.ts'
import { Flag, Icon } from './lib.tsx'
import type { LandState } from './landstore.ts'
import { Perch } from './Perch.tsx'
import { DIR } from './Probe.tsx'
import { tr } from '../core/lang.ts'

const LAND = Object.entries(dots()), GAP = 30
/** Mức quan tâm viết thành chữ, để không phải nhìn màu mới biết. */
export const levelText = (n: number | undefined) => n === undefined ? tr('Đang đọc số') : n === 0 ? tr('Chưa có số') : [tr('Rất ít'), tr('Ít'), tr('Vừa'), tr('Nhiều'), tr('Nhiều nhất')][n - 1]!
/** Đã hỏi Wikipedia xong mà tiếng này không có bài. */
export const missing = (s: LandState, lang: string) => s.list.length > 0 && !s.list.some(t => t.lang === lang)

/** Một ghim trên bản đồ. what: nước này thế nào, đọc được cả khi không nhìn màu. perch: mèo chạy tới ghim này, mỗi mã một lần. */
export interface Dot { code: string; level: number | undefined; what: string; on: boolean; none?: boolean; wait?: boolean; settled?: boolean; perch?: string; run(): void }
/** Bản đồ chấm tròn, dùng cho lúc mới vào trang và lúc đang so một chủ đề. shade: màu của từng nước. lit: nước đang xem thì chấm to hơn. Ghim đứng trước ít bị đẩy lệch hơn. */
export function Atlas({ pins, shade, lit, children }: { pins: Dot[]; shade(code: string): number | undefined; lit(code: string): boolean; /** Chú thích màu. */ children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(620), codes = pins.map(p => p.code).join(); useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.max(280, Math.floor(e!.contentRect.width)))); o.observe(box.current!); return () => o.disconnect() }, [])
  const at = useMemo(() => spread(codes.split(',').filter(Boolean).map(code => ({ code, x: SPOT[code]![0] + .5, y: SPOT[code]![1] + .5 })), GAP / w * COLS, COLS, LINES), [codes, w])
  return <figure className="atlas"><div ref={box} style={{ aspectRatio: `${COLS}/${LINES}` }}>
    <svg viewBox={`0 0 ${COLS} ${LINES}`} aria-hidden="true">{LAND.map(([code, d]) => <path key={code} d={d} data-level={code ? shade(code) : undefined} data-on={!!code && lit(code) || undefined} />)}</svg>
    {pins.map((p, i) => { const { x, y } = at[i]!; return <button key={p.code} type="button" className="pin" style={{ left: `${x / COLS * 100}%`, top: `${y / LINES * 100}%`, '--x': Math.round(x / COLS * 100) } as CSSProperties} data-level={p.level} data-none={p.none || undefined} data-wait={p.wait || undefined} aria-pressed={p.on} aria-label={`${countryName(p.code)}: ${p.what}`} onClick={p.run}><Flag c={p.code} />{p.settled && <i className="flagpole" title={tr('Nước đã chốt')}><Icon n="co" /></i>}<span>{countryName(p.code)}: {p.what}</span>{p.perch && <Perch key={p.perch} id={p.perch} />}</button> })}</div>
    <figcaption>{children}</figcaption></figure>
}
/** Năm bậc màu kèm tên hai đầu. */
export const Shades = ({ name, low, high }: { name: string; low: string; high: string }) => <><span>{name}</span><span>{low}</span>{[1, 2, 3, 4, 5].map(n => <i key={n} data-level={n} />)}<span>{high}</span></>

/** Bản đồ của một chủ đề. Mỗi thứ tiếng một ghim, mở nhóm nào thì các nước trong nhóm đó hiện đủ. Màu theo mức quan tâm. */
export function LandMap({ s, level, often, picked, best, pick }: { s: LandState; level: Record<string, number>; often: string[]; picked: Picked | undefined; /** Nước mèo chạy tới. */ best: string; pick(country: string, lang: string): void }) {
  const pins = TONGUE_LANDS.flatMap(({ lang }) => { const l = groupOf(lang, often), land = s.lands[lang], none = missing(s, lang), what = none ? tr('chưa có bài') : land ? `${levelText(level[lang])}, ${moveText(land.sig)}` : tr('Đang đọc số'); return (lang === s.lang ? l : l.slice(0, 1)).map((code): Dot => ({ code, level: level[lang], what, on: code === s.country, none, wait: !none && !(lang in s.lands), settled: picked?.country === code, perch: best === code && s.topic ? `nuoc:${s.topic.lang}:${s.topic.title}|${code}` : undefined, run: () => pick(code, lang) })) })
  return <Atlas pins={pins} shade={c => level[wikiLang(c)]} lit={c => wikiLang(c) === s.lang}><Shades name={tr('Mức quan tâm')} low={tr('ít')} high={tr('nhiều')} /><small>{tr('So với tổng lượt đọc của từng thứ tiếng. Bản đồ chỉ để chỉ chỗ, không vẽ biên giới và đảo nhỏ.')}</small></Atlas>
}

const FIRST = 6
/** Bảng xếp các nước, cùng số với bản đồ. */
export function LandRank({ s, level, pick }: { s: LandState; level: Record<string, number>; pick(lang: string): void }) {
  const [by, setBy] = useState<'nhieu' | 'len'>('nhieu'), [all, setAll] = useState(false), read = s.list.flatMap(t => s.lands[t.lang] ?? []), rows = [...read].sort((a, b) => by === 'nhieu' ? (b.share ?? 0) - (a.share ?? 0) : rank(b.sig) - rank(a.sig) || b.sig.change - a.sig.change), none = TONGUE_LANDS.filter(g => missing(s, g.lang) || s.lands[g.lang] === null)
  if (!read.length) return null
  const line = (l: Land) => <li key={l.lang}><button type="button" aria-pressed={l.lang === s.lang} onClick={() => pick(l.lang)}><Flag c={groupOf(l.lang, [])[0]!} /><b>{groupName(l.lang)}</b><span className="bars" title={levelText(level[l.lang])}>{[1, 2, 3, 4, 5].map(n => <i key={n} data-level={n <= (level[l.lang] ?? 0) ? level[l.lang] : undefined} />)}<span className="sr">{levelText(level[l.lang])}</span></span><span className="move" data-dir={l.sig.dir}><Icon n={DIR[l.sig.dir]} />{moveText(l.sig)}</span><span className="move" data-dir={lasting(l.sig) ? 'len' : undefined}><Icon n={lasting(l.sig) ? 'doben' : 'hieuung'} />{l.sig.label}</span></button></li>
  return <section className="landrank" aria-label={tr('Xếp các nước')}><div className="bar"><div className="tabs" role="group" aria-label={tr('Xếp theo')}><button type="button" aria-pressed={by === 'nhieu'} onClick={() => setBy('nhieu')}>{tr('Quan tâm nhiều nhất')}</button><button type="button" aria-pressed={by === 'len'} onClick={() => setBy('len')}>{tr('Vừa lên vừa bền')}</button></div></div>
    <ol>{rows.slice(0, all ? undefined : FIRST).map(line)}</ol>
    {(rows.length > FIRST || none.length > 0) && <p className="muted">{rows.length > FIRST && <button type="button" className="text" onClick={() => setAll(!all)}><Icon n={all ? 'up' : 'down'} />{all ? tr('Thu gọn') : tr`Xem cả ${rows.length} nhóm nước`}</button>}{!s.doing && none.length > 0 && <span>{tr`Chưa có bài: ${none.map(g => groupName(g.lang)).join(', ')}.`}</span>}</p>}</section>
}
