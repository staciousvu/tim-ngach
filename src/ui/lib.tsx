import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import type { Quota, ItemKind, Query } from '../core/types.ts'

export interface Boot { sample: boolean; hasClaude: boolean; aiModel: string; background: boolean; askedBackground: boolean; version: string; quota: Quota }
declare global { interface Window { api: { call(name: string, ...a: unknown[]): Promise<any>; onChanged(f: (m: string | null) => void): void } } }
export async function call<T = void>(name: string, ...a: unknown[]): Promise<T> {
  const r = await window.api.call(name, ...a)
  if (!r.ok) throw new Error(r.message)
  return r.data as T
}
export type Page = 'tim' | 'nuoc' | 'kenh' | 'luu' | 'khoa' | 'caidat'
export interface AppCtx {
  boot: Boot; setBoot(b: Boot): void; reload(data?: unknown): void; go(p: Page): void; toast(m: string, bad?: boolean): void
  /** Chạy một việc, hiện lỗi cho người dùng nếu hỏng. */
  run<T>(f: () => Promise<T>): Promise<T | undefined>
  save(x: { kind: ItemKind; ref: string; title: string }, q?: Query | null): void
  openChannel(id: string): void; openQuery(q: Query): void; changed: number
}
export const Ctx = createContext<AppCtx>(null!)
export const useApp = () => useContext(Ctx)
export const fmt = (v: number | null | undefined) => v == null ? 'Ẩn' : v.toLocaleString('vi-VN')
export const date = (v: string | number | null | undefined) => v ? new Date(v).toLocaleDateString('vi-VN') : ''
export const dateTime = (v: number) => new Date(v).toLocaleString('vi-VN', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })
export const dur = (s: number) => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}` }
export const parseNum = (s: string): number | null => { const n = s.replace(/[^\d]/g, ''); return n ? Number(n) : null }

export function Link({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return <a href={href} className={className} onClick={e => { e.preventDefault(); void call('openLink', href) }}>{children}</a>
}
/** Ô số có dấu chấm ngăn hàng nghìn. */
export function Num({ value, onChange, ...p }: { value: number | null; onChange(v: number | null): void; placeholder?: string; id?: string; 'aria-label'?: string }) {
  return <input {...p} inputMode="numeric" className="num" value={value == null ? '' : value.toLocaleString('vi-VN')} onChange={e => onChange(parseNum(e.target.value))} />
}
export function Dialog({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} onCancel={e => { e.preventDefault(); onClose() }} onMouseDown={e => { if (e.target === ref.current) onClose() }} aria-labelledby="dlg">
    <div className="dlg"><h2 id="dlg">{title}</h2>{children}</div></dialog>
}
