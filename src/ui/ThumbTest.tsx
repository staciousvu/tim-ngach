import { useEffect, useMemo, useRef, useState } from 'react'
import { matcher, sortRows } from '../core/filters.ts'
import type { Niche, NicheItem, Query, Row, ScanResult, Video } from '../core/types.ts'
import { call, date, dur, fmt, Icon, useApp, weight } from './lib.tsx'
import { locale, tr } from '../core/lang.ts'

interface Pic { id: number; src: string; w: number; h: number; size: number; name: string }
type Kind = 'lon' | 'nho'
const SHOWN = 5, MAX = 4
/** Đọc ảnh ngay trong app và thu nhỏ để xem cho nhẹ. Ảnh gốc không bị đụng tới, không gửi đi đâu. */
async function open(f: File, id: number): Promise<Pic> {
  if (!/^image\/(jpeg|png|webp|gif|bmp)$/.test(f.type)) throw new Error(tr`"${f.name}" không phải ảnh JPG hoặc PNG.`)
  const b = await createImageBitmap(f).catch(() => { throw new Error(tr`Không đọc được ảnh "${f.name}".`) }), k = Math.min(1, 1280 / b.width), c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k)); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height)
  return { id, src: c.toDataURL('image/jpeg', 0.92), w: b.width, h: b.height, size: f.size, name: f.name }
}

