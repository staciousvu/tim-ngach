import { type ReactNode, useId } from 'react'
import { Icon, type IconName } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Một dòng cài đặt kiểu Windows 11: biểu tượng, tên và lời giải thích bên trái, chỗ chỉnh bên phải. below: phần nằm dưới, vẫn trong cùng khung. */
export const Row = ({ icon, title, note, below, children }: { icon: IconName; title: string; note?: ReactNode; below?: ReactNode; children?: ReactNode }) =>
  <div className="opt"><Icon n={icon} /><div className="opt-text"><span>{title}</span>{note && <small>{note}</small>}</div><div className="opt-do">{children}</div>{below && <div className="opt-below">{below}</div>}</div>
/** Dòng bật tắt. Bấm vào đâu trong dòng cũng được. */
export function Toggle({ icon, title, note, on, set }: { icon: IconName; title: string; note?: string; on: boolean; set(v: boolean): void }) {
  const id = useId()
  return <label className="opt"><Icon n={icon} /><span className="opt-text"><span id={id}>{title}</span>{note && <small id={id + 'n'}>{note}</small>}</span><span className="opt-do"><input type="checkbox" role="switch" aria-labelledby={id} aria-describedby={note && id + 'n'} checked={on} onChange={e => set(e.target.checked)} /><span className="onoff" aria-hidden="true">{on ? tr('Bật') : tr('Tắt')}</span></span></label>
}
