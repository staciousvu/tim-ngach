import { useEffect, useMemo, useState } from 'react'
import type { Row } from '../core/types.ts'
import { call, date, useApp } from './lib.tsx'
import { Results } from './Results.tsx'

export function Stock({ on }: { on: boolean }) {
  const app = useApp(), [rows, setRows] = useState<Row[] | null>(null)
  useEffect(() => { if (on) void app.run(async () => setRows(await call('stock'))) }, [on, app.changed])
  const span = useMemo(() => { let lo = Infinity, hi = 0; for (const r of rows ?? []) { lo = Math.min(lo, r.video.fetchedAt); hi = Math.max(hi, r.video.fetchedAt) } return hi ? [date(lo), date(hi)] : null }, [rows])
  return <><header className="head"><h1>Tìm trong kho</h1><p>Lọc lại mọi video và kênh app đã gặp trong 30 ngày qua. Không dùng lượt tìm.</p></header>
    {!rows ? <p className="empty">Đang mở kho…</p> : !rows.length ? <div className="empty"><p>Kho đang trống. Mỗi lần bạn quét, soi kênh hoặc mở Dành cho bạn, video và kênh sẽ tự vào đây.</p><button className="primary" onClick={() => app.go('tim')}>Mở Tìm ngách</button></div> : <>
      <p className="source-note">{app.boot.sample ? 'Số liệu mẫu, không phải từ YouTube' : 'Số liệu từ YouTube'}, lấy {span![0] === span![1] ? `ngày ${span![0]}` : `từ ngày ${span![0]} đến ${span![1]}`}, có thể đã cũ. Bấm vào tên kênh để xem số mới.</p>
      <Results rows={rows} /></>}</>
}
