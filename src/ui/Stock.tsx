import { useEffect, useMemo, useState } from 'react'
import type { Row } from '../core/types.ts'
import { call, date, useApp, Icon } from './lib.tsx'
import { Results } from './Results.tsx'
import { usual, Waiting } from './Waiting.tsx'
import { tr } from '../core/lang.ts'

export function Stock({ on }: { on: boolean }) {
  const app = useApp(), [rows, setRows] = useState<Row[] | null>(null)
  useEffect(() => { if (on) void app.run(async () => setRows(await call('stock'))) }, [on, app.changed])
  const span = useMemo(() => { let lo = Infinity, hi = 0; for (const r of rows ?? []) { lo = Math.min(lo, r.video.fetchedAt); hi = Math.max(hi, r.video.fetchedAt) } return hi ? [lo, hi] : null }, [rows])?.map(date)
  return <><header className="head"><h1>{tr('Tìm trong kho')}</h1><p>{tr('Lọc lại mọi video và kênh app đã gặp trong 30 ngày qua. Không dùng lượt tìm.')}</p></header>
    {!rows ? <Waiting text={tr('Đang mở kho…')} look={usual()} /> : !rows.length ? <div className="empty"><p>{tr('Kho đang trống. Mỗi lần bạn quét, soi kênh hoặc mở Dành cho bạn, video và kênh sẽ tự vào đây.')}</p><button className="primary" onClick={() => app.go('tim')}><Icon n="tim" />{tr('Mở Tìm ngách')}</button></div> : <>
      <p className="source-note">{tr`${app.boot.sample ? tr('Số liệu mẫu, không phải từ YouTube') : tr('Số liệu từ YouTube')}, lấy ${span![0] === span![1] ? tr`ngày ${span![0]}` : tr`từ ngày ${span![0]} đến ${span![1]}`}, có thể đã cũ. Bấm vào tên kênh để xem số mới.`}</p>
      <Results rows={rows} /></>}</>
}
