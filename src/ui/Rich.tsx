import { type ReactNode } from 'react'
import { codeName, looksCode, paint } from '../core/code.ts'
import { type Bit, type Block, blocks, pageText } from '../core/rich.ts'
import { Icon, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Sao chép chữ và báo lại cho người dùng. */
export function useCopy() {
  const app = useApp(); return (text: string) => void navigator.clipboard.writeText(text).then(() => app.toast(tr('Đã sao chép.')), () => app.toast(tr('Không sao chép được. Bấm vào app rồi thử lại.'), true))
}
/** Các mẩu chữ trong một dòng. Mã trang thành nút mở đúng trang đó của app. */
function Bits({ list }: { list: Bit[] }): ReactNode {
  const app = useApp()
  return list.map((b, i) => typeof b === 'string' ? b : 'bold' in b ? <b key={i}><Bits list={b.bold} /></b> : 'code' in b ? <code key={i}>{b.code}</code> : <button key={i} type="button" className="jumpto" onClick={() => app.go(b.page, b.part)}><Icon n={b.page} />{pageText(b.page, b.part)}</button>)
}
type Item = { bits: Bit[]; subs: Bit[][] }
/** Mục con nằm trong mục mẹ, để số thứ tự của mục mẹ không bị nhảy. */
const nest = (list: { deep: boolean; bits: Bit[] }[]) => list.reduce<Item[]>((l, x) => { const last = l.at(-1); if (x.deep && last) last.subs.push(x.bits); else l.push({ bits: x.bits, subs: [] }); return l }, [])
/** Khối để chép: tên và nút Sao chép nằm trên đầu. Mã thì chữ đều nét và có màu, còn chữ thường thì giữ kiểu chữ dễ đọc. */
function Sheet({ b, end }: { b: Extract<Block, { kind: 'code' }>; end?: string }) {
  const copy = useCopy(), name = codeName(b.lang ?? ''), code = !!name || looksCode(b.text)
  return <figure className={code ? 'sheet-text code' : 'sheet-text'}><figcaption><span>{name || (code ? tr('Mã') : tr('Chữ để chép'))}</span><button type="button" className="ghost" onClick={() => copy(b.text)}><Icon n="chep" />{tr('Sao chép')}</button></figcaption>
    <pre className={end}>{code ? paint(b.text, b.lang ?? '').map(([k, t], i) => k ? <span key={i} className={`ink-${k}`}>{t}</span> : t) : b.text}</pre></figure>
}
function Piece({ b, end }: { b: Block; end?: string }) {
  if (b.kind === 'code') return <Sheet b={b} end={end} />
  if (b.kind === 'table') return <div className="scroll"><table><thead><tr>{b.rows[0]!.map((c, i) => <th key={i}><Bits list={c} /></th>)}</tr></thead><tbody>{b.rows.slice(1).map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k}><Bits list={c} /></td>)}</tr>)}</tbody></table></div>
  if ('items' in b) { const l = nest(b.items), rows = l.map((x, i) => <li key={i}><span className={i === l.length - 1 && !x.subs.length ? end : undefined}><Bits list={x.bits} /></span>{x.subs.length > 0 && <ul>{x.subs.map((s, k) => <li key={k}><Bits list={s} /></li>)}</ul>}</li>); return b.kind === 'ol' ? <ol start={b.from}>{rows}</ol> : <ul>{rows}</ul> }
  return b.kind === 'h' ? <h3 className={end}><Bits list={b.bits} /></h3> : <p className={end}><Bits list={b.bits} /></p>
}
/** Câu trả lời của AI đã trình bày. live: đang viết dở, có con trỏ nhấp nháy ở cuối. */
export function Say({ text, live = false }: { text: string; live?: boolean }) {
  const l = blocks(text, live); return <div className="answer">{l.map((b, i) => <Piece key={i} b={b} end={live && i === l.length - 1 ? 'typing' : undefined} />)}</div>
}
