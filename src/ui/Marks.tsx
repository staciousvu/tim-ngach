import type { ItemKind, Query } from '../core/types.ts'
import { Icon, useApp } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Nút lưu một video hoặc kênh vào ngách. Đã nằm trong ngách nào rồi thì nút đổi thành Đã lưu, bấm vẫn lưu thêm được vào ngách khác. label: câu đọc lên khi chữ trên nút chưa đủ rõ. */
export function SaveButton({ kind, id, title, q, text = tr('Lưu'), label, className = '' }: { kind: ItemKind; id: string; title: string; q?: Query | null; text?: string; label?: string; className?: string }) {
  const app = useApp(), at = app.saved[`${kind}:${id}`]
  return <button className={`keep ${at ? 'kept ' : ''}${className}`} aria-label={at && label ? tr`Đã lưu: ${title}` : label} title={at ? tr`Đang ở ngách ${at.map(n => `"${n}"`).join(', ')}. Bấm để lưu thêm vào ngách khác.` : label} onClick={() => app.save({ kind, ref: id, title }, q)}><Icon n={at ? 'check' : 'save'} />{at ? tr('Đã lưu') : text}</button>
}
/** Nhãn cho video bạn đã mở xem. Chữ nói rõ, phần làm mờ chỉ giúp mắt lướt qua nhanh hơn. */
export const Watched = ({ id }: { id: string }) => useApp().seen.has(id) ? <span className="watched"><Icon n="lichsu" />{tr('Đã xem')}</span> : null
