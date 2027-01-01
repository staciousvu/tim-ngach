import type { ReactNode } from 'react'
import { type Read, type Turn, versions } from '../core/assistant.ts'
import { spanText } from '../core/clock.ts'
import type { Shape } from '../core/draw.ts'
import type { Part } from '../core/room.ts'
import { mentions } from '../core/typing.ts'
import { Canvas, Picture } from './Art.tsx'
import { Doing } from './Doing.tsx'
import { Icon, type IconName, useApp } from './lib.tsx'
import { Paper } from './Papers.tsx'
import { Say } from './Rich.tsx'
import { tr } from '../core/lang.ts'

/** Câu đang được trả lời. read: app đã đọc gì để gửi kèm, null là còn đang tìm. text: phần AI đã viết. more: câu trả lời đã trọn, AI đang nghĩ các câu hỏi tiếp. draw: đang vẽ ảnh khổ này; usual: lần vẽ trước mất bao nhiêu giây. */
export interface Run extends Omit<Part, 'read'> { read: Read[] | null; since: number; model: string; size: number; draw?: { shape: Shape; usual?: number } }

/** Nút chỉ có biểu tượng, rê chuột thì hiện tên. */
export const Tool = ({ icon, name, run, off }: { icon: IconName; name: string; run(): void; off?: boolean }) => <button type="button" className="tool" aria-label={name} title={name} disabled={off} onClick={run}><Icon n={icon} /></button>

/** Tên những thứ trợ lý đã đọc, gộp lại thành các cụm ngắn. */
function readText(list: Read[]): string[] {
  const of = (k: Read['kind']) => list.filter(r => r.kind === k).map(r => `"${r.title}"`), help = of('huongdan'), niches = of('ngach'), ideas = of('ytuong'), files = of('tep')
  return [help.length && tr`hướng dẫn ${help.join(', ')}`, list.some(r => r.kind === 'chung') && tr('danh sách ngách và ý tưởng của bạn'), niches.length && tr`ngách ${niches.join(', ')}`, ideas.length && tr`ý tưởng ${ideas.join(', ')}`, files.length && tr`tệp ${files.join(', ')}`].filter(x => typeof x === 'string')
}
/** Từng việc app đang làm cho câu hỏi này. Chỉ ghi việc đã làm thật: đọc gì, gửi cho AI nào, AI đã viết tới đâu. */
function Steps({ run }: { run: Run }) {
  const reads = readText(run.read ?? []), words = run.text.trim() ? run.text.trim().split(/\s+/).length : 0
  return <Doing since={run.since} at={run.text.length} total={Math.max(run.size, run.text.length * (run.more ? 1 : 1.1))} done={[...reads.map(t => tr`Đã đọc ${t}`), !!words && tr`${run.model} đã nhận câu hỏi`, run.more && tr`${run.model} đã viết xong câu trả lời, ${words} chữ`]}
    now={run.more ? tr`${run.model} đang nghĩ ba câu bạn có thể muốn hỏi tiếp` : words ? tr`${run.model} đang viết câu trả lời, được ${words} chữ` : run.read ? tr`${run.model} đang đọc câu hỏi và suy nghĩ` : tr('Đang tìm thông tin liên quan trong app')} />
}
/** Các bước lúc vẽ ảnh. Hãng chỉ gửi ảnh khi đã vẽ xong nên không có tiến độ từng phần, app ước theo lần vẽ trước. */
function Strokes({ run }: { run: Run }) {
  const from = run.read?.map(r => `"${r.title}"`) ?? []
  return <Doing since={run.since} at={0} total={0} usual={run.draw?.usual} done={[!!from.length && tr`Đã lấy ảnh gốc ${from.join(', ')}`, !!run.read && tr`Đã gửi lời tả cho ${run.model}`]} now={run.read ? tr`${run.model} đang vẽ ảnh` : tr('Đang chuẩn bị lời tả')}>{run.draw?.usual === undefined && <small className="muted">{tr('Ảnh nhiều chi tiết có thể mất tới 2 phút.')}</small>}</Doing>
}
/** Ai đang trả lời: hình con mèo, tên model và số giây đã chờ. */
const Teller = ({ by, ms, children }: { by?: string; ms?: number; children?: ReactNode }) => <header className="teller"><img src="icon.png" alt="" /><b>{tr('Trợ lý')}</b><span>{[by, ms !== undefined && spanText(Math.max(1, ms / 1000), true)].filter(Boolean).join(', ')}</span>{children}</header>
/** Câu hỏi của người dùng. Chỗ nhắc @Tên bấm được để mở đúng ngách hay ý tưởng đó. */
function Asked({ c }: { c: Turn }) {
  const app = useApp(); return <div className="bubble">{c.files && <ul className="slips">{c.files.map((f, i) => <Paper key={i} file={f} />)}</ul>}<p>{mentions(c.ask, c.refs).map((x, i) => typeof x === 'string' ? x : <button key={i} type="button" className="jumpto" title={x.kind === 'ngach' ? tr('Mở ngách này') : tr('Mở ý tưởng này')} onClick={() => x.kind === 'ngach' ? app.openNiche(x.id) : app.openIdea(x.id)}><Icon n={x.kind === 'ngach' ? 'luu' : 'ytuong'} />{x.title}</button>)}</p></div>
}
/** Một câu hỏi và câu trả lời. run: đang được trả lời. lost: sửa câu hỏi đang soạn thì lượt này bị bỏ. lit: vừa tìm ra lượt này. pick: chuyển sang bản trả lời khác. edit: lấy ảnh của câu này làm ảnh gốc để sửa tiếp. */
export function Exchange({ c, run, lost, lit, pick, edit, children }: { c: Turn; run?: Run; lost?: boolean; lit?: boolean; pick(spot: number): void; edit(): void; children?: ReactNode }) {
  const reads = readText(c.read ?? []), n = versions(c).length, at = c.spot ?? 0
  return <article className="turn" data-lost={lost || undefined} data-lit={lit || undefined}><Asked c={c} />
    {run?.draw ? <><Teller by={run.model} /><Canvas shape={run.draw.shape} /><Strokes run={run} /></> : run ? <><Teller by={run.model} />{run.text && <Say text={run.text} live={!run.more} />}<Steps run={run} /></>
      : c.say && <><Teller by={c.by} ms={c.ms}>{n > 1 && <span className="vers"><Tool icon="left" name={tr('Bản trả lời trước')} off={at === 0} run={() => pick(at - 1)} /><span aria-live="polite">{tr`Bản ${at + 1} trong ${n}`}</span><Tool icon="right" name={tr('Bản trả lời sau')} off={at === n - 1} run={() => pick(at + 1)} /></span>}</Teller>
        {c.art && <Picture key={c.art.id} art={c.art} shape={c.draw?.shape ?? 'ngang'} ask={c.ask} edit={edit} />}<Say text={c.say} />{c.cut && <p className="muted">{tr('Bạn đã dừng câu này giữa chừng.')}</p>}{reads.length > 0 && <p className="muted basis">{tr`Đã đọc ${reads.join('; ')}.`}</p>}</>}{children}</article>
}
