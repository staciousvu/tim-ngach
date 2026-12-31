import { type ReactNode, useEffect, useRef, useState } from 'react'
import type { Summary } from '../core/backup.ts'
import { GPT_MODEL } from '../core/openai.ts'
import { type Ai, AI_NAME, AIS, DEFAULTS, freshText, HOURS, MONTHS, type NewChannel, type Page, type Prefs, type Tell } from '../core/prefs.ts'
import { Options } from './Options.tsx'
import { Version } from './Update.tsx'
import { type Boot, call, date, dateTime, Dialog, fmt, Icon, type IconName, type KeyKind, Link, NAV, Num, type SettingsPart, useAi, useApp } from './lib.tsx'
import { useSlide } from './motion.ts'
import { Row, Toggle } from './Row.tsx'

const PARTS: [SettingsPart, string, IconName][] = [['chung', 'Chung', 'caidat'], ['tim', 'Tìm kiếm', 'tim'], ['bao', 'Thông báo', 'theodoi'], ['key', 'API key', 'chiakhoa'], ['dulieu', 'Dữ liệu', 'save'], ['gioithieu', 'Giới thiệu', 'info']]
/** Danh sách nhóm bên trái, các dòng cài đặt của nhóm bên phải. need: key người dùng vừa bấm để thêm. */
export function Settings({ part, setPart, need }: { part: SettingsPart; setPart(p: SettingsPart): void; need: KeyKind | null }) {
  const side = useRef<HTMLDivElement>(null); useSlide(side, '[aria-pressed=true]', part)
  const pick = (p: SettingsPart) => { setPart(p); document.querySelector('main:not([inert])')?.scrollTo(0, 0) }
  return <div className="config"><div className="config-side"><h1>Cài đặt</h1>
    <div className="side" ref={side} role="group" aria-label="Nhóm cài đặt">{PARTS.map(([k, t, n]) => <button key={k} aria-pressed={part === k} onClick={() => pick(k)}><Icon n={n} />{t}</button>)}</div></div>
    <div className="settings"><h2 className="part">{PARTS.find(([k]) => k === part)![1]}</h2>
      {part === 'chung' ? <General /> : part === 'tim' ? <Finding /> : part === 'bao' ? <Telling /> : part === 'key' ? <Keys need={need} /> : part === 'dulieu' ? <Backup /> : <About />}</div></div>
}

/** Lưu ngay khi đổi. Màn hình đổi trước rồi mới lưu, để bấm nhanh hai chỗ liền nhau không mất lần bấm trước. */
function usePrefs() {
  const app = useApp(), turn = useRef(0)
  return { p: app.boot.prefs, save: (x: Partial<Prefs>) => {
    const t = ++turn.current; app.setBoot({ ...app.boot, prefs: { ...app.boot.prefs, ...x } })
    void app.run(() => call<Boot>('setPrefs', x)).then(b => { if (!b) app.reload(); else if (t === turn.current) app.setBoot(b) })
  } }
}
const Reset = ({ show, onClick }: { show: boolean; onClick(): void }) => show ? <div className="acts"><button onClick={onClick}><Icon n="back" />Về mặc định ban đầu</button></div> : null
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const Check = ({ on, set, disabled, children }: { on: boolean; set(v: boolean): void; disabled?: boolean; children: ReactNode }) => <label className="inline"><input type="checkbox" checked={on} disabled={disabled} onChange={e => set(e.target.checked)} />{children}</label>

