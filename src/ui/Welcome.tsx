import { type ReactNode, useEffect, useRef, useState } from 'react'
import { type Ai, AI_NAME, AIS, GIVER_NAME } from '../core/prefs.ts'
import { KeySteps } from './KeySteps.tsx'
import { type Boot, call, Icon, type IconName, type KeyKind, useApp } from './lib.tsx'
import { Rules, Sent } from './Privacy.tsx'
import { Row, Toggle } from './Row.tsx'
import { type Lang, LANG_NAME, tr } from '../core/lang.ts'

const NOTES: Record<Ai, string> = { gemini: 'Có mức miễn phí. Lấy được kịch bản từ link YouTube.', chatgpt: 'Trả phí theo lượt dùng, không nằm trong gói ChatGPT Plus.', claude: 'Trả phí theo lượt dùng.' }
const STEPS = ['Chào mừng', 'Key YouTube', 'Thêm AI', 'Bắt đầu']
/** Màn hình trước khi vào app. Người mới đi đủ bốn bước; người đã dùng app chỉ xem và đồng ý điều khoản. onDone: vào app rồi làm việc này. */
export function Welcome({ onDone }: { onDone(next?: () => void): void }) {
  const app = useApp(), b = app.boot, short = b.askedBackground, [at, setAt] = useState(b.agreed ? 1 : 0), [daily, setDaily] = useState(false), body = useRef<HTMLDivElement>(null)
  useEffect(() => { body.current?.scrollTo(0, 0); body.current?.querySelector('h1')?.focus({ preventScroll: true }) }, [at]) // trình đọc màn hình đọc tên bước mới
  const agree = () => app.run(async () => { const now = await call<Boot>('agree'); if (!short) setAt(1); app.setBoot(now) })
  const enter = (next: () => void) => app.run(async () => { app.setBoot(await call<Boot>('setBackground', daily)); onDone(next) })
  const turn = (ai: Ai) => { app.setBoot({ ...b, prefs: { ...b.prefs, ai } }); void app.run(() => call('setPrefs', { ai })) }, ai = b.prefs.ai, has = { gemini: b.hasGemini, chatgpt: b.hasChatgpt, claude: b.hasClaude }[ai]
  return <div className="welcome"><aside><img src="icon.png" alt="" /><b>Creator Manager</b>{!short && <ol>{STEPS.map((t, i) => <li key={t} aria-current={i === at ? 'step' : undefined} className={i < at ? 'passed' : undefined}><i>{i < at ? <Icon n="check" /> : i + 1}</i>{tr(t)}</li>)}</ol>}</aside>
    <div className="welcome-body" ref={body} key={at}>{at === 0 ? <>
      <h1 tabIndex={-1}>{short ? tr('Trước khi dùng tiếp') : tr('Chào mừng bạn tới Creator Manager')}</h1>
      <p className="muted">{short ? tr('App giờ có thể chia sẻ cho nhiều người dùng, nên cần bạn đọc và đồng ý một lần. Dữ liệu của bạn vẫn còn nguyên.') : tr('App giúp bạn tìm ngách YouTube cho video dài, lưu ý tưởng và viết kịch bản.')}</p>
      <Row icon="ngonngu" title={tr('Ngôn ngữ (Language)')}><select aria-label={tr('Ngôn ngữ (Language)')} value={b.prefs.lang} onChange={e => app.run(async () => app.setBoot(await call<Boot>('setPrefs', { lang: e.target.value as Lang })))}>{Object.entries(LANG_NAME).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Row>
      <section className="opt-body alone"><h2>{tr('Điều khoản và quyền riêng tư')}</h2><Rules /><ul className="ticks">
        <li><Icon n="check" />{tr('Ngách, ghi chú, kịch bản và API key nằm trên máy này. Người làm app không nhận được gì.')}</li>
        <li><Icon n="check" />{tr('App hỏi YouTube để lấy video và kênh, và chỉ gửi cho AI bạn chọn những gì bạn nhờ nó làm.')}</li></ul>
        <details><summary>{tr('Xem đủ những gì app gửi ra ngoài')}</summary><div className="prose"><Sent /></div></details></section>
      <div className="acts"><button onClick={() => void call('leave')}><Icon n="clear" />{tr('Không đồng ý, thoát')}</button><button className="primary" onClick={agree}><Icon n="check" />{short ? tr('Đồng ý và vào app') : tr('Đồng ý và tiếp tục')}</button></div>
    </> : at === 1 ? <KeyStep kind="youtube" has={!b.sample} title={tr('Lấy key YouTube')} lead={tr('Key là mã riêng để app hỏi YouTube thay bạn. Lấy miễn phí và chỉ làm một lần. Mỗi người dùng key của mình, đừng dùng chung.')} skip={tr('Để sau, xem bằng dữ liệu mẫu')} note={tr('Ngách và từ khóa lưu trong bản mẫu không chuyển sang bản thật.')} onNext={() => setAt(2)} />
      : at === 2 ? <KeyStep kind={ai} has={has} title={tr('Thêm AI, nếu bạn muốn')} lead={tr('AI gợi ý chủ đề, viết kịch bản cùng bạn, dịch và trả lời câu hỏi. Không có AI thì app vẫn tìm ngách bình thường.')} skip={tr('Để sau')} onBack={() => setAt(1)} onNext={() => setAt(3)}>
        <fieldset className="models"><legend className="sr">{tr('AI dùng trong app')}</legend>{AIS.map(k => <label key={k}><input type="radio" name="who" checked={k === ai} onChange={() => turn(k)} /><span className="opt-text"><span>{AI_NAME[k]}{k === 'gemini' && <em>{tr('Nên dùng')}</em>}</span><small>{tr(NOTES[k])}</small></span></label>)}</fieldset></KeyStep>
      : <><h1 tabIndex={-1}>{tr('Xong rồi, bạn muốn bắt đầu từ đâu?')}</h1><p className="muted">{tr('Chọn một cách. Các phần còn lại luôn có ở menu bên trái.')}</p>
        <div className="starts">{([['ytuong', tr('Chưa biết làm chủ đề gì'), tr('Trả lời vài câu, AI gợi ý chủ đề hợp với bạn.'), app.spark], ['tim', tr('Đã có từ khóa'), tr('Gõ từ khóa và xem video nào đang có nhiều view.'), () => app.go('tim')], ['danhcho', tr('Xem đang có gì hot'), tr('Video và kênh mới nhiều view, không cần gõ gì.'), () => app.go('danhcho')], ['hoi', tr('Hỏi AI cách dùng app'), tr('Hỏi bằng lời thường, AI chỉ đúng chỗ cần bấm.'), () => app.go('hoi')]] as [IconName, string, string, () => void][]).map(([n, t, s, go]) => <button key={n} onClick={() => enter(go)}><Icon n={n} /><span><b>{t}</b><small>{s}</small></span><Icon n="right" /></button>)}</div>
        <Toggle icon="refresh" title={tr('Cập nhật mỗi ngày, kể cả khi đóng cửa sổ')} note={tr('App mở cùng Windows, chạy nền và lấy số mới của các kênh, video bạn đã lưu. Đổi được trong Cài đặt.')} on={daily} set={setDaily} />
        <div className="acts"><button onClick={() => setAt(2)}><Icon n="back" />{tr('Quay lại')}</button></div></>}</div></div>
}
/** Một bước nhập key: cách lấy, ô dán, và lối đi tiếp khi chưa muốn nhập. */
function KeyStep({ kind, has, title, lead, skip, note, onBack, onNext, children }: { kind: KeyKind; has: boolean; title: string; lead: string; skip: string; note?: string; onBack?(): void; onNext(): void; children?: ReactNode }) {
  const name = kind === 'youtube' ? 'YouTube' : GIVER_NAME[kind]
  return <><h1 tabIndex={-1}>{title}</h1><p className="muted">{lead}</p>{children}
    <section className="opt-body alone">{has ? <p className="done"><Icon n="check" />{tr`Đã có key ${name}, mã hóa trên máy này.`}</p> : <><h2>{tr`Cách lấy key ${name}`}</h2><KeySteps kind={kind} /><KeyForm key={kind} kind={kind} name={name} /></>}</section>
    {!has && note && <p className="muted">{note}</p>}
    <div className="acts">{onBack && <button onClick={onBack}><Icon n="back" />{tr('Quay lại')}</button>}{has ? <button className="primary" onClick={onNext}><Icon n="right" />{tr('Tiếp tục')}</button> : <button onClick={onNext}><Icon n="right" />{skip}</button>}</div></>
}
/** Ô dán key. Tách riêng để đổi AI thì chỉ ô này làm mới, các phần khác của trang đứng yên và chỗ đang chọn không bị mất. */
function KeyForm({ kind, name }: { kind: KeyKind; name: string }) {
  const app = useApp(), [v, setV] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const save = async () => { setBusy(true); setError(''); try { app.setBoot(await call<Boot>('setKey', kind, v)) } catch (e) { setError((e as Error).message) } setBusy(false) }
  return <><form className="join" onSubmit={e => { e.preventDefault(); if (v.trim() && !busy) void save() }}><input type="password" autoComplete="off" aria-label={`API key ${name}`} aria-describedby="key-error" value={v} onChange={e => { setV(e.target.value); setError('') }} placeholder={tr('Dán API key vào đây')} /><button className="primary" disabled={!v.trim() || busy}><Icon n="save" />{busy ? tr('Đang kiểm tra…') : tr('Lưu key')}</button></form>
      <p id="key-error" className={error ? 'warn' : undefined} aria-live="polite">{error}</p></>
}
