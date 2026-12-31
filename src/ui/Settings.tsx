import { type ReactNode, useEffect, useRef, useState } from 'react'
import type { Summary } from '../core/backup.ts'
import { DEFAULTS, freshText, HOURS, MONTHS, type NewChannel, type Page, type Prefs, type Tell } from '../core/prefs.ts'
import { Options } from './Options.tsx'
import { Version } from './Update.tsx'
import { type Boot, call, date, dateTime, Dialog, fmt, Icon, Link, NAV, Num, type SettingsPart, useApp, Switch } from './lib.tsx'

const PARTS: [SettingsPart, string][] = [['chung', 'Chung'], ['tim', 'Tìm kiếm'], ['bao', 'Thông báo'], ['key', 'API key'], ['dulieu', 'Dữ liệu']]
export function Settings({ part, setPart }: { part: SettingsPart; setPart(p: SettingsPart): void }) {
  const app = useApp(), b = app.boot
  return <><header className="head"><h1>Cài đặt</h1></header>
    <div className="tabs" role="group" aria-label="Nhóm cài đặt">{PARTS.map(([k, t]) => <button key={k} aria-pressed={part === k} onClick={() => setPart(k)}>{t}</button>)}</div>
    <div className="settings">{part === 'chung' ? <General /> : part === 'tim' ? <Finding /> : part === 'bao' ? <Telling /> : part === 'key' ? <>
    <section><h2>API key YouTube</h2><p>{b.sample ? 'App đang chạy bằng dữ liệu mẫu. Thêm key miễn phí để quét YouTube thật. Ngách và từ khóa lưu trong bản mẫu không chuyển sang bản thật.' : 'App đang quét YouTube thật. Nếu xóa key, ngách của bạn vẫn còn và hiện lại khi thêm key.'}</p><KeyBox kind="youtube" has={!b.sample} />
      <details open={b.sample}><summary>Cách lấy key</summary><ol>
        <li>Mở <Link href="https://console.cloud.google.com/projectcreate">Google Cloud Console</Link>, đăng nhập và tạo một dự án mới.</li>
        <li>Mở trang <Link href="https://console.cloud.google.com/apis/library/youtube.googleapis.com">YouTube Data API v3</Link>, chọn đúng dự án rồi bấm Enable.</li>
        <li>Mở trang <Link href="https://console.cloud.google.com/apis/credentials">Credentials</Link>, bấm Create credentials, chọn API key.</li>
        <li>Nên giới hạn key chỉ dùng cho YouTube Data API v3, rồi dán key vào ô trên.</li></ol></details></section>
    <section><h2>Gemini: tự lấy kịch bản, gợi ý và chia nhỏ ngách</h2><p>Không bắt buộc. Có key này thì mở ô Kịch bản là app tự lấy lời nói trong video thành bài văn liền mạch, kèm bản dịch tiếng Việt. App chỉ gửi cho Google link video và lời dặn lấy kịch bản; bài tiếng nước ngoài thì gửi thêm các câu cần dịch. Nút Chia nhỏ và nút Chưa biết làm gì ở Tìm ngách cũng dùng key này, chỉ gửi từ khóa, những gì bạn chọn trong hộp, các ngách đang mở và tên nước. Key miễn phí cho tối đa 8 giờ video YouTube mỗi ngày, và Google có thể dùng nội dung gửi lên để cải thiện sản phẩm của họ. Tính năng này Google còn đang thử nghiệm nên mức miễn phí có thể đổi; dự án của key có bật thanh toán thì Google tính tiền.</p><KeyBox kind="gemini" has={b.hasGemini} />
      {!b.hasGemini && <details open><summary>Cách lấy key</summary><ol>
        <li>Mở <Link href="https://aistudio.google.com/api-keys">Google AI Studio</Link>, đăng nhập bằng tài khoản Google và đồng ý điều khoản.</li>
        <li>Bấm Create API key. Nếu được hỏi dự án, chọn tạo dự án mới.</li>
        <li>Sao chép key rồi dán vào ô trên. Key này khác key YouTube.</li></ol></details>}</section>
    <section><h2>Claude: góp ý và dịch</h2><p>Không bắt buộc. Khi bạn xin góp ý, app chỉ gửi ghi chú, ý tưởng, nhãn và điểm bạn tự nhập, sau khi cho bạn xem trước. Khi bạn bấm dịch, app chỉ gửi từ khóa hoặc tên thể loại và tên ngôn ngữ, nước cần dịch. Chưa có key Gemini mà bạn bấm dịch một kịch bản thì app gửi các câu trong kịch bản đó. Anthropic tính phí theo lượt dùng; model {b.aiModel} giá $4 mỗi triệu token gửi đi và $20 mỗi triệu token trả về (giá tháng 12/2026), và cần lưu dữ liệu 30 ngày phía Anthropic.</p><KeyBox kind="claude" has={b.hasClaude} />{!b.hasClaude && <p><Link href="https://platform.claude.com/settings/keys">Tạo key trong Claude Console</Link></p>}</section>
    </> : <><Backup />
    <section><h2>Dữ liệu và quyền riêng tư</h2><p>App dùng YouTube API Services. Khi dùng app, bạn đồng ý với <Link href="https://www.youtube.com/t/terms">Điều khoản dịch vụ của YouTube</Link>; Google xử lý dữ liệu theo <Link href="https://policies.google.com/privacy">Chính sách quyền riêng tư của Google</Link>.</p><p>Key, ghi chú, kịch bản và kết quả nằm trên máy này. Từ khóa được gửi tới YouTube khi bạn quét. Trang Dành cho bạn tự tìm trên YouTube theo thể loại bạn chọn, và gửi tên nước tới Google Trends để lấy từ khóa đang lên. App đọc video mới của các kênh bạn theo dõi. Trang Độ bền chủ đề gửi chủ đề bạn gõ tới Wikipedia. Ảnh trong Thử ảnh bìa không rời khỏi máy. Danh sách chờ tự quét khi app đang mở. Bình luận chỉ được đọc khi bạn mở và không lưu lại. Khi bạn xem video trong app, trình phát của YouTube được tải về và YouTube biết bạn xem video đó như khi xem trên web. Nếu bạn thêm key Gemini, app gửi link video tới Google để lấy kịch bản khi bạn mở ô Kịch bản. App hỏi GitHub xem có bản mới không và tải bản đó về; bạn tắt được ở phần Chung. App không thu thập thông tin nào khác. Số liệu YouTube tự xóa sau 30 ngày nếu không được cập nhật.</p><p className="muted">Phiên bản {b.version}. App không thuộc YouTube hay Google.</p></section>
    </>}</div></>
}

