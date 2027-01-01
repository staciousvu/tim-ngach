import { useEffect, useMemo, useRef, useState } from 'react'
import { fold } from '../core/filters.ts'
import { tr } from '../core/lang.ts'
import { BASE_FONT, FONT_SIZES, offerFont } from '../core/prefs.ts'
import { call, Dialog, Icon, Link, useApp } from './lib.tsx'
import { Row } from './Row.tsx'
import { trx } from './trx.ts'

/** Phông quen dùng, hiện ngay trong ô chọn nếu máy có. */
const COMMON = ['Arial', 'Bahnschrift', 'Be Vietnam Pro', 'Calibri', 'Cambria', 'Inter', 'Open Sans', 'Roboto', 'Segoe UI', 'Tahoma', 'Times New Roman', 'Verdana']
/** Bảy chữ có dấu chồng của tiếng Việt, phông thiếu tiếng Việt thường thiếu đúng các chữ này. Viết bằng mã số vì đây là mẫu để đo, không phải chữ hiện ra. */
const PROBE = String.fromCodePoint(0x1ebf, 0x1ed9, 0x1eef, 0x1eb1, 0x1ef5, 0x110, 0x1a1)
const brush = document.createElement('canvas').getContext('2d')!
/** Phông có trong máy và đủ dấu tiếng Việt. Thiếu chữ nào thì trình duyệt mượn phông dự phòng, nên thử với hai phông dự phòng khác nhau mà bề rộng vẫn y nguyên tức là không phải mượn. */
function whole(font: string): boolean {
  const wide = (spare: string) => { brush.font = `40px "${font}", ${spare}`; return brush.measureText(PROBE).width }
  return font.length <= 100 && !/["\\;{}\p{Cc}]/u.test(font) && wide('monospace') === wide('serif')
}
const face = (font: string) => ({ fontFamily: `"${font}"` })
/** Máy Mac có sẵn San Francisco của hệ thống, style.css gọi nó bằng -apple-system. */
const MAC = navigator.platform.startsWith('Mac')
/** Máy thiếu phông mặc định. */
const lacking = () => !MAC && !whole(BASE_FONT)
/** Mở app mà thiếu phông mặc định thì nhắc đúng một lần. */
export const shouldOffer = (font: string) => offerFont({ font, has: whole(BASE_FONT), mac: MAC, told: localStorage.phong === '1' })
/** Tên phông mặc định trên máy này. Máy không có SF Pro Display thì mặc định là Segoe UI, như trong style.css. */
const usual = () => MAC || whole(BASE_FONT) ? tr('SF Pro Display (mặc định)') : tr('Segoe UI (mặc định)')
/** Đọc một lần rồi nhớ tới khi đóng app: máy có gần nghìn phông thì mất vài giây. */
let every: string[] | null = null

/** Hai dòng Phông chữ và Cỡ chữ trong Cài đặt. Đổi là thấy ngay trên cả app. */
export function FontRows({ font, size, set }: { font: string; size: number; set(x: { font?: string; fontSize?: number }): void }) {
  const [more, setMore] = useState(false), [offer, setOffer] = useState(false), lack = useMemo(lacking, []), common = useMemo(() => COMMON.filter(whole), []), all = font && !common.includes(font) ? [font, ...common] : common
  return <>
    <Row icon="phong" title={tr('Phông chữ')} note={tr('Đổi chữ của cả app. Chỉ hiện phông trong máy có đủ dấu tiếng Việt.')} below={lack && <div className="acts"><button onClick={() => setOffer(true)}><Icon n="capnhat" />{tr('Cài SF Pro Display')}</button></div>}><select aria-label={tr('Phông chữ')} value={font} onChange={e => set({ font: e.target.value })}><option value="">{usual()}</option>{all.map(f => <option key={f} value={f} style={face(f)}>{f}</option>)}</select><button onClick={() => setMore(true)}><Icon n="tim" />{tr('Phông khác')}</button></Row>
    <Row icon="cochu" title={tr('Cỡ chữ')} note={tr('Nút và khoảng cách to nhỏ theo chữ, để mọi thứ vẫn cân.')} below={(font || size !== 14) && <div className="acts"><button onClick={() => set({ font: '', fontSize: 14 })}><Icon n="back" />{tr('Về phông và cỡ chữ mặc định')}</button></div>}><select aria-label={tr('Cỡ chữ')} value={size} onChange={e => set({ fontSize: +e.target.value })}>{FONT_SIZES.map(n => <option key={n} value={n}>{n === 14 ? tr('14 (mặc định)') : n}</option>)}</select></Row>
    {more && <FontList font={font} set={font => set({ font })} onClose={() => setMore(false)} />}{offer && <FontOffer onClose={() => setOffer(false)} />}</>
}
/** File phông trên máy chủ của Apple, cùng địa chỉ với nút Download SF Pro trên trang của họ. */
const FILE = 'https://devimages-cdn.apple.com/design/resources/download/SF-Pro.dmg'
/** Đề xuất cài phông mặc định. Nút Tải phông đưa thẳng file của Apple cho trình duyệt tải; app không kèm phông vì Apple không cho phát lại. */
export function FontOffer({ onClose }: { onClose(): void }) {
  const app = useApp(), [went, setWent] = useState(false), get = useRef<HTMLButtonElement>(null), close = () => { localStorage.phong = '1'; onClose() }
  useEffect(() => get.current?.focus(), []) // hộp mở ra là con trỏ vào link đầu tiên, chuyển về nút chính
  return <Dialog title={tr('Cài phông SF Pro Display?')} onClose={close}>
    <p>{tr('App dùng phông này làm mặc định nhưng máy bạn chưa có. Không cài thì app vẫn chạy bình thường bằng Segoe UI của Windows.')}</p>
    <div className="prose"><ol>
      <li>{trx`Bấm Tải phông, trình duyệt tải file SF-Pro.dmg từ Apple, khoảng 220 MB. Điều khoản dùng phông nằm ở ${<Link href="https://developer.apple.com/fonts/">{tr('trang phông của Apple')}</Link>}.`}</li>
      <li>{trx`Mở file vừa tải bằng ${<Link href="https://www.7-zip.org/">7-Zip</Link>} (miễn phí), bấm vào từng lớp cho tới thư mục Library, Fonts.`}</li>
      <li>{tr('Kéo các file tên SF-Pro-Display ra màn hình, chọn hết, bấm chuột phải rồi chọn Cài đặt (Install).')}</li>
      <li>{tr('Bấm Mở lại app, chữ tự đổi.')}</li></ol></div>
    <p className="muted">{tr('App chỉ nhắc một lần. Muốn cài sau thì vào Cài đặt, nhóm Chung, dòng Phông chữ.')}</p>
    <div className="acts"><button onClick={close}><Icon n="gio" />{tr('Để sau')}</button><button className={went ? 'primary' : undefined} onClick={() => { localStorage.phong = '1'; void app.run(() => call('reopen')) }}><Icon n="moray" />{tr('Mở lại app')}</button><button ref={get} className={went ? undefined : 'primary'} onClick={() => { setWent(true); app.web(FILE) }}><Icon n="capnhat" />{tr('Tải phông')}</button></div></Dialog>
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
  const want = fold(q.trim()), shown = found.filter(f => fold(f).includes(want)), row = (f: string, name: string) => <li key={f}><button type="button" aria-pressed={font === f || !font && f === BASE_FONT} style={f ? face(f) : undefined} onClick={() => set(f)}><Icon n="check" /><span>{name}</span><small>{tr('Ý tưởng cho video mới, 2027')}</small></button></li>
  return <Dialog title={tr('Chọn phông chữ')} onClose={onClose}>
    <label className="seekin"><Icon n="tim" /><input type="search" autoFocus value={q} placeholder={tr('Tìm tên phông')} aria-label={tr('Tìm tên phông')} onChange={e => setQ(e.target.value)} /></label>
    <p className="muted" role="status">{state === 'loi' ? tr('Không đọc được danh sách phông của máy. Bạn vẫn chọn được các phông có sẵn trong ô Phông chữ.') : state === 'xong' ? tr`Máy bạn có ${found.length} phông đủ dấu tiếng Việt. Bấm vào phông nào thì cả app đổi ngay.` : at ? tr`Đang xem phông nào đủ dấu tiếng Việt, xong ${at[0]} trên ${at[1]} phông` : tr('Đang đọc danh sách phông trong máy, mất vài giây')}</p>
    <ul className="fonts">{!want && row('', usual())}{shown.filter(f => want || f !== BASE_FONT).map(f => row(f, f))}</ul>
    {state === 'xong' && want && !shown.length && <p>{tr('Không có phông nào tên như vậy.')}</p>}
    <div className="acts"><button className="primary" onClick={onClose}><Icon n="check" />{tr('Xong')}</button></div></Dialog>
}
