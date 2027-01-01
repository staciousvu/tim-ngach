import { useEffect, useMemo, useState } from 'react'
import { matcher } from '../core/filters.ts'
import type { Comment, CommentPage, Video } from '../core/types.ts'
import { isQuestion } from '../core/words.ts'
import { call, date, Dialog, fmt, Link, useApp, Icon } from './lib.tsx'
import { tr } from '../core/lang.ts'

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
    <div className="bar"><input data-find className="grow" aria-label={tr('Chữ trong bình luận')} value={text} onChange={e => setText(e.target.value)} placeholder={tr('Tìm chữ trong bình luận')} />
      <label className="inline"><input type="checkbox" checked={ask} onChange={e => setAsk(e.target.checked)} />{tr('Chỉ câu hỏi')}</label>
      <label className="inline">{tr('Xếp theo')}<select value={sort} onChange={e => setSort(e.target.value as Sort)}><option value="noibat">{tr('YouTube xếp nổi bật')}</option><option value="thich">{tr('Nhiều lượt thích')}</option><option value="moi">{tr('Mới nhất')}</option></select></label></div>
    <div className="found talk" tabIndex={0} role="region" aria-label={tr('Danh sách bình luận')}>{error && <p className="warn">{error}</p>}
      {shown.length > 0 && <ul>{shown.map(c => <li key={c.id}><p className="say">{c.text}</p><p className="muted">{tr`${c.author}, ${date(c.at)}. ${fmt(c.likes)} lượt thích`}{c.replies > 0 && tr`, ${fmt(c.replies)} trả lời`}</p></li>)}</ul>}
      {!shown.length && !error && <p className="empty">{state === 'dang' ? tr('Đang đọc bình luận…') : list.length ? tr('Không có bình luận nào khớp. Đổi chữ tìm hoặc lấy thêm bình luận.') : tr('Video này chưa có bình luận.')}</p>}</div>
    <div className="bar"><p className="muted" aria-live="polite">{list.length > 0 && tr`Hiện ${fmt(shown.length)} trong ${fmt(list.length)} bình luận đã lấy. ${app.boot.sample ? tr('Bình luận mẫu.') : tr('Bình luận từ YouTube.')}`}</p><Link href={`https://www.youtube.com/watch?v=${video.id}`}>{tr('Mở trên YouTube')}</Link></div>
    <div className="acts">{onClose && <button onClick={onClose}><Icon n="clear" />{tr('Đóng')}</button>}{(next || state === 'loi') && <button disabled={state === 'dang'} onClick={() => void load(next)}><Icon n={state === 'loi' ? 'refresh' : 'add'} />{state === 'dang' ? tr('Đang lấy…') : state === 'loi' ? tr('Thử lại') : tr('Lấy thêm bình luận')}</button>}</div></>
  return onClose ? <Dialog title={tr('Bình luận')} wide onClose={onClose}>{body}</Dialog> : <aside aria-label={tr('Bình luận')}><h2>{tr('Bình luận')}</h2>{body}</aside>
}
