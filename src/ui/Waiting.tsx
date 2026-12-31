import { ANY, countryName } from '../core/places.ts'
import type { Step } from '../core/types.ts'
import { tr } from '../core/lang.ts'

const many = (n: number) => Array.from({ length: n }, (_, i) => i)
/** Khung mờ giữ chỗ cho danh sách sắp hiện, để trang không nhảy khi có dữ liệu. luoi: thẻ video; bang: bảng video; kenh: thẻ kênh; doi: hai cột chữ; dong: bảng chỉ có chữ. */
export function Waiting({ text, look = 'bang', children }: { text: string; look?: 'luoi' | 'bang' | 'kenh' | 'doi' | 'dong'; children?: React.ReactNode }) {
  return <div className="waiting"><div role="status"><p>{text}</p></div>{children}
    {look === 'luoi' ? <div className="cards" aria-hidden="true">{many(8).map(i => <div key={i}><i className="pic" /><i /><i className="w60" /><i className="w40" /></div>)}</div>
      : look === 'kenh' ? <div className="chcards" aria-hidden="true">{many(6).map(i => <section key={i}><i className="pic" /><div><i className="w60" /><i className="w40" /></div></section>)}</div>
      : look === 'doi' ? <div className="hot" aria-hidden="true">{many(6).map(i => <section key={i}><div><i className="w60" /><i className="w40" /></div></section>)}</div>
      : <div className="scroll" aria-hidden="true">{many(look === 'bang' ? 8 : 5).map(i => <div key={i}>{look === 'bang' && <i className="pic" />}<div><i className="w60" />{look === 'bang' && <i className="w40" />}</div><i className="num" /><i className="num" /><i className="num" /></div>)}</div>}</div>
}
/** Video hiện dạng lưới hay bảng, theo lần chọn gần nhất. */
export const usual = (gridFirst = false) => (localStorage.grid ? localStorage.grid === '1' : gridFirst) ? 'luoi' as const : 'bang' as const
/** Câu báo đang quét tới đâu. undefined: chưa có tin nào. */
export function stepText(s: Step | undefined): string {
  if (s === null) return tr('Đang đọc số của từng video…')
  if (!s || s.country === ANY) return tr('Đang quét…')
  return s.of > 1 ? tr`Đang quét ${countryName(s.country)} (${s.at} trong ${s.of} nước)…` : tr`Đang quét ${countryName(s.country)}…`
}
