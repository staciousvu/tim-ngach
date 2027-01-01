import { useEffect, useMemo, useState } from 'react'
import { fold } from '../core/filters.ts'
import { tr } from '../core/lang.ts'
import { FONT_SIZES } from '../core/prefs.ts'
import { Dialog, Icon } from './lib.tsx'
import { Row } from './Row.tsx'

/** Phông quen dùng, hiện ngay trong ô chọn nếu máy có. */
const COMMON = ['Arial', 'Bahnschrift', 'Be Vietnam Pro', 'Calibri', 'Cambria', 'Inter', 'Open Sans', 'Roboto', 'Tahoma', 'Times New Roman', 'Verdana']
/** Bảy chữ có dấu chồng của tiếng Việt, phông thiếu tiếng Việt thường thiếu đúng các chữ này. Viết bằng mã số vì đây là mẫu để đo, không phải chữ hiện ra. */
const PROBE = String.fromCodePoint(0x1ebf, 0x1ed9, 0x1eef, 0x1eb1, 0x1ef5, 0x110, 0x1a1)
const brush = document.createElement('canvas').getContext('2d')!
/** Phông có trong máy và đủ dấu tiếng Việt. Thiếu chữ nào thì trình duyệt mượn phông dự phòng, nên thử với hai phông dự phòng khác nhau mà bề rộng vẫn y nguyên tức là không phải mượn. */
function whole(font: string): boolean {
  const wide = (spare: string) => { brush.font = `40px "${font}", ${spare}`; return brush.measureText(PROBE).width }
  return font.length <= 100 && !/["\\;{}\p{Cc}]/u.test(font) && wide('monospace') === wide('serif')
}
const face = (font: string) => ({ fontFamily: `"${font}"` })
/** Đọc một lần rồi nhớ tới khi đóng app: máy có gần nghìn phông thì mất vài giây. */
let every: string[] | null = null

/** Hai dòng Phông chữ và Cỡ chữ trong Cài đặt. Đổi là thấy ngay trên cả app. */
export function FontRows({ font, size, set }: { font: string; size: number; set(x: { font?: string; fontSize?: number }): void }) {
  const [more, setMore] = useState(false), common = useMemo(() => COMMON.filter(whole), []), all = font && !common.includes(font) ? [font, ...common] : common
  return <>
    <Row icon="phong" title={tr('Phông chữ')} note={tr('Đổi chữ của cả app. Chỉ hiện phông trong máy có đủ dấu tiếng Việt.')}><select aria-label={tr('Phông chữ')} value={font} onChange={e => set({ font: e.target.value })}><option value="">{tr('Segoe UI (mặc định)')}</option>{all.map(f => <option key={f} value={f} style={face(f)}>{f}</option>)}</select><button onClick={() => setMore(true)}><Icon n="tim" />{tr('Phông khác')}</button></Row>
    <Row icon="cochu" title={tr('Cỡ chữ')} note={tr('Nút và khoảng cách to nhỏ theo chữ, để mọi thứ vẫn cân.')} below={(font || size !== 14) && <div className="acts"><button onClick={() => set({ font: '', fontSize: 14 })}><Icon n="back" />{tr('Về phông và cỡ chữ mặc định')}</button></div>}><select aria-label={tr('Cỡ chữ')} value={size} onChange={e => set({ fontSize: +e.target.value })}>{FONT_SIZES.map(n => <option key={n} value={n}>{n === 14 ? tr('14 (mặc định)') : n}</option>)}</select></Row>
    {more && <FontList font={font} set={font => set({ font })} onClose={() => setMore(false)} />}</>
}
function FontList({ font, set, onClose }: { font: string; set(f: string): void; onClose(): void }) {
  const [found, setFound] = useState(every ?? []), [at, setAt] = useState<[number, number] | null>(null), [state, setState] = useState<'doc' | 'xong' | 'loi'>(every ? 'xong' : 'doc'), [q, setQ] = useState('')
  useEffect(() => {
    let live = true
    if (!every) void (async () => {
      const list: { family: string }[] = await (window as any).queryLocalFonts(), names = [...new Set(list.map(f => f.family))].sort((a, b) => a.localeCompare(b)), ok: string[] = []; if (!names.length) throw new Error('empty')
      for (let i = 0; i < names.length; i += 20) { ok.push(...names.slice(i, i + 20).filter(whole)); await new Promise(r => setTimeout(r)); if (!live) return; setFound([...ok]); setAt([Math.min(i + 20, names.length), names.length]) } // nghỉ sau mỗi hai mươi phông để hộp thoại không bị đứng
      every = ok; setState('xong')
    })().catch(() => { if (live) setState('loi') })
    return () => { live = false }
  }, [])
  const want = fold(q.trim()), shown = found.filter(f => fold(f).includes(want)), row = (f: string, name: string) => <li key={f}><button type="button" aria-pressed={font === f} style={f ? face(f) : undefined} onClick={() => set(f)}><Icon n="check" /><span>{name}</span><small>{tr('Ý tưởng cho video mới, 2027')}</small></button></li>
  return <Dialog title={tr('Chọn phông chữ')} onClose={onClose}>
    <label className="seekin"><Icon n="tim" /><input type="search" autoFocus value={q} placeholder={tr('Tìm tên phông')} aria-label={tr('Tìm tên phông')} onChange={e => setQ(e.target.value)} /></label>
    <p className="muted" role="status">{state === 'loi' ? tr('Không đọc được danh sách phông của máy. Bạn vẫn chọn được các phông có sẵn trong ô Phông chữ.') : state === 'xong' ? tr`Máy bạn có ${found.length} phông đủ dấu tiếng Việt. Bấm vào phông nào thì cả app đổi ngay.` : at ? tr`Đang xem phông nào đủ dấu tiếng Việt, xong ${at[0]} trên ${at[1]} phông` : tr('Đang đọc danh sách phông trong máy, mất vài giây')}</p>
    <ul className="fonts">{!want && row('', tr('Segoe UI (mặc định)'))}{shown.map(f => row(f, f))}</ul>
    {state === 'xong' && want && !shown.length && <p>{tr('Không có phông nào tên như vậy.')}</p>}
    <div className="acts"><button className="primary" onClick={onClose}><Icon n="check" />{tr('Xong')}</button></div></Dialog>
}