export function ThumbTest({ on, result, target }: { on: boolean; result: { data: ScanResult; query: Query | null } | null; target: { text: string; rows?: Row[]; seq: number } | null }) {
  const app = useApp(), [title, setTitle] = useState(''), [pics, setPics] = useState<Pic[]>([]), [cur, setCur] = useState(0), [kind, setKind] = useState<Kind>('lon'), [spot, setSpot] = useState(1), [skip, setSkip] = useState(0), [text, setText] = useState('')
  const [from, setFrom] = useState(''), [stock, setStock] = useState<Row[]>([]), [niches, setNiches] = useState<Niche[]>([]), [mine, setMine] = useState<Video[]>([]), [over, setOver] = useState(false), [cut, setCut] = useState<boolean | null>(null)
  const file = useRef<HTMLInputElement>(null), phones = useRef<HTMLDivElement>(null), seq = useRef(0)
  const [beside, setBeside] = useState<Row[]>([])
  useEffect(() => { if (!target) return; if (target.text) setTitle(target.text.slice(0, 100)); if (target.rows) { setBeside(target.rows); setFrom('canh'); setText('') } }, [target])
  useEffect(() => { if (on) void app.run(async () => { setStock(await call('stock')); setNiches(await call('niches')) }) }, [on, app.changed])
  const source = from || (result?.data.rows.length ? 'quet' : 'kho')
  useEffect(() => { setMine([]); if (source.startsWith('ngach:')) void app.run(async () => setMine((await call<{ items: NicheItem[] }>('niche', +source.slice(6))).items.flatMap(i => i.video ?? []))) }, [source, app.changed])
  const all = useMemo(() => {
    const rows: Row[] = source === 'canh' ? beside : source === 'quet' ? result?.data.rows ?? [] : source === 'kho' ? stock : mine.map(video => ({ country: '', video, channel: null })), m = matcher(text)
    return [...new Map(sortRows(rows, 'views').filter(r => m(r.video.title)).map(r => [r.video.id, r])).values()].slice(0, 100)
  }, [source, result, stock, mine, beside, text])
  useEffect(() => setSkip(0), [source, text])
  const near = Array.from({ length: Math.min(SHOWN, all.length) }, (_, i) => all[(skip + i) % all.length]!), place = Math.min(spot, near.length), pic = pics.find(p => p.id === cur) ?? null
  // Đo đúng ô tiêu đề đang hiện để biết có bị cắt hay không.
  useEffect(() => { const e = phones.current?.querySelector<HTMLElement>('.yours b'); setCut(title.trim() && e && e.clientHeight ? e.scrollHeight > e.clientHeight + 1 : null) })
  const add = (list: FileList | null) => app.run(async () => { const l = [...list ?? []]; if (!l.length) return; const got: Pic[] = []; for (const f of l.slice(0, MAX - pics.length)) got.push(await open(f, ++seq.current)); if (got.length) { setPics(p => [...p, ...got]); setCur(got[0]!.id) } if (l.length > got.length) app.toast(tr`App giữ tối đa ${MAX} ảnh. Bỏ bớt ảnh cũ để thêm ảnh khác.`) })
  const drop = (p: Pic) => { const l = pics.filter(x => x.id !== p.id); setPics(l); if (cur === p.id) setCur(l[0]?.id ?? 0) }
  const ratio = pic ? pic.w / pic.h : 0
  const yours = <li key="toi" className="yours"><span className="pic">{pic ? <img src={pic.src} alt={tr('Ảnh bìa của bạn')} /> : <span>{tr('Ảnh của bạn')}</span>}<i>10:00</i></span><div><b>{title.trim() || tr('Tiêu đề của bạn')}</b><small>{tr('Kênh của bạn')}</small><small>{tr('Mới đăng')}</small></div></li>
  const cards = near.map(({ video: v }) => <li key={v.id}><span className="pic">{v.thumb ? <img src={v.thumb} alt="" /> : <span>{tr('Chưa có ảnh')}</span>}<i>{dur(v.durationSec)}</i></span><div><b>{v.title}</b><small>{v.channelTitle}</small><small>{tr`${fmt(v.views)} view, ${date(v.publishedAt)}`}</small></div></li>)
  const list = [...cards.slice(0, place), yours, ...cards.slice(place)]
  return <><header className="head"><h1>{tr('Thử ảnh bìa')}</h1><p>{tr('Đặt ảnh và tiêu đề của bạn giữa các video cùng ngách, ở cỡ người xem thấy trên điện thoại.')}</p></header>
    <div className="trial"><div className="setup">
      <div className={`drop ${over ? 'over' : ''}`} onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); void add(e.dataTransfer.files) }}>
        {pics.length > 0 && <ul>{pics.map((p, i) => <li key={p.id}><button aria-pressed={p.id === cur} aria-label={tr`Dùng ảnh ${i + 1}: ${p.name}`} onClick={() => setCur(p.id)}><img src={p.src} alt="" /></button><button className="quiet" aria-label={tr`Bỏ ảnh ${i + 1}`} title={tr('Bỏ ảnh này')} onClick={() => drop(p)}><Icon n="clear" /></button></li>)}</ul>}
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={e => { void add(e.target.files); e.target.value = '' }} />
        {pics.length < MAX && <button className={pics.length ? 'soft' : 'primary'} onClick={() => file.current!.click()}><Icon n="thuanh" />{pics.length ? tr('Thêm ảnh để so') : tr('Chọn ảnh bìa')}</button>}
        <p className="muted">{pic ? `${pic.w} × ${pic.h}, ${weight(pic.size)}` : tr('Hoặc kéo ảnh thả vào đây. Thêm được 4 ảnh để so với nhau.')}</p>
        {pic && Math.abs(ratio - 16 / 9) > 0.03 && <p className="note flat">{tr('Ảnh này không phải tỉ lệ 16:9 nên có viền ở hai bên hoặc trên dưới. YouTube khuyên dùng ảnh 16:9.')}</p>}
        {pic && pic.w < 640 && <p className="note flat">{tr('Ảnh rộng dưới 640 điểm, nhỏ hơn mức tối thiểu của YouTube.')}</p>}</div>
      <label className="block">{tr('Tiêu đề')}<textarea rows={3} maxLength={100} value={title} onChange={e => setTitle(e.target.value.replace(/\n/g, ' '))} placeholder={tr('Tiêu đề bạn định đặt')} /></label>
      <p className="muted" aria-live="polite">{tr`${title.length}/100 ký tự.${cut === true ? tr(' Bị cắt ở khổ này, nên đưa chữ quan trọng lên đầu.') : cut === false ? tr(' Hiện đủ ở khổ này.') : ''}`}</p>
      <label className="block">{tr('Đặt cạnh video từ')}<select value={source} onChange={e => setFrom(e.target.value)}>{beside.length > 0 && <option value="canh">{tr('Video bạn vừa chọn')}</option>}{!!result?.data.rows.length && <option value="quet">{tr('Lần quét gần nhất')}</option>}<option value="kho">{tr('Kho video 30 ngày qua')}</option>{niches.map(n => <option key={n.id} value={`ngach:${n.id}`}>{tr`Ngách: ${n.name}`}</option>)}</select></label>
      <label className="block">{tr('Chỉ video có chữ')}<input data-find value={text} onChange={e => setText(e.target.value)} placeholder={tr('Không bắt buộc')} /></label>
      <div className="acts"><button className="soft" disabled={place === 0} onClick={() => setSpot(place - 1)}><Icon n="up" />{tr('Lên')}</button><button className="soft" disabled={place >= near.length} onClick={() => setSpot(place + 1)}><Icon n="down" />{tr('Xuống')}</button><button className="soft" disabled={all.length <= SHOWN} onClick={() => setSkip((skip + SHOWN) % all.length)}><Icon n="refresh" />{tr('Đổi video khác')}</button></div>
      {!all.length && <p className="note flat">{source.startsWith('ngach:') ? tr('Ngách này chưa có video mẫu.') : text.trim() ? tr('Không có video nào có chữ này.') : tr('Chưa có video nào để đặt cạnh. Quét một lần ở Tìm ngách trước.')}</p>}
      <p className="source-note flat">{tr`Khổ xem gần đúng với điện thoại; chữ thật có thể xuống dòng khác một chút. ${app.boot.sample ? tr('Video mẫu, không phải từ YouTube.') : tr('Video và số liệu từ YouTube.')}`}</p></div>
      <div className="show"><div className="tabs" role="group" aria-label={tr('Khổ xem')}>{([['lon', tr('Trang chủ điện thoại')], ['nho', tr('Danh sách nhỏ')]] as [Kind, string][]).map(([k, t]) => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{t}</button>)}</div>
        <div className="phones" ref={phones}>{(['sang', 'toi'] as const).map(t => <section key={t} className={`phone ${t} ${kind}`} aria-label={t === 'sang' ? tr('Nền sáng') : tr('Nền tối')}><ul>{list}</ul></section>)}</div></div></div></>
}