const THEMES = [['auto', 'Theo Windows'], ['light', 'Sáng'], ['dark', 'Tối']] as const
function General() {
  const app = useApp(), b = app.boot, { p, save } = usePrefs(), menu = NAV.flatMap(g => g.items).filter(([k]) => k !== 'caidat')
  return <>
    <section><h3>Khi mở app</h3>
      <Row icon="danhcho" title="Trang hiện ra đầu tiên" note="App tự nhớ kích thước và vị trí cửa sổ của lần dùng trước."><select aria-label="Trang hiện ra đầu tiên" value={p.start} onChange={e => save({ start: e.target.value as Page })}>{menu.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Row>
      <Background /></section>
    <section><h3>Giao diện</h3>
      <Row icon="mau" title="Màu nền" note="Theo Windows thì app đổi sáng tối cùng với máy."><select aria-label="Màu nền" value={b.theme} onChange={e => void app.run(async () => app.setBoot(await call('setTheme', e.target.value)))}>{THEMES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Row>
      <Toggle icon="hieuung" title="Hiệu ứng chuyển động" note="Tắt thì mọi thứ hiện ra ngay. Khi Windows tắt hiệu ứng, app cũng tắt theo." on={p.motion} set={motion => save({ motion })} />
      <Row icon="list" title="Mục hiện trong menu" note="Bỏ chọn những mục bạn không dùng, dữ liệu của mục đó vẫn còn. Trang hiện ra đầu tiên và Cài đặt luôn có trong menu." below={<div className="picker">{menu.map(([k, t]) => <Check key={k} on={!p.hidden.includes(k)} disabled={k === p.start} set={v => save({ hidden: v ? p.hidden.filter(x => x !== k) : [...p.hidden, k] })}><Icon n={k} />{t}</Check>)}</div>}><Reset show={p.hidden.length > 0} onClick={() => save({ hidden: [] })} /></Row></section></>
}
function Background() {
  const app = useApp(); return <Toggle icon="nguon" title="Khởi động cùng Windows và chạy nền" note="Khi bật, đóng cửa sổ thì app thu về khay hệ thống. Khi tắt, app vẫn cập nhật mỗi ngày một lần lúc bạn mở app." on={app.boot.background} set={on => void app.run(async () => app.setBoot(await call('setBackground', on)))} />
}
function Finding() {
  const app = useApp(), { p, save } = usePrefs(), [f, setF] = useState<NewChannel>(p.fresh)
  const set = (x: Partial<NewChannel>) => { const n = { ...f, ...x }; setF(n); save({ fresh: n }) }
  return <>
    <section><h3>Mặc định khi quét</h3>
      <div className="opt-body alone"><p className="muted">Tìm ngách và Danh sách chờ mở ra với các lựa chọn này. Mỗi lần quét bạn vẫn đổi được.</p>
        <Options v={p.scan} set={x => x.durations && !x.durations.length ? app.toast('Cần giữ ít nhất một độ dài.', true) : save({ scan: { ...p.scan, ...x } })} />
        <Reset show={!same(p.scan, DEFAULTS.scan)} onClick={() => save({ scan: DEFAULTS.scan })} /></div></section>
    <section><h3>Thế nào là kênh mới, nhỏ</h3>
      <Row icon="nguoi" title="Sub đến" note="Để trống thì không giới hạn."><Num aria-label="Sub đến" value={f.subs} onChange={subs => set({ subs })} placeholder="Không giới hạn" /></Row>
      <Row icon="kenh" title="View của video từ" note="Để trống thì không giới hạn."><Num aria-label="View của video từ" value={f.views} onChange={views => set({ views })} placeholder="Không giới hạn" /></Row>
      <Row icon="lich" title="Kênh tạo trong"><select aria-label="Kênh tạo trong" value={f.months} onChange={e => set({ months: +e.target.value })}>{MONTHS.map(m => <option key={m} value={m}>{m} tháng qua</option>)}</select></Row>
      <p className="muted">{freshText(f, true)}. Dùng cho nút "Kênh mới, nhỏ, view cao", nút "Kênh mới, ít sub" và phần Kênh mới nhiều view ở trang Dành cho bạn.</p>
      <Reset show={!same(f, DEFAULTS.fresh)} onClick={() => set(DEFAULTS.fresh)} /></section></>
}

const hour = (h: number) => `${h}:00`
function Telling() {
  const app = useApp(), { p, save } = usePrefs(), t = p.tell, set = (x: Partial<Tell>) => save({ tell: { ...t, ...x } })
  return <>
    <section><h3>Báo trên Windows khi</h3>
      <Toggle icon="co" title="Video hoặc kênh chạm mốc bạn đặt" on={t.goal} set={goal => set({ goal })} />
      <Toggle icon="theodoi" title="Kênh theo dõi có video mới" on={t.follow} set={follow => set({ follow })} />
      <Toggle icon="refresh" title="Ngách tự quét có video mới xuất hiện" on={t.niche} set={niche => set({ niche })} />
      <p className="muted">App kiểm tra mỗi ngày một lần, khi đang mở hoặc chạy nền. Lúc bạn đang dùng app thì tin có video mới hiện ngay trong app. Tắt báo thì nhãn Mới và con số trong menu vẫn còn.</p>
      {!app.boot.background && <Background />}
      <Row icon="info" title="Thử xem thông báo có hiện không" note="Nếu không thấy, mở Cài đặt của Windows, vào Hệ thống, Thông báo và bật cho Tìm Ngách."><button onClick={() => app.run(async () => { await call('tryNotice'); app.toast('Đã gửi một thông báo thử.') })}>Gửi thử một thông báo</button></Row></section>
    <section><h3>Giờ yên tĩnh</h3>
      <Toggle icon="yen" title="Không hiện thông báo trong khung giờ này" note="Thông báo tới trong lúc này được giữ lại và hiện khi hết giờ yên tĩnh." on={t.quiet} set={quiet => set({ quiet })} />
      <Row icon="gio" title="Khung giờ"><div className="hours"><select aria-label="Yên tĩnh từ" value={t.from} disabled={!t.quiet} onChange={e => set({ from: +e.target.value })}>{HOURS.filter(h => h !== t.to).map(h => <option key={h} value={h}>{hour(h)}</option>)}</select>đến
        <select aria-label="Yên tĩnh đến" value={t.to} disabled={!t.quiet} onChange={e => set({ to: +e.target.value })}>{HOURS.filter(h => h !== t.from).map(h => <option key={h} value={h}>{hour(h)}{h < t.from ? ' hôm sau' : ''}</option>)}</select></div></Row></section></>
}

const NOTES: Record<Ai, string> = { gemini: 'Có mức miễn phí. Lấy được kịch bản từ link YouTube.', chatgpt: 'Trả phí theo lượt dùng, không nằm trong gói ChatGPT Plus.', claude: 'Trả phí theo lượt dùng.' }
function Keys({ need }: { need: KeyKind | null }) {
  const { boot: b } = useApp(), { p, save } = usePrefs(), { who, name } = useAi(), has = { gemini: b.hasGemini, chatgpt: b.hasChatgpt, claude: b.hasClaude }, want = p.ai, [picked, setPicked] = useState(false)
  const open = (k: Ai) => need === k || (want === k && !has[k] && (picked || (need !== 'youtube' && (k !== 'gemini' || !b.sample)))) // vừa chọn AI thì mở ô key của nó; mới vào trang mà còn dữ liệu mẫu thì mở key YouTube trước
  return <>
    <section><h3>YouTube</h3>
      <KeyCard kind="youtube" has={!b.sample} open={b.sample && (!need || need === 'youtube')} seek={need === 'youtube'} note={b.sample ? 'App đang chạy bằng dữ liệu mẫu. Thêm key miễn phí để quét YouTube thật.' : 'App đang quét YouTube thật.'}
        about={<p>{b.sample ? 'Ngách và từ khóa lưu trong bản mẫu không chuyển sang bản thật.' : 'Nếu xóa key, ngách của bạn vẫn còn và hiện lại khi thêm key.'}</p>}>
        <li>Mở <Link href="https://console.cloud.google.com/projectcreate">Google Cloud Console</Link>, đăng nhập và tạo một dự án mới.</li>
        <li>Mở trang <Link href="https://console.cloud.google.com/apis/library/youtube.googleapis.com">YouTube Data API v3</Link>, chọn đúng dự án rồi bấm Enable.</li>
        <li>Mở trang <Link href="https://console.cloud.google.com/apis/credentials">Credentials</Link>, bấm Create credentials, chọn API key.</li>
        <li>Nên giới hạn key chỉ dùng cho YouTube Data API v3, rồi dán key vào ô trên.</li></KeyCard></section>
    <section><h3>AI</h3>
      <Row icon="ai" title="AI dùng trong app" note={who === want ? `${name} làm các việc: gợi ý chủ đề, chia nhỏ ngách, dịch và góp ý.` : who ? `Chưa có key ${AI_NAME[want]} nên app đang tạm dùng ${name}.` : `Thêm key ${AI_NAME[want]} bên dưới để app gợi ý chủ đề, chia nhỏ ngách, dịch và góp ý.`}>
        <select aria-label="AI dùng trong app" value={want} onChange={e => { setPicked(true); save({ ai: e.target.value as Ai }) }}>{AIS.map(k => <option key={k} value={k}>{AI_NAME[k]}</option>)}</select></Row>
      {want !== 'gemini' && <p className="muted">Riêng việc tự lấy kịch bản từ video luôn dùng Gemini, vì {AI_NAME[want]} không nhận link YouTube.{b.hasGemini ? '' : ' Muốn app tự lấy thì thêm cả key Gemini.'}</p>}
      <KeyCard kind="gemini" has={has.gemini} open={open('gemini')} seek={need === 'gemini'} note={NOTES.gemini}
        about={<><p>Mở ô Kịch bản là app tự lấy lời nói trong video thành bài văn liền mạch. App chỉ gửi cho Google link video và lời dặn lấy kịch bản. Các việc khác chỉ gửi từ khóa, tên nước, những gì bạn chọn trong hộp, câu cần dịch, hoặc ghi chú bạn đã xem trước khi xin góp ý.</p>
          <p>Key miễn phí cho tối đa 8 giờ video YouTube mỗi ngày, và Google có thể dùng nội dung gửi lên để cải thiện sản phẩm của họ. Việc lấy kịch bản Google còn đang thử nghiệm nên mức miễn phí có thể đổi; dự án của key có bật thanh toán thì Google tính tiền.</p></>}>
        <li>Mở <Link href="https://aistudio.google.com/api-keys">Google AI Studio</Link>, đăng nhập bằng tài khoản Google và đồng ý điều khoản.</li>
        <li>Bấm Create API key. Nếu được hỏi dự án, chọn tạo dự án mới.</li>
        <li>Sao chép key rồi dán vào ô trên. Key này khác key YouTube.</li></KeyCard>
      <KeyCard kind="chatgpt" has={has.chatgpt} open={open('chatgpt')} seek={need === 'chatgpt'} note={NOTES.chatgpt}
        about={<><p>Key này dùng tiền riêng của phần API, phải nạp trước, ít nhất 5 USD. Có gói ChatGPT Plus rồi vẫn phải nạp. Model {GPT_MODEL} giá $2 mỗi triệu token gửi đi và $10 mỗi triệu token trả về (giá tháng 12/2026).</p>
          <p>App chỉ gửi từ khóa, tên nước, những gì bạn chọn trong hộp, câu cần dịch, hoặc ghi chú bạn đã xem trước khi xin góp ý. Theo OpenAI, nội dung gửi qua API mặc định không dùng để huấn luyện và được giữ tối đa 30 ngày để chống lạm dụng.</p></>}>
        <li>Mở trang <Link href="https://platform.openai.com/settings/organization/billing/overview">Billing của OpenAI</Link>, đăng nhập và nạp tiền.</li>
        <li>Mở trang <Link href="https://platform.openai.com/settings/organization/api-keys">API keys</Link>, bấm Create new secret key.</li>
        <li>Sao chép key ngay vì trang đó chỉ hiện một lần, rồi dán vào ô trên.</li></KeyCard>
      <KeyCard kind="claude" has={has.claude} open={open('claude')} seek={need === 'claude'} note={NOTES.claude}
        about={<p>Anthropic tính phí theo lượt dùng; model {b.aiModel} giá $4 mỗi triệu token gửi đi và $20 mỗi triệu token trả về (giá tháng 12/2026), và cần lưu dữ liệu 30 ngày phía Anthropic. App chỉ gửi từ khóa, tên nước, những gì bạn chọn trong hộp, câu cần dịch, hoặc ghi chú bạn đã xem trước khi xin góp ý.</p>}>
        <li>Mở <Link href="https://platform.claude.com/settings/keys">Claude Console</Link>, đăng nhập và tạo một key.</li>
        <li>Sao chép key rồi dán vào ô trên.</li></KeyCard></section></>
}
const KEYS: Record<KeyKind, string> = { youtube: 'API key YouTube', gemini: 'API key Gemini', chatgpt: 'API key ChatGPT', claude: 'API key Claude' }
/** Một key: dòng tóm tắt luôn thấy, bấm vào thì mở ra ô nhập và cách lấy. open đổi thì mở hoặc đóng theo. seek: cuộn tới và đặt con trỏ vào ô nhập. */
function KeyCard({ kind, has, open, seek, note, about, children }: { kind: KeyKind; has: boolean; open: boolean; seek: boolean; note: string; about: ReactNode; children: ReactNode }) {
  const app = useApp(), [v, setV] = useState(''), [busy, setBusy] = useState(false), [on, setOn] = useState(open), box = useRef<HTMLDetailsElement>(null)
  useEffect(() => { if (open) setOn(true) }, [open])
  useEffect(() => { if (seek) { box.current?.scrollIntoView({ block: 'center' }); box.current?.querySelector('input')?.focus({ preventScroll: true }) } }, [seek])
  const act = async (f: () => Promise<Boot>, msg: string) => { setBusy(true); const b = await app.run(f); setBusy(false); if (b) { setV(''); app.setBoot(b); app.toast(msg) } }
  return <details className="opt-more" ref={box} open={on} onToggle={e => setOn(e.currentTarget.open)}>
    <summary><Icon n={kind === 'youtube' ? 'phim' : 'chiakhoa'} /><span className="opt-text"><span>{KEYS[kind]}</span><small>{note}</small></span><span className={has ? 'state-key on' : 'state-key'}>{has && <Icon n="check" />}{has ? 'Đã có key' : 'Chưa có key'}</span><Icon n="down" /></summary>
    <div className="opt-body">{has ? <p className="keyed"><span>Đã lưu key, mã hóa trên máy này.</span><button disabled={busy} onClick={() => act(() => call('clearKey', kind), 'Đã xóa key.')}>Xóa key</button></p>
      : <form className="join" onSubmit={e => { e.preventDefault(); if (v.trim()) void act(() => call('setKey', kind, v), 'Đã lưu key.') }}><input type="password" autoComplete="off" aria-label={KEYS[kind]} value={v} onChange={e => setV(e.target.value)} placeholder="Dán API key vào đây" /><button className="primary" disabled={!v.trim() || busy}>{busy ? 'Đang kiểm tra…' : 'Lưu key'}</button></form>}
      {!has && <div><h4>Cách lấy key</h4><ol>{children}</ol></div>}{about}</div></details>
}
type Backups = { dir: string | null; last: number | null; error: string | null; keep: number; found: string[]; undo: boolean }
function Backup() {
  const app = useApp(), [b, setB] = useState<Backups | null>(null), [ask, setAsk] = useState<Summary | null>(null), [busy, setBusy] = useState(false)
  const load = () => app.run(async () => setB(await call('backups')))
  useEffect(() => { void load() }, [app.changed])
  if (!b) return null
  const day = (n: string) => date(n.slice(9, 19)), choose = () => app.run(async () => { const r = await call<Backups | null>('backupDir'); if (r) { setB(r); if (r.last) app.toast('Đã lưu một bản vào thư mục này.') } }).then(load)
  const parts = ask && [[ask.niches, 'ngách'], [ask.keywords, 'từ khóa'], [ask.ideas, 'ý tưởng'], [ask.follows, 'kênh theo dõi'], [ask.scripts, 'kịch bản'], [ask.files, 'file đã nhập']].filter(([n]) => n).map(([n, t]) => `${fmt(n as number)} ${t}`)
  return <section><h3>Sao lưu và khôi phục</h3>
    <Row icon="folder" title="Thư mục tự lưu" note={b.dir ? <span className="path">{b.dir}</span> : 'App lưu một bản mỗi tuần vào thư mục bạn chọn. Chọn thư mục trong OneDrive thì có luôn bản ở ngoài máy.'} below={b.error ? <p className="warn flat">{b.error}</p> : b.dir && <p className="muted">{b.last ? `Lần gần nhất: ${dateTime(b.last)}. App giữ ${b.keep} bản mới nhất.` : b.found.length ? `Thư mục này đã có bản sao lưu ngày ${day(b.found[0]!)}. Bấm Khôi phục từ file để lấy lại.` : 'Bạn chưa có gì để lưu. App sẽ tự lưu khi bạn có ngách, từ khóa hoặc ý tưởng.'}</p>}>
      {b.dir ? <><button onClick={choose}>Đổi thư mục</button><button onClick={() => app.run(async () => setB(await call('backupOff')))}>Tắt tự lưu</button></> : <button className="primary" onClick={choose}>Chọn thư mục</button>}</Row>
    <Row icon="save" title="Lưu ra một file" note="Có ngách, từ khóa, ý tưởng, kịch bản, kênh theo dõi, bộ lọc, lựa chọn trong Cài đặt và file đã nhập."><button onClick={() => app.run(async () => { const f = await call<string | null>('backupNow'); if (f) app.toast(`Đã lưu: ${f}`) }).then(load)}>Lưu một bản ngay</button></Row>
    <Row icon="import" title="Lấy lại từ bản đã lưu" note="App cho bạn xem trong file có gì trước khi thay dữ liệu đang có."><button onClick={() => app.run(async () => { const s = await call<Summary | null>('backupPick'); if (s) setAsk(s) })}>Khôi phục từ file</button></Row>
    {b.undo && <Row icon="back" title="Lần khôi phục gần nhất" note="App giữ một bản của dữ liệu trước lần khôi phục đó."><button onClick={() => app.run(async () => setAsk(await call('backupUndo')))}>Quay về trước lần khôi phục</button></Row>}
    <p className="muted">Các dữ liệu này chỉ nằm trên máy này. File không có API key và số liệu YouTube; số liệu được lấy lại khi app cập nhật. File không đặt mật khẩu, nên ai mở được thư mục thì đọc được ghi chú của bạn.</p>
    {ask && <Dialog title="Khôi phục bản này?" onClose={() => setAsk(null)}><p>Bản lưu lúc {new Date(ask.at).toLocaleString('vi-VN')}: {parts!.length ? parts!.join(', ') : 'không có ngách, từ khóa hay ý tưởng nào'}.</p><p>Nội dung này sẽ thay cho ngách, từ khóa, ý tưởng, kênh theo dõi, danh sách chờ, bộ lọc và lựa chọn trong Cài đặt đang có. App giữ lại một bản của dữ liệu hiện tại để bạn quay về được.</p>
      <div className="acts"><button autoFocus onClick={() => setAsk(null)}>Không khôi phục</button><button className="primary" disabled={busy} onClick={async () => { setBusy(true); const ok = await app.run(async () => { await call('backupRestore'); return true }); if (ok) sessionStorage.told = 'Đã khôi phục dữ liệu.'; else setBusy(false) }}>Khôi phục</button></div></Dialog>}</section>
}
function About() {
  const { p, save } = usePrefs()
  return <><Version auto={p.update} setAuto={update => save({ update })} />
    <section><h3>Dữ liệu và quyền riêng tư</h3><div className="opt-body alone prose">
      <p>App dùng YouTube API Services. Khi dùng app, bạn đồng ý với <Link href="https://www.youtube.com/t/terms">Điều khoản dịch vụ của YouTube</Link>; Google xử lý dữ liệu theo <Link href="https://policies.google.com/privacy">Chính sách quyền riêng tư của Google</Link>. App không thuộc YouTube hay Google.</p>
      <p>Key, ghi chú, kịch bản và kết quả nằm trên máy này. App không thu thập thông tin nào khác. Số liệu YouTube tự xóa sau 30 ngày nếu không được cập nhật.</p>
      <h4>App gửi gì ra ngoài</h4><ul>
        <li>YouTube: từ khóa khi bạn quét, thể loại bạn chọn ở Dành cho bạn, các kênh bạn theo dõi. Danh sách chờ tự quét khi app đang mở. Bình luận chỉ được đọc khi bạn mở và không lưu lại.</li>
        <li>Trình phát YouTube: khi bạn xem video trong app, YouTube biết bạn xem video đó như khi xem trên web.</li>
        <li>Google Trends: tên nước, để lấy từ khóa đang lên. Wikipedia: chủ đề bạn gõ ở Độ bền chủ đề.</li>
        <li>AI bạn chọn, nếu đã thêm key: từ khóa, câu trả lời của bạn trong hộp gợi ý, câu cần dịch và ghi chú bạn xin góp ý. Gemini nhận thêm link video để lấy kịch bản khi bạn mở ô Kịch bản.</li>
        <li>GitHub: app hỏi xem có bản mới không và tải về. Bạn tắt được ở trên.</li></ul>
      <p>Ảnh trong Thử ảnh bìa không rời khỏi máy.</p></div></section></>
}
