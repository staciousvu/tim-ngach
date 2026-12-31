import { useEffect, useMemo, useState } from 'react'
import { matcher } from '../core/filters.ts'
import type { Comment, CommentPage, Video } from '../core/types.ts'
import { isQuestion } from '../core/words.ts'
import { call, date, Dialog, fmt, Link, useApp } from './lib.tsx'

type Sort = 'noibat' | 'thich' | 'moi'
/** Chỉ đọc và hiện, không lưu bình luận vào máy. */
/** onClose không có: nằm trong khung xem video thay vì mở hộp riêng. */
export function Comments({ video, onClose }: { video: Pick<Video, 'id' | 'title'>; onClose?(): void }) {
  const app = useApp(), [list, setList] = useState<Comment[]>([]), [next, setNext] = useState<string | null>(null), [state, setState] = useState<'dang' | 'xong' | 'loi'>('dang'), [error, setError] = useState('')
  const [text, setText] = useState(''), [ask, setAsk] = useState(false), [sort, setSort] = useState<Sort>('noibat')
  async function load(cursor: string | null) {
    setState('dang'); setError('')
    try { const p = await call<CommentPage>('comments', video.id, cursor); setList(o => { const had = new Set(o.map(c => c.id)); return [...o, ...p.list.filter(c => !had.has(c.id))] }); setNext(p.next); setState('xong') }
    catch (e) { setError((e as Error).message); setState('loi') }
  }
  useEffect(() => { void load(null) }, [])
  const shown = useMemo(() => { const m = matcher(text), l = list.filter(c => (!ask || isQuestion(c.text)) && m(c.text)); return sort === 'thich' ? l.sort((a, b) => b.likes - a.likes) : sort === 'moi' ? l.sort((a, b) => b.at.localeCompare(a.at)) : l }, [list, text, ask, sort])
  const body = <>{onClose && <p className="muted">{video.title}</p>}
    <div className="bar"><input className="grow" aria-label="Chữ trong bình luận" value={text} onChange={e => setText(e.target.value)} placeholder="Tìm chữ trong bình luận" />
      <label className="inline"><input type="checkbox" checked={ask} onChange={e => setAsk(e.target.checked)} />Chỉ câu hỏi</label>
      <label className="inline">Xếp theo<select value={sort} onChange={e => setSort(e.target.value as Sort)}><option value="noibat">YouTube xếp nổi bật</option><option value="thich">Nhiều lượt thích</option><option value="moi">Mới nhất</option></select></label></div>
    <div className="found talk" tabIndex={0} role="region" aria-label="Danh sách bình luận">{error && <p className="warn">{error}</p>}
      {shown.length > 0 && <ul>{shown.map(c => <li key={c.id}><p className="say">{c.text}</p><p className="muted">{c.author}, {date(c.at)}. {fmt(c.likes)} lượt thích{c.replies > 0 && `, ${fmt(c.replies)} trả lời`}</p></li>)}</ul>}
      {!shown.length && !error && <p className="empty">{state === 'dang' ? 'Đang đọc bình luận…' : list.length ? 'Không có bình luận nào khớp. Đổi chữ tìm hoặc lấy thêm bình luận.' : 'Video này chưa có bình luận.'}</p>}</div>
    <div className="bar"><p className="muted" aria-live="polite">{list.length > 0 && `Hiện ${fmt(shown.length)} trong ${fmt(list.length)} bình luận đã lấy. ${app.boot.sample ? 'Bình luận mẫu.' : 'Bình luận từ YouTube.'}`}</p><Link href={`https://www.youtube.com/watch?v=${video.id}`}>Mở trên YouTube</Link></div>
    <div className="acts">{onClose && <button onClick={onClose}>Đóng</button>}{(next || state === 'loi') && <button disabled={state === 'dang'} onClick={() => void load(next)}>{state === 'dang' ? 'Đang lấy…' : state === 'loi' ? 'Thử lại' : 'Lấy thêm bình luận'}</button>}</div></>
  return onClose ? <Dialog title="Bình luận" wide onClose={onClose}>{body}</Dialog> : <aside aria-label="Bình luận"><h2>Bình luận</h2>{body}</aside>
}
