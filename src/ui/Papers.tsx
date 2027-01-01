import { useEffect, useState } from 'react'
import { type Att, checkFile, type Kind, kindOf, MAX_BYTES } from '../core/attach.ts'
import { AppError } from '../core/types.ts'
import { call, Icon, type IconName } from './lib.tsx'
import { locale, tr } from '../core/lang.ts'

/** Tệp vừa thêm, chưa gửi. thumb: ảnh nhỏ để nhìn. */
export interface Fresh { key: number; name: string; kind: Kind; size: number; bytes: Uint8Array; thumb: string }
/** Cạnh dài nhất của ảnh gửi đi. Các AI tự thu về cỡ này, gửi lớn hơn chỉ tốn thêm tiền. */
const EDGE = 1568, KEEP = ['image/jpeg', 'image/png', 'image/webp']
let seq = 0
const draw = (b: ImageBitmap, edge: number) => { const k = Math.min(1, edge / Math.max(b.width, b.height)), c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k)); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); return c }
/** Đọc một tệp người dùng chọn, kéo vào hoặc dán vào. Ảnh lớn hoặc dạng lạ thì thu nhỏ và đổi sang JPG, bản gốc không bị đụng tới. */
export async function openFile(f: File): Promise<Fresh> {
  const t = kindOf(f.name); if (t?.kind !== 'anh') { const bytes = new Uint8Array(await f.slice(0, MAX_BYTES).arrayBuffer()); return { key: ++seq, name: f.name, kind: checkFile(f.name, bytes, f.size).kind, size: f.size, bytes, thumb: '' } }
  const b = await createImageBitmap(f).catch(() => { throw new AppError('input', tr`Tệp ${f.name} bị hỏng hoặc không đúng loại.`) }), fit = KEEP.includes(t.mime) && Math.max(b.width, b.height) <= EDGE
  const blob = fit ? f : await new Promise<Blob>((ok, no) => draw(b, EDGE).toBlob(x => x ? ok(x) : no(new Error(f.name)), 'image/jpeg', .9)), bytes = new Uint8Array(await blob.arrayBuffer()), name = fit ? f.name : f.name.replace(/\.[^.]+$/, '.jpg'), thumb = draw(b, 160).toDataURL('image/jpeg', .8); b.close()
  return { key: ++seq, name, kind: checkFile(name, bytes).kind, size: bytes.length, bytes, thumb }
}
const LOOK: Record<Kind, IconName> = { anh: 'anh', pdf: 'pdf', chu: 'kichban', van: 'list' }
const weight = (n: number) => n < 1_000_000 ? `${Math.max(1, Math.round(n / 1000)).toLocaleString(locale())} KB` : `${(n / 1_000_000).toLocaleString(locale(), { maximumFractionDigits: 1 })} MB`
const shots = new Map<number, Promise<string | null>>()
/** Ảnh đã gửi, đọc lại từ máy. */
function useShot(id: number | undefined, kind: Kind) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => { if (id === undefined || kind !== 'anh') return; let on = true; const p = shots.get(id) ?? call<string | null>('talkFile', id).catch(() => null); shots.set(id, p); void p.then(s => { if (on) setSrc(s) }); return () => { on = false } }, [id, kind]); return src
}
/** Một tệp: ảnh nhỏ hoặc hình loại tệp, tên, và nút bỏ ra nếu có drop. bad: model đang chọn không đọc được tệp này. */
export function Paper({ file, thumb, bad, drop }: { file: Pick<Att, 'name' | 'kind'> & { id?: number; size?: number }; thumb?: string; bad?: boolean; drop?(): void }) {
  const src = useShot(thumb ? undefined : file.id, file.kind), pic = thumb || src
  return <li className={bad ? 'slip bad' : 'slip'}>{pic ? <img src={pic} alt="" /> : <Icon n={LOOK[file.kind]} />}<span title={file.name}>{file.name}{file.size !== undefined && <small>{weight(file.size)}</small>}</span>{drop && <button type="button" aria-label={tr`Bỏ tệp ${file.name}`} title={tr('Bỏ ra')} onClick={drop}><Icon n="clear" /></button>}</li>
}
