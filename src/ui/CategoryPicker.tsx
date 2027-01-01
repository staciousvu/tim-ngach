import { useState } from 'react'
import { type Category, category, CATS, findCats, type Group, isGroup, type Node, nodeName, TREE } from '../core/categories.ts'
import { Dialog, Icon } from './lib.tsx'
import { lang, tr } from '../core/lang.ts'

const inside = (n: Node, on: string[]): number => isGroup(n) ? n.items.reduce((s, x) => s + inside(x, on), 0) : on.includes(n.id) ? 1 : 0
/** Đường đi tới nhóm chứa một thể loại, để mở lại đúng chỗ đang chọn. */
function trail(id: string | undefined): Group[] {
  const out: Group[] = []; let nodes: Node[] = TREE
  for (const name of (id && category(id)?.path) || []) { const g = nodes.find((n): n is Group => isGroup(n) && n.group === name); if (!g) break; out.push(g); nodes = g.items }
  return out
}
/** Mục chung lên đầu, rồi tới nhóm con, cuối cùng là các mục lẻ, để nhóm con không bị khuất. */
const order = (nodes: Node[]) => { const rank = (n: Node) => isGroup(n) ? 1 : n.general ? 0 : 2; return [...nodes].sort((a, b) => rank(a) - rank(b)) }
export const catName = (id: string) => { const x = category(id); return x ? nodeName(x.cat) : id }
/** Bảng chọn thể loại nhiều cấp, dùng chung cho mọi trang. max = 1 thì bấm là chọn xong. Chọn nhiều thì để trống cũng áp dụng được; none là lời nói rõ khi đó sẽ ra gì. */
export function CategoryPicker({ now, max, none, onClose, onPick }: { now: string[]; max: number; none?: string; onClose(): void; onPick(ids: string[]): void }) {
  const [on, setOn] = useState(now), [path, setPath] = useState<Group[]>(() => trail(now[0])), [text, setText] = useState('')
  const one = max === 1, hits = text.trim() ? findCats(text) : null
  const pick = (id: string) => one ? onPick([id]) : setOn(on.includes(id) ? on.filter(x => x !== id) : [...on, id])
  const item = (c: Category, where?: string[]) => { const has = on.includes(c.id); return <button key={c.id} type="button" className="cat" aria-pressed={has} disabled={!one && !has && on.length >= max} onClick={() => pick(c.id)}>
    <span><b>{c.general && !where ? tr`${nodeName(c)} (chung)` : nodeName(c)}</b>{where ? <small>{where.map(p => tr(p)).join(' › ')}</small> : lang() === 'vi' && <small>{c.id}</small>}</span>{has && <Icon n="check" />}</button> }
  const columns: { title: string; nodes: Node[] }[] = [{ title: tr('Nhóm lớn'), nodes: TREE }, ...path.map(g => ({ title: nodeName(g), nodes: g.items }))]
  return <Dialog title={tr('Chọn thể loại')} wide onClose={onClose}>
    <input data-find aria-label={tr('Tìm thể loại')} value={text} onChange={e => setText(e.target.value)} placeholder={tr`Tìm trong ${CATS.length} thể loại, tiếng Việt hoặc tiếng Anh`} />
    {!one && <div className="picked"><p className="muted" aria-live="polite">{on.length >= max ? tr`Đã chọn ${on.length}/${max}, bỏ bớt một mục để chọn mục khác` : on.length ? tr`Đã chọn ${on.length}/${max}` : none ?? tr`Chưa chọn thể loại nào, tối đa ${max}.`}</p>{on.map(id => <button type="button" key={id} aria-label={tr`Bỏ ${catName(id)}`} onClick={() => setOn(on.filter(x => x !== id))}>{catName(id)} ×</button>)}</div>}
    {hits ? <div className="found">{hits.length ? hits.map(x => item(x.cat, x.path)) : <p className="empty">{tr('Không có thể loại nào khớp. Thử chữ ngắn hơn.')}</p>}</div>
      : <div className="cols">{columns.map((col, d) => <div key={d + col.title} role="group" aria-label={col.title} ref={e => { if (e && d === columns.length - 1 && d > 1) e.scrollIntoView({ inline: 'nearest', block: 'nearest' }) }}>{order(col.nodes).map(n => {
          if (!isGroup(n)) return item(n)
          const c = inside(n, on), open = path[d] === n
          return <button key={n.group} type="button" className="cat" aria-expanded={open} onClick={() => setPath([...path.slice(0, d), n])}><span><b>{nodeName(n)}</b></span>{c > 0 && <em aria-label={tr`đã chọn ${c}`}>{c}</em>}<Icon n="right" /></button>
        })}</div>)}{!path.length && <p className="empty">{tr('Chọn một nhóm lớn để xem các mục bên trong.')}</p>}</div>}
    <div className="acts"><button type="button" onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button>{!one && <button type="button" className="primary" onClick={() => onPick(on)}><Icon n="check" />{tr('Áp dụng')}</button>}</div></Dialog>
}