/** Lưu ngay khi đổi. Màn hình đổi trước rồi mới lưu, để bấm nhanh hai chỗ liền nhau không mất lần bấm trước. */
function usePrefs() {
  const app = useApp(), turn = useRef(0)
  return { p: app.boot.prefs, save: (x: Partial<Prefs>) => {
    const t = ++turn.current; app.setBoot({ ...app.boot, prefs: { ...app.boot.prefs, ...x } })
    void app.run(() => call<Boot>('setPrefs', x)).then(b => { if (!b) app.reload(); else if (t === turn.current) app.setBoot(b) })
  } }
}
const Reset = ({ show, onClick }: { show: boolean; onClick(): void }) => show ? <div className="acts"><button className="soft" onClick={onClick}><Icon n="back" />Về mặc định ban đầu</button></div> : null
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const Check = ({ on, set, disabled, children }: { on: boolean; set(v: boolean): void; disabled?: boolean; children: ReactNode }) => <label className="inline"><input type="checkbox" checked={on} disabled={disabled} onChange={e => set(e.target.checked)} />{children}</label>

function General() {
  const app = useApp(), b = app.boot, { p, save } = usePrefs(), pages = NAV.flatMap(g => g.items), menu = pages.filter(([k]) => k !== 'caidat')
  return <>
    <section><h2>Khi mở app</h2>
      <label className="inline">Trang hiện ra đầu tiên<select value={p.start} onChange={e => save({ start: e.target.value as Page })}>{menu.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
      <p className="muted">App tự nhớ kích thước và vị trí cửa sổ của lần dùng trước.</p></section>
    <section><h2>Mục hiện trong menu</h2><p className="muted">Bỏ chọn những mục bạn không dùng. Ẩn một mục không làm mất dữ liệu của mục đó.</p>
      <div className="picker">{menu.map(([k, t]) => <Check key={k} on={!p.hidden.includes(k)} disabled={k === p.start} set={v => save({ hidden: v ? p.hidden.filter(x => x !== k) : [...p.hidden, k] })}><Icon n={k} />{t}</Check>)}</div>
      <p className="muted">Trang hiện ra đầu tiên và Cài đặt luôn có trong menu.</p><Reset show={p.hidden.length > 0} onClick={() => save({ hidden: [] })} /></section>
    <section><h2>Chạy nền</h2><Background /><p className="muted">Khi bật, đóng cửa sổ thì app thu về khay hệ thống. Khi tắt, app vẫn cập nhật mỗi ngày một lần lúc bạn mở app.</p></section>
    <section><h2>Giao diện</h2><div className="tabs" role="group" aria-label="Giao diện">{[['auto', 'Theo Windows'], ['light', 'Sáng'], ['dark', 'Tối']].map(([k, t]) => <button key={k} aria-pressed={b.theme === k} onClick={() => app.run(async () => app.setBoot(await call('setTheme', k)))}>{t}</button>)}</div></section>
    <Version auto={p.update} setAuto={update => save({ update })} /></>
}
function Background() {
  const app = useApp(); return <Switch on={app.boot.background} set={on => void app.run(async () => app.setBoot(await call('setBackground', on)))}>Khởi động cùng Windows và chạy nền</Switch>
}

function Finding() {
  const app = useApp(), { p, save } = usePrefs(), [f, setF] = useState<NewChannel>(p.fresh)
  const set = (x: Partial<NewChannel>) => { const n = { ...f, ...x }; setF(n); save({ fresh: n }) }
  return <>
    <section><h2>Mặc định khi quét</h2><p className="muted">Tìm ngách và Danh sách chờ mở ra với các lựa chọn này. Mỗi lần quét bạn vẫn đổi được.</p>
      <Options v={p.scan} set={x => x.durations && !x.durations.length ? app.toast('Cần giữ ít nhất một độ dài.', true) : save({ scan: { ...p.scan, ...x } })} />
      <Reset show={!same(p.scan, DEFAULTS.scan)} onClick={() => save({ scan: DEFAULTS.scan })} /></section>
    <section><h2>Thế nào là kênh mới, nhỏ</h2><p className="muted">Dùng cho nút "Kênh mới, nhỏ, view cao", nút "Kênh mới, ít sub" và phần Kênh mới nhiều view ở trang Dành cho bạn.</p>
      <div className="filters"><label>Sub đến<Num value={f.subs} onChange={subs => set({ subs })} placeholder="Không giới hạn" /></label><label>View của video từ<Num value={f.views} onChange={views => set({ views })} placeholder="Không giới hạn" /></label>
        <label>Kênh tạo trong<select value={f.months} onChange={e => set({ months: +e.target.value })}>{MONTHS.map(m => <option key={m} value={m}>{m} tháng qua</option>)}</select></label></div>
      <p>{freshText(f, true)}.</p><Reset show={!same(f, DEFAULTS.fresh)} onClick={() => set(DEFAULTS.fresh)} /></section></>
}

const hour = (h: number) => `${h}:00`
function Telling() {
  const app = useApp(), { p, save } = usePrefs(), t = p.tell, set = (x: Partial<Tell>) => save({ tell: { ...t, ...x } })
  return <>
    <section><h2>Báo trên Windows khi</h2>
      <Switch on={t.goal} set={goal => set({ goal })}>Video hoặc kênh chạm mốc bạn đặt</Switch>
      <Switch on={t.follow} set={follow => set({ follow })}>Kênh theo dõi có video mới</Switch>
      <Switch on={t.niche} set={niche => set({ niche })}>Ngách tự quét có video mới xuất hiện</Switch>
      <p className="muted">App kiểm tra mỗi ngày một lần, khi đang mở hoặc chạy nền. Lúc bạn đang dùng app thì tin có video mới hiện ngay trong app. Tắt báo thì nhãn Mới và con số trong menu vẫn còn.</p>
      {!app.boot.background && <Background />}
      <div className="acts"><button className="soft" onClick={() => app.run(async () => { await call('tryNotice'); app.toast('Đã gửi một thông báo thử. Nếu không thấy, mở Cài đặt của Windows, vào Hệ thống, Thông báo và bật cho Tìm Ngách.') })}><Icon n="theodoi" />Gửi thử một thông báo</button></div></section>
    <section><h2>Giờ yên tĩnh</h2><Switch on={t.quiet} set={quiet => set({ quiet })}>Không hiện thông báo trong khung giờ này</Switch>
      <div className="acts"><label className="inline">Từ<select aria-label="Yên tĩnh từ" value={t.from} disabled={!t.quiet} onChange={e => set({ from: +e.target.value })}>{HOURS.filter(h => h !== t.to).map(h => <option key={h} value={h}>{hour(h)}</option>)}</select></label>
        <label className="inline">đến<select aria-label="Yên tĩnh đến" value={t.to} disabled={!t.quiet} onChange={e => set({ to: +e.target.value })}>{HOURS.filter(h => h !== t.from).map(h => <option key={h} value={h}>{hour(h)}{h < t.from ? ' hôm sau' : ''}</option>)}</select></label></div>
      <p className="muted">Thông báo tới trong lúc này được giữ lại và hiện khi hết giờ yên tĩnh.</p></section></>
}

const KEYS = { youtube: 'API key YouTube', claude: 'API key Claude', gemini: 'API key Gemini' }
function KeyBox({ kind, has }: { kind: keyof typeof KEYS; has: boolean }) {
  const app = useApp(), [v, setV] = useState(''), [busy, setBusy] = useState(false)
  const act = async (f: () => Promise<Boot>, msg: string) => { setBusy(true); const b = await app.run(f); setBusy(false); if (b) { setV(''); app.setBoot(b); app.toast(msg) } }
  return has ? <p className="keyed"><span>Đã lưu key, mã hóa trên máy này.</span><button disabled={busy} onClick={() => act(() => call('clearKey', kind), 'Đã xóa key.')}>Xóa key</button></p>
    : <form className="join" onSubmit={e => { e.preventDefault(); if (v.trim()) void act(() => call('setKey', kind, v), 'Đã lưu key.') }}><input type="password" autoComplete="off" aria-label={KEYS[kind]} value={v} onChange={e => setV(e.target.value)} placeholder="Dán API key vào đây" /><button className="primary" disabled={!v.trim() || busy}>{busy ? 'Đang kiểm tra…' : 'Lưu key'}</button></form>
}
type Backups = { dir: string | null; last: number | null; error: string | null; keep: number; found: string[]; undo: boolean }
function Backup() {
  const app = useApp(), [b, setB] = useState<Backups | null>(null), [ask, setAsk] = useState<Summary | null>(null), [busy, setBusy] = useState(false)
  const load = () => app.run(async () => setB(await call('backups')))
  useEffect(() => { void load() }, [app.changed])
  if (!b) return null
  const day = (n: string) => date(n.slice(9, 19)), choose = () => app.run(async () => { const r = await call<Backups | null>('backupDir'); if (r) { setB(r); if (r.last) app.toast('Đã lưu một bản vào thư mục này.') } }).then(load)
  const parts = ask && [[ask.niches, 'ngách'], [ask.keywords, 'từ khóa'], [ask.ideas, 'ý tưởng'], [ask.follows, 'kênh theo dõi'], [ask.scripts, 'kịch bản'], [ask.files, 'file đã nhập']].filter(([n]) => n).map(([n, t]) => `${fmt(n as number)} ${t}`)
  return <section><h2>Sao lưu và khôi phục</h2>
    <p>Ngách, từ khóa, ý tưởng, kịch bản, kênh theo dõi, bộ lọc, lựa chọn trong Cài đặt và file đã nhập chỉ nằm trên máy này. Chọn một thư mục để app tự lưu một bản mỗi tuần; chọn thư mục trong OneDrive thì có luôn bản ở ngoài máy.</p>
    {b.dir && <div className="keyed"><span className="path"><Icon n="folder" />{b.dir}</span><button onClick={choose}>Đổi thư mục</button><button onClick={() => app.run(async () => setB(await call('backupOff')))}>Tắt tự lưu</button></div>}
    {b.error ? <p className="warn flat">{b.error}</p> : b.dir && <p className="muted">{b.last ? `Lần gần nhất: ${dateTime(b.last)}. App giữ ${b.keep} bản mới nhất.` : b.found.length ? `Thư mục này đã có bản sao lưu ngày ${day(b.found[0]!)}. Bấm Khôi phục từ file để lấy lại.` : 'Bạn chưa có gì để lưu. App sẽ tự lưu khi bạn có ngách, từ khóa hoặc ý tưởng.'}</p>}
    <div className="acts">{!b.dir && <button className="primary" onClick={choose}><Icon n="folder" />Chọn thư mục</button>}
      <button className="soft" onClick={() => app.run(async () => { const f = await call<string | null>('backupNow'); if (f) app.toast(`Đã lưu: ${f}`) }).then(load)}><Icon n="save" />Lưu một bản ngay</button>
      <button className="soft" onClick={() => app.run(async () => { const s = await call<Summary | null>('backupPick'); if (s) setAsk(s) })}><Icon n="import" />Khôi phục từ file</button>
      {b.undo && <button className="soft" onClick={() => app.run(async () => setAsk(await call('backupUndo')))}><Icon n="back" />Quay về trước lần khôi phục</button>}</div>
    <p className="muted">File không có API key và số liệu YouTube; số liệu được lấy lại khi app cập nhật. File không đặt mật khẩu, nên ai mở được thư mục thì đọc được ghi chú của bạn.</p>
    {ask && <Dialog title="Khôi phục bản này?" onClose={() => setAsk(null)}><p>Bản lưu lúc {new Date(ask.at).toLocaleString('vi-VN')}: {parts!.length ? parts!.join(', ') : 'không có ngách, từ khóa hay ý tưởng nào'}.</p><p>Nội dung này sẽ thay cho ngách, từ khóa, ý tưởng, kênh theo dõi, danh sách chờ, bộ lọc và lựa chọn trong Cài đặt đang có. App giữ lại một bản của dữ liệu hiện tại để bạn quay về được.</p>
      <div className="acts"><button autoFocus onClick={() => setAsk(null)}>Không khôi phục</button><button className="primary" disabled={busy} onClick={async () => { setBusy(true); const ok = await app.run(async () => { await call('backupRestore'); return true }); if (ok) sessionStorage.told = 'Đã khôi phục dữ liệu.'; else setBusy(false) }}>Khôi phục</button></div></Dialog>}</section>
}
