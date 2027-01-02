import { type ReactNode, useEffect, useRef, useState } from 'react'
import type { Summary } from '../core/backup.ts'
import { BRUSH } from '../core/draw.ts'
import { DEFAULT_MODEL, modelOf, MODELS } from '../core/models.ts'
import { type Ai, AI_NAME, AIS, DEFAULTS, freshText, HOURS, type Me, MONTHS, type NewChannel, NOBODY, type Page, type Prefs, type Tell } from '../core/prefs.ts'
import { speakerName } from '../core/voice.ts'
import { Options } from './Options.tsx'
import { Version } from './Update.tsx'
import { type Boot, call, date, dateTime, Dialog, Flag, fmt, Icon, type KeyKind, type KeyState, Link, NAV, Num, PARTS, type SettingsPart, useAi, useApp, weight } from './lib.tsx'
import { KeySteps } from './KeySteps.tsx'
import { FontRows } from './Fonts.tsx'
import { useSlide } from './motion.ts'
import { Rules, Sent } from './Privacy.tsx'
import { Row, Toggle } from './Row.tsx'
import { LevelPick, ScenePicker } from './Scene.tsx'
import { ZONES } from '../core/zone.ts'
import { type Lang, LANG_NAME, lang, locale, tr, trs } from '../core/lang.ts'
import { trx } from './trx.ts'

/** Danh sách nhóm bên trái, các dòng cài đặt của nhóm bên phải. need: key người dùng vừa bấm để thêm. */
export function Settings({ part, setPart, need }: { part: SettingsPart; setPart(p: SettingsPart): void; need: KeyKind | null }) {
  const side = useRef<HTMLDivElement>(null); useSlide(side, '[aria-pressed=true]', part)
  const pick = (p: SettingsPart) => { setPart(p); document.querySelector('main:not([inert])')?.scrollTo(0, 0) }
  return <div className="config"><div className="config-side"><h1>{tr('Cài đặt')}</h1>
    <div className="side" ref={side} role="group" aria-label={tr('Nhóm cài đặt')}>{PARTS.map(([k, t, n]) => <button key={k} aria-pressed={part === k} onClick={() => pick(k)}><Icon n={n} />{tr(t)}</button>)}</div></div>
    <div className="settings"><h2 className="part">{tr(PARTS.find(([k]) => k === part)![1])}</h2>
      {part === 'chung' ? <General /> : part === 'veban' ? <Self /> : part === 'tim' ? <Finding /> : part === 'bao' ? <Telling /> : part === 'key' ? <Keys need={need} /> : part === 'dulieu' ? <><Downloads /><Backup /></> : part === 'chamdiem' ? <Locked /> : <About />}</div></div>
}

/** Lưu ngay khi đổi. Màn hình đổi trước rồi mới lưu, để bấm nhanh hai chỗ liền nhau không mất lần bấm trước. */
function usePrefs() {
  const app = useApp(), turn = useRef(0)
  return { p: app.boot.prefs, save: (x: Partial<Prefs>) => {
    const t = ++turn.current; app.setBoot({ ...app.boot, prefs: { ...app.boot.prefs, ...x } })
    void app.run(() => call<Boot>('setPrefs', x)).then(b => { if (!b) app.reload(); else if (t === turn.current) app.setBoot(b) })
  } }
}
const Reset = ({ show, onClick }: { show: boolean; onClick(): void }) => show ? <div className="acts"><button onClick={onClick}><Icon n="back" />{tr('Về mặc định ban đầu')}</button></div> : null
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const Check = ({ on, set, disabled, children }: { on: boolean; set(v: boolean): void; disabled?: boolean; children: ReactNode }) => <label className="inline"><input type="checkbox" checked={on} disabled={disabled} onChange={e => set(e.target.checked)} />{children}</label>

const THEMES = [['auto', 'Theo Windows'], ['light', 'Sáng'], ['dark', 'Tối']] as const
function General() {
  const app = useApp(), b = app.boot, { p, save } = usePrefs(), menu = NAV.flatMap(g => g.items).filter(([k]) => k !== 'caidat')
  return <>
    <section><h3>{tr('Khi mở app')}</h3>
      <Row icon="danhcho" title={tr('Trang hiện ra đầu tiên')} note={tr('App tự nhớ kích thước và vị trí cửa sổ của lần dùng trước.')}><select aria-label={tr('Trang hiện ra đầu tiên')} value={p.start} onChange={e => save({ start: e.target.value as Page })}>{menu.map(([k, t]) => <option key={k} value={k}>{trs(t)}</option>)}</select></Row>
      <Background /></section>
    <section><h3>{tr('Giao diện')}</h3>
      <Row icon="mau" title={tr('Màu nền')} note={tr('Theo Windows thì app đổi sáng tối cùng với máy.')}><select aria-label={tr('Màu nền')} value={b.theme} onChange={e => void app.run(async () => app.setBoot(await call('setTheme', e.target.value)))}>{THEMES.map(([k, t]) => <option key={k} value={k}>{tr(t)}</option>)}</select></Row>
      <Row icon="ngonngu" title={tr('Ngôn ngữ (Language)')} note={tr('Cả app đổi ngay. Riêng ô chọn ngày đổi theo ở lần mở app sau.')}><select aria-label={tr('Ngôn ngữ (Language)')} value={p.lang} onChange={e => save({ lang: e.target.value as Lang })}>{Object.entries(LANG_NAME).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Row>
      <FontRows font={p.font} size={p.fontSize} set={save} />
      <Toggle icon="hieuung" title={tr('Hiệu ứng chuyển động')} note={tr('Tắt thì mọi thứ hiện ra ngay. Khi Windows tắt hiệu ứng, app cũng tắt theo.')} on={p.motion} set={motion => save({ motion })} />
      <Toggle icon="cachdung" title={tr('Mèo hỗ trợ ở góc màn hình')} note={tr('Bấm vào mèo để xem hướng dẫn, dán link video, ghi nhanh ý tưởng hoặc báo lỗi.')} on={p.cat} set={cat => save({ cat })} />
      <Toggle icon="vui" title={tr('Mèo lâu lâu nói vui')} note={tr('Mèo nói một câu ngắn theo việc bạn vừa làm, và hỏi thăm khi bạn đi vắng. Cần bật mèo ở dòng trên.')} on={p.banter} set={banter => save({ banter })} />
      <Row icon="list" title={tr('Mục hiện trong menu')} note={tr('Bỏ chọn những mục bạn không dùng, dữ liệu của mục đó vẫn còn. Trang hiện ra đầu tiên và Cài đặt luôn có trong menu.')} below={<div className="picker">{menu.map(([k, t]) => <Check key={k} on={!p.hidden.includes(k)} disabled={k === p.start} set={v => save({ hidden: v ? p.hidden.filter(x => x !== k) : [...p.hidden, k] })}><Icon n={k} />{trs(t)}</Check>)}</div>}><Reset show={p.hidden.length > 0} onClick={() => save({ hidden: [] })} /></Row></section>
    <section><h3>{tr('Đồng hồ')}</h3>
      <Toggle icon="gio" title={tr('Hiện đồng hồ trên thanh tiêu đề')} note={tr('Bấm vào đồng hồ để xem giờ nhiều nơi cùng lúc.')} on={p.clock.on} set={on => save({ clock: { ...p.clock, on } })} />
      <Toggle icon="co" title={tr('Hiện chuỗi ngày làm kênh')} note={tr('Nằm ở trang Dành cho bạn, thẻ Tuần này. Mục tiêu tuần cũng đặt ở đó.')} on={p.aim.chain} set={chain => save({ aim: { ...p.aim, chain } })} />
      <Row icon="nuoc" title={tr('Múi giờ')} note={tr('Chọn nơi người xem của bạn sống để canh giờ đăng video.')}><select aria-label={tr('Múi giờ')} value={p.clock.zone} disabled={!p.clock.on} onChange={e => save({ clock: { ...p.clock, zone: e.target.value } })}><option value="">{tr('Giờ trên máy')}</option>{ZONES.map(z => <option key={z.id} value={z.id}>{z.c && <Flag c={z.c} />}{z.name === 'Hà Nội' ? tr('Hà Nội') : z.name}</option>)}</select></Row>
      <Row icon="lich" title={tr('Kiểu giờ')}><select aria-label={tr('Kiểu giờ')} value={p.clock.h12 ? '12' : '24'} disabled={!p.clock.on} onChange={e => save({ clock: { ...p.clock, h12: e.target.value === '12' } })}><option value="24">{tr('24 giờ, ví dụ 21:30')}</option><option value="12">{tr('12 giờ, ví dụ 9:30 CH')}</option></select></Row></section>
    <section><h3>{tr('Nền động')}</h3>
      <Row icon="canh" title={tr('Cảnh nền')} note={p.motion ? tr('Đưa chuột vào từng ô để xem thử. Theo mùa thì app tự đổi cảnh trong năm.') : tr('Hiệu ứng chuyển động đang tắt nên nền động cũng nghỉ.')} below={<ScenePicker scene={p.scene} set={scene => save({ scene })} />} />
      <Row icon="hieuung" title={tr('Dày hay thưa')} note={tr('Chọn Ít nếu bạn thấy rối mắt. Khi bạn sang app khác, nền động đứng lại cho máy nhẹ.')}><LevelPick scene={p.scene} set={scene => save({ scene })} /></Row></section></>
}
/** Ô chữ tự lưu: đợi người dùng ngừng gõ một chút rồi mới lưu, rời trang thì lưu luôn. */
function useTyped(saved: string, save: (v: string) => void) {
  const [v, setV] = useState(saved), timer = useRef(0), left = useRef<string | null>(null), keep = useRef(save); keep.current = save
  const flush = () => { clearTimeout(timer.current); if (left.current !== null) { const x = left.current; left.current = null; keep.current(x) } }
  useEffect(() => { if (left.current === null) setV(saved) }, [saved]); useEffect(() => flush, [])
  return { value: v, onChange: (e: { target: { value: string } }) => { setV(e.target.value); left.current = e.target.value; clearTimeout(timer.current); timer.current = window.setTimeout(flush, 400) }, onBlur: flush }
}
const WAYS = ['Nói dễ hiểu, tránh từ chuyên môn.', 'Chỉ từng bước một.', 'Luôn có ví dụ cụ thể.', 'Góp ý thẳng, không khen xã giao.']
/** Người dùng tự giới thiệu, để trang Chat với AI trả lời hợp ý. */
function Self() {
  const app = useApp(), { p, save } = usePrefs(), me = useRef(p.me); me.current = p.me
  const set = (x: Partial<Me>) => { me.current = { ...me.current, ...x }; save({ me: me.current }) }, name = useTyped(p.me.name, v => set({ name: v })), about = useTyped(p.me.about, v => set({ about: v })), how = useTyped(p.me.how, v => set({ how: v }))
  return <>
    <section><h3>{tr('Bạn là ai')}</h3>
      <Row icon="toi" title={tr('AI gọi bạn là')} note={tr('Ví dụ: Minh, anh Minh, chị Lan. Để trống cũng được.')}><input className="short" aria-label={tr('AI gọi bạn là')} maxLength={60} {...name} /></Row>
      <Row icon="sua" title={tr('Về bạn và kênh của bạn')} note={tr('Bạn làm kênh gì, cho ai xem, đang ở bước nào. AI dựa vào đây để không phải hỏi lại.')} below={<textarea rows={4} aria-label={tr('Về bạn và kênh của bạn')} maxLength={2000} placeholder={tr('Ví dụ: Tôi mới làm YouTube, kênh kể chuyện lịch sử không lộ mặt, video khoảng 10 phút, người xem ở Mỹ.')} {...about} />} /></section>
    <section><h3>{tr('Cách AI trả lời bạn')}</h3>
      <Row icon="binhluan" title={tr('Dặn thêm')} note={tr('Cách xưng hô, giọng văn, điều nên tránh. Dài hay ngắn thì AI tự chọn, bạn muốn khác thì ghi ở đây hoặc ngay trong câu hỏi.')} below={<div className="told"><textarea rows={3} aria-label={tr('Dặn thêm')} maxLength={1000} placeholder={tr('Ví dụ: Xưng em, gọi tôi là anh. Đi thẳng vào việc.')} {...how} />
        <div className="chips" role="group" aria-label={tr('Câu dặn có sẵn')}>{WAYS.map(w => tr(w)).filter(w => !how.value.includes(w)).map(w => <button key={w} onClick={() => { how.onChange({ target: { value: `${how.value.trim()} ${w}`.trim().slice(0, 1000) } }); how.onBlur() }}><Icon n="add" />{w}</button>)}</div></div>} /></section>
    <section><h3>{tr('AI được đọc gì')}</h3>
      <Toggle icon="mat" title={tr('Đọc ngách, ý tưởng và bài viết của tôi')} note={tr('Để bạn hỏi được kiểu "góp ý bài tôi đang viết". Tắt đi thì AI chỉ đọc mục bạn nhắc bằng @. Chỉ gửi những gì bạn tự ghi trong app, không gửi view, sub, kênh hay video của YouTube.')} on={p.me.read} set={read => set({ read })} />
      <p className="muted">{tr('Những điều trên được gửi cho AI bạn chọn, kèm mỗi câu hỏi ở trang Chat với AI. Các phần khác của app không dùng tới.')}</p>
      <div className="acts"><button onClick={() => app.go('hoi')}><Icon n="hoi" />{tr('Mở Chat với AI')}</button>{!same(p.me, NOBODY) && <button onClick={() => set(NOBODY)}><Icon n="del" />{tr('Xóa phần Về bạn')}</button>}</div></section></>
}
function Background() {
  const app = useApp(); return <Toggle icon="nguon" title={tr('Khởi động cùng Windows và chạy nền')} note={tr('Khi bật, đóng cửa sổ thì app thu về khay hệ thống. Khi tắt, app vẫn cập nhật mỗi ngày một lần lúc bạn mở app.')} on={app.boot.background} set={on => void app.run(async () => app.setBoot(await call('setBackground', on)))} />
}
function Finding() {
  const app = useApp(), { p, save } = usePrefs(), [f, setF] = useState<NewChannel>(p.fresh)
  const set = (x: Partial<NewChannel>) => { const n = { ...f, ...x }; setF(n); save({ fresh: n }) }
  return <>
    <section><h3>{tr('Mặc định khi quét')}</h3>
      <div className="opt-body alone"><p className="muted">{tr('Tìm ngách và Danh sách chờ mở ra với các lựa chọn này. Mỗi lần quét bạn vẫn đổi được.')}</p>
        <Options v={p.scan} set={x => x.durations && !x.durations.length ? app.toast(tr('Cần giữ ít nhất một độ dài.'), true) : save({ scan: { ...p.scan, ...x } })} />
        <Reset show={!same(p.scan, DEFAULTS.scan)} onClick={() => save({ scan: DEFAULTS.scan })} /></div></section>
    <section><h3>{tr('Thế nào là kênh mới, nhỏ')}</h3>
      <Row icon="nguoi" title={tr('Sub đến')} note={tr('Để trống thì không giới hạn.')}><Num aria-label={tr('Sub đến')} value={f.subs} onChange={subs => set({ subs })} placeholder={tr('Không giới hạn')} /></Row>
      <Row icon="mat" title={tr('View của video từ')} note={tr('Để trống thì không giới hạn.')}><Num aria-label={tr('View của video từ')} value={f.views} onChange={views => set({ views })} placeholder={tr('Không giới hạn')} /></Row>
      <Row icon="lich" title={tr('Kênh tạo trong')}><select aria-label={tr('Kênh tạo trong')} value={f.months} onChange={e => set({ months: +e.target.value })}>{MONTHS.map(m => <option key={m} value={m}>{tr`${m} tháng qua`}</option>)}</select></Row>
      <p className="muted">{tr`${freshText(f, true)}. Dùng cho nút "Kênh mới, nhỏ, view cao", nút "Kênh mới, ít sub" và phần Kênh mới nhiều view ở trang Dành cho bạn.`}</p>
      <Reset show={!same(f, DEFAULTS.fresh)} onClick={() => set(DEFAULTS.fresh)} /></section></>
}

const hour = (h: number) => `${h}:00`
function Telling() {
  const app = useApp(), { p, save } = usePrefs(), t = p.tell, set = (x: Partial<Tell>) => save({ tell: { ...t, ...x } })
  return <>
    <section><h3>{tr('Báo trên Windows khi')}</h3>
      <Toggle icon="co" title={tr('Video hoặc kênh chạm mốc bạn đặt')} on={t.goal} set={goal => set({ goal })} />
      <Toggle icon="theodoi" title={tr('Kênh theo dõi có video chạm mốc')} on={t.follow} set={follow => set({ follow })} />
      <Toggle icon="hangcho" title={tr('Danh sách chờ quét xong')} note={tr('Chỉ báo khi bạn đang làm việc ở cửa sổ khác.')} on={t.queue} set={queue => set({ queue })} />
      <Toggle icon="refresh" title={tr('Ngách tự quét có video mới xuất hiện')} on={t.niche} set={niche => set({ niche })} />
      <Toggle icon="doben" title={tr('Chủ đề theo dõi đổi chiều')} note={tr('Ví dụ đang đều thì tăng hẳn, hoặc đang tăng thì giảm. App xem lại khi Wikipedia có số tháng mới.')} on={t.topic} set={topic => set({ topic })} />
      <p className="muted">{tr('App kiểm tra mỗi ngày một lần, khi đang mở hoặc chạy nền. Lúc bạn đang dùng app thì tin có video mới hiện ngay trong app. Tắt báo thì nhãn Mới và con số trong menu vẫn còn.')}</p>
      {!app.boot.background && <Background />}
      <Row icon="info" title={tr('Thử xem thông báo có hiện không')} note={tr('Nếu không thấy, mở Cài đặt của Windows, vào Hệ thống, Thông báo và bật cho Creator Manager.')}><button onClick={() => app.run(async () => { await call('tryNotice'); app.toast(tr('Đã gửi một thông báo thử.')) })}><Icon n="bao" />{tr('Gửi thử một thông báo')}</button></Row></section>
    <section><h3>{tr('Giờ yên tĩnh')}</h3>
      <Toggle icon="yen" title={tr('Không hiện thông báo trong khung giờ này')} note={tr('Thông báo tới trong lúc này được giữ lại và hiện khi hết giờ yên tĩnh.')} on={t.quiet} set={quiet => set({ quiet })} />
      <Row icon="gio" title={tr('Khung giờ')}><div className="hours"><select aria-label={tr('Yên tĩnh từ')} value={t.from} disabled={!t.quiet} onChange={e => set({ from: +e.target.value })}>{HOURS.filter(h => h !== t.to).map(h => <option key={h} value={h}>{hour(h)}</option>)}</select>{tr('đến')}
        <select aria-label={tr('Yên tĩnh đến')} value={t.to} disabled={!t.quiet} onChange={e => set({ to: +e.target.value })}>{HOURS.filter(h => h !== t.from).map(h => <option key={h} value={h}>{hour(h)}{h < t.from ? tr(' hôm sau') : ''}</option>)}</select></div></Row></section></>
}

const NOTES: Record<Ai, string> = { gemini: 'Có mức miễn phí. Lấy được kịch bản từ link YouTube.', chatgpt: 'Trả phí theo lượt dùng, không nằm trong gói ChatGPT Plus.', claude: 'Trả phí theo lượt dùng.' }
/** Model của AI đang chọn: mỗi dòng nói model hợp việc gì và giá bao nhiêu, bấm là đổi. */
function Models({ ai }: { ai: Ai }) {
  const { p, save } = usePrefs(), now = modelOf(ai, p.models[ai]), usd = (n: number) => '$' + n.toLocaleString(locale())
  return <details className="opt-more">
    <summary><Icon n="phantich" /><span className="opt-text"><span>{tr`Model của ${AI_NAME[ai]}`}</span><small>{tr`Đang dùng ${now.name}.`} {tr(now.note)}</small></span><span className="state-key">{tr('Đổi model')}</span><Icon n="down" /></summary>
    <div className="opt-body"><fieldset className="models"><legend className="sr">{tr`Model của ${AI_NAME[ai]}`}</legend>{MODELS[ai].map(m => <label key={m.id}><input type="radio" name="model" checked={m.id === now.id} onChange={() => save({ models: { ...p.models, [ai]: m.id } })} />
      <span className="opt-text"><span>{m.name}{m.id === DEFAULT_MODEL[ai] && <em>{tr('Nên dùng')}</em>}</span><small>{tr(m.note)}{ai === 'gemini' && ' ' + (m.free ? tr('Có mức miễn phí.') : tr('Phải bật thanh toán.'))}</small></span><small className="price">{tr`Gửi đi ${usd(m.sent)}, trả về ${usd(m.back)}`}</small></label>)}</fieldset>
      <p className="muted">{ai === 'gemini' ? tr`Giá cho mỗi triệu token, tháng 12/2026. Đang dùng mức miễn phí thì không mất tiền. Lấy kịch bản từ link YouTube cũng dùng model này. Các ví dụ của Google đều dùng ${modelOf('gemini').name}, nên model khác có thể không đọc được link.` : tr('Giá cho mỗi triệu token, tháng 12/2026. Key của bạn chưa dùng được model nào thì app báo ngay khi hỏi AI.')}</p></div></details>
}
function Keys({ need }: { need: KeyKind | null }) {
  const { boot: b } = useApp(), { p, save } = usePrefs(), { who, name } = useAi(), has = { gemini: b.hasGemini, chatgpt: b.hasChatgpt, claude: b.hasClaude }, want = p.ai, [picked, setPicked] = useState(false)
  const app = useApp(), wake = Math.min(...Object.values(b.keys).flat().map(k => k.rest?.until ?? Infinity))
  useEffect(() => { if (wake === Infinity) return; const t = setTimeout(() => void call<Boot>('boot').then(app.setBoot), Math.max(1000, wake - Date.now() + 500)); return () => clearTimeout(t) }, [wake]) // tới lúc key dùng lại được thì dòng tình trạng tự đổi
  const open = (k: Ai) => need === k || (want === k && !has[k] && (picked || (need !== 'youtube' && (k !== 'gemini' || !b.sample)))) // vừa chọn AI thì mở ô key của nó; mới vào trang mà còn dữ liệu mẫu thì mở key YouTube trước
  return <>
    <section><h3>YouTube</h3>
      <KeyCard kind="youtube" has={!b.sample} open={b.sample && (!need || need === 'youtube')} seek={need === 'youtube'} note={b.sample ? tr('App đang chạy bằng dữ liệu mẫu. Thêm key miễn phí để quét YouTube thật.') : tr('App đang quét YouTube thật.')}
        about={<p>{b.sample ? tr('Ngách và từ khóa lưu trong bản mẫu không chuyển sang bản thật.') : tr('Nếu xóa key, ngách của bạn vẫn còn và hiện lại khi thêm key.')}</p>} /></section>
    <section><h3>AI</h3>
      <Row icon="ai" title={tr('AI dùng trong app')} note={who ? tr`${name} làm các việc: gợi ý chủ đề, chia nhỏ ngách, dịch và góp ý.` : `${tr`Thêm key ${AI_NAME[want]} bên dưới để app gợi ý chủ đề, chia nhỏ ngách, dịch và góp ý.`}${AIS.some(k => has[k]) ? ' ' + tr`Hoặc chọn ${AIS.filter(k => has[k]).map(k => AI_NAME[k]).join(', ')}, AI bạn đã có key.` : ''}`}>
        <select aria-label={tr('AI dùng trong app')} value={want} onChange={e => { setPicked(true); save({ ai: e.target.value as Ai }) }}>{AIS.map(k => <option key={k} value={k}>{AI_NAME[k]}</option>)}</select></Row>
      <Models ai={want} />
      {want !== 'gemini' && <p className="muted">{tr`${AI_NAME[want]} không nhận link YouTube, nên app không tự lấy kịch bản khi bạn chọn ${AI_NAME[want]}. Bạn dán kịch bản vào, hoặc bấm nhờ Gemini ngay trong hộp Kịch bản.`}</p>}
      <KeyCard kind="gemini" page="https://aistudio.google.com/api-keys" more={tr('Google tính giới hạn theo dự án và không cho dùng nhiều key để lách giới hạn. Vì vậy key dự phòng nên thuộc một dự án có bật thanh toán; key cùng dự án thì hết lượt cùng lúc.')} has={has.gemini} open={open('gemini')} seek={need === 'gemini'} note={tr(NOTES.gemini)}
        about={<><p>{tr('Mở ô Kịch bản là app tự lấy lời nói trong video thành bài văn liền mạch. App chỉ gửi cho Google link video và lời dặn lấy kịch bản. Các việc khác chỉ gửi từ khóa, tên nước, những gì bạn chọn trong hộp, câu cần dịch, hoặc ghi chú bạn đã xem trước khi xin góp ý.')}</p>
          <p>{tr('Key miễn phí cho tối đa 8 giờ video YouTube mỗi ngày, và Google có thể dùng nội dung gửi lên để cải thiện sản phẩm của họ. Việc lấy kịch bản Google còn đang thử nghiệm nên mức miễn phí có thể đổi; dự án của key có bật thanh toán thì Google tính tiền.')}</p></>} />
      <KeyCard kind="chatgpt" page="https://platform.openai.com/settings/organization/api-keys" more={tr('Các key cùng một tài khoản thường dùng chung tiền và giới hạn, nên hết tiền thì hết cùng lúc.')} has={has.chatgpt} open={open('chatgpt')} seek={need === 'chatgpt'} note={tr(NOTES.chatgpt)}
        about={<><p>{tr`Key này dùng tiền riêng của phần API, phải nạp trước, ít nhất 5 USD. Có gói ChatGPT Plus rồi vẫn phải nạp. Giá tùy model: ${modelOf('chatgpt', p.models.chatgpt).name} là $${modelOf('chatgpt', p.models.chatgpt).sent} mỗi triệu token gửi đi và $${modelOf('chatgpt', p.models.chatgpt).back} mỗi triệu token trả về (tháng 12/2026).`}</p>
          <p>{tr('App chỉ gửi từ khóa, tên nước, những gì bạn chọn trong hộp, câu cần dịch, hoặc ghi chú bạn đã xem trước khi xin góp ý. Theo OpenAI, nội dung gửi qua API mặc định không dùng để huấn luyện và được giữ tối đa 30 ngày để chống lạm dụng.')}</p></>} />
      <KeyCard kind="claude" page="https://platform.claude.com/settings/keys" more={tr('Các key cùng một tài khoản thường dùng chung tiền và giới hạn, nên hết tiền thì hết cùng lúc.')} has={has.claude} open={open('claude')} seek={need === 'claude'} note={tr(NOTES.claude)}
        about={<p>{tr`Anthropic tính phí theo lượt dùng; ${modelOf('claude', p.models.claude).name} giá $${modelOf('claude', p.models.claude).sent} mỗi triệu token gửi đi và $${modelOf('claude', p.models.claude).back} mỗi triệu token trả về (tháng 12/2026), và cần lưu dữ liệu 30 ngày phía Anthropic. App chỉ gửi từ khóa, tên nước, những gì bạn chọn trong hộp, câu cần dịch, hoặc ghi chú bạn đã xem trước khi xin góp ý.`}</p>} /></section>
    <Spoken open={need === 'cloud'} /></>
}
/** Key Google Cloud cho giọng đọc, và chỗ dọn tiếng đã giữ trên máy. */
function Spoken({ open }: { open: boolean }) {
  const app = useApp(), { hasCloud, cloud, keys } = app.boot, [size, setSize] = useState<number | null>(null), rest = keys.cloud[0]?.rest
  useEffect(() => { void app.run(async () => { setSize(await call<number>('voiceRoom')); app.setBoot(await call<Boot>('boot')) }) }, [])
  return <section><h3>{tr('Giọng đọc')}</h3>
    <KeyCard kind="cloud" has={hasCloud} open={open} seek={open} note={hasCloud ? tr`Tháng này đã đọc ${fmt(cloud.used)} trong ${fmt(cloud.free)} chữ miễn phí.` : tr('Không bắt buộc. Miễn phí 1 triệu chữ mỗi tháng, chừng 80 video dài 12 phút.')}
      about={<>{rest && <p className="wrong">{restText(rest, 'gemini')}</p>}<p>{tr('Quá 1 triệu chữ thì Google tự tính 30 USD cho mỗi triệu chữ tiếp theo. App đếm số chữ đã gửi và dừng ở 950.000, nhưng không biết được phần bạn dùng key này ở nơi khác.')}</p><p>{tr('App chỉ gửi lời cần đọc và tên giọng. Khi bạn lưu key, app đọc thử một chữ để biết key dùng được chưa.')}</p></>} />
    <Row icon="loa" title={tr('Tiếng đã đọc')} note={tr('Giữ trên máy để nghe lại không tốn lượt. Nhiều nhất 1 GB, đầy thì app bỏ phần lâu không nghe.')}>{size !== null && <span className="muted">{weight(size)}</span>}<button disabled={!size} onClick={() => app.run(async () => { setSize(await call<number>('clearVoice')); app.toast(tr('Đã xóa tiếng đã đọc.')) })}><Icon n="del" />{tr('Xóa hết')}</button></Row></section>
}
const KEYS: Record<KeyKind, string> = { youtube: 'API key YouTube', gemini: 'API key Gemini', chatgpt: 'API key ChatGPT', claude: 'API key Claude', cloud: 'API key Google Cloud' }
/** Model đang nghỉ có thể là model giọng đọc hay model vẽ ảnh, không riêng model trả lời bằng chữ. */
const nameOf = (ai: Ai, model: string) => speakerName(model) ?? (BRUSH[ai]?.id === model ? BRUSH[ai] : modelOf(ai, model)).name
const restText = ({ why, until, model }: NonNullable<KeyState['rest']>, ai: Ai) => why === 'ngay' ? tr`Hết lượt hôm nay với ${nameOf(ai, model)}. Dùng lại từ ${dateTime(until)}.` : why === 'phut' ? tr('Hỏi quá nhanh, đang nghỉ khoảng một phút.') : why === 'thang' ? tr`Hết phần miễn phí tháng này. Dùng lại từ ${dateTime(until)}.` : why === 'tien' ? ai === 'gemini' && model === BRUSH.gemini!.id ? tr('Chưa tạo được ảnh vì key chưa bật thanh toán. Các việc khác vẫn dùng được.') : tr('Hết tiền hoặc chưa bật thanh toán.') : why === 'model' ? tr`Chưa dùng được ${nameOf(ai, model)}.` : tr('Bị từ chối. Kiểm tra lại key này trên trang lấy key.')
/** Các key của một AI, theo thứ tự app sẽ dùng, và ô thêm key dự phòng. */
function Ring({ ai, busy, page, more, form, onDrop }: { ai: Ai; busy: boolean; page: string; more: string; form: ReactNode; onDrop(at: number): void }) {
  const keys = useApp().boot.keys[ai], live = keys.findIndex(k => !k.rest), name = (i: number) => i ? tr`Key dự phòng ${i}` : tr('Key chính')
  return <><ul className="ring">{keys.map((k, i) => <li key={k.tail + i}><span className="opt-text"><span>{name(i)} <code>…{k.tail}</code></span><small className={k.rest ? 'wrong' : undefined}>{k.rest ? restText(k.rest, ai) : i === live ? tr('Đang dùng') : tr('Chờ sẵn')}</small></span><button disabled={busy} aria-label={tr`Xóa key: ${name(i)}`} onClick={() => onDrop(i)}><Icon n="del" />{tr('Xóa key')}</button></li>)}</ul>
    <p className="muted">{tr('Đã lưu key, mã hóa trên máy này.')}</p>
    <div className="spare"><h4>{tr('Thêm key dự phòng')}</h4><p>{tr('Key đang dùng hết lượt hoặc bị từ chối thì app tự chuyển sang key kế tiếp. Key chính dùng lại được thì app quay về key chính.')}</p>{form}<p className="muted">{more} <Link href={page}>{tr('Mở trang lấy key')}</Link></p></div></>
}
/** Một key: dòng tóm tắt luôn thấy, bấm vào thì mở ra ô nhập và cách lấy. open đổi thì mở hoặc đóng theo. seek: cuộn tới và đặt con trỏ vào ô nhập. page, more: nơi lấy key và lời dặn khi thêm key dự phòng; key YouTube không có, vì YouTube cấm dùng nhiều dự án để có thêm hạn mức. */
function KeyCard({ kind, has, open, seek, note, about, page, more }: { kind: KeyKind; page?: string; more?: string; has: boolean; open: boolean; seek: boolean; note: string; about: ReactNode }) {
  const app = useApp(), [v, setV] = useState(''), [busy, setBusy] = useState(false), [on, setOn] = useState(open), box = useRef<HTMLDetailsElement>(null)
  useEffect(() => { if (open) setOn(true) }, [open])
  useEffect(() => { if (seek) { box.current?.scrollIntoView({ block: 'center' }); box.current?.querySelector('input')?.focus({ preventScroll: true }) } }, [seek])
  const act = async (f: () => Promise<Boot>, msg: string) => { setBusy(true); const b = await app.run(f); setBusy(false); if (b) { setV(''); app.setBoot(b); app.toast(msg) } }
  const ai = kind === 'youtube' || kind === 'cloud' ? null : kind, keys = kind === 'youtube' ? [] : app.boot.keys[kind], stuck = keys.length > 0 && keys.every(k => k.rest), label = has && ai ? tr`API key ${AI_NAME[ai]} dự phòng` : tr(KEYS[kind])
  const form = <form className="join" onSubmit={e => { e.preventDefault(); if (v.trim()) void act(() => call('setKey', kind, v), has ? tr('Đã thêm key dự phòng.') : tr('Đã lưu key.')) }}><input type="password" autoComplete="off" aria-label={label} value={v} onChange={e => setV(e.target.value)} placeholder={tr('Dán API key vào đây')} /><button className={has ? undefined : 'primary'} disabled={!v.trim() || busy}><Icon n={has ? 'add' : 'save'} />{busy ? tr('Đang kiểm tra…') : has ? tr('Thêm key') : tr('Lưu key')}</button></form>
  return <details className="opt-more" ref={box} open={on} onToggle={e => setOn(e.currentTarget.open)}>
    <summary><Icon n={kind === 'youtube' ? 'phim' : 'chiakhoa'} /><span className="opt-text"><span>{tr(KEYS[kind])}</span><small>{note}</small></span><span className={stuck ? 'state-key bad' : has ? 'state-key on' : 'state-key'}>{has && !stuck && <Icon n="check" />}{stuck ? tr('Tạm chưa dùng được') : keys.length > 1 ? tr`Đã có ${keys.length} key` : has ? tr('Đã có key') : tr('Chưa có key')}</span><Icon n="down" /></summary>
    <div className="opt-body">{has && ai ? <Ring ai={ai} busy={busy} page={page!} more={more!} form={form} onDrop={at => void act(() => call('clearKey', ai, at), tr('Đã xóa key.'))} /> : has ? <p className="keyed"><span>{tr('Đã lưu key, mã hóa trên máy này.')}</span><button disabled={busy} onClick={() => act(() => call('clearKey', kind), tr('Đã xóa key.'))}><Icon n="del" />{tr('Xóa key')}</button></p> : form}
      {!has && <div><h4>{tr('Cách lấy key')}</h4><KeySteps kind={kind} /></div>}{about}</div></details>
}
type Backups = { dir: string | null; last: number | null; error: string | null; keep: number; found: string[]; undo: boolean }
function Downloads() {
  const app = useApp(), dir = app.boot.saveDir, pick = () => app.run(async () => { const b = await call<Boot | null>('pickSaveDir'); if (b) app.setBoot(b) })
  return <section><h3>{tr('File tải về')}</h3>
    <Row icon="folder" title={tr('Nơi lưu file tải về')} note={dir ? <span className="path">{dir}</span> : tr('Ảnh bìa đang vào Ảnh\\Creator Manager, file Excel và PDF mở ở Tài liệu. Bạn có thể chọn ổ đĩa khác.')} below={dir && <p className="muted">{tr('Ảnh bìa lưu thẳng vào đây. File Excel và PDF mở sẵn ở đây để bạn đặt tên. Các file đã tải trước đó vẫn nằm ở chỗ cũ.')}</p>}>
      <button onClick={pick}><Icon n="folder" />{dir ? tr('Đổi thư mục') : tr('Chọn thư mục')}</button>{dir && <button onClick={() => app.run(async () => app.setBoot(await call('clearSaveDir')))}><Icon n="hoantac" />{tr('Về mặc định ban đầu')}</button>}</Row></section>
}
function Backup() {
  const app = useApp(), [b, setB] = useState<Backups | null>(null), [ask, setAsk] = useState<Summary | null>(null), [busy, setBusy] = useState(false)
  const load = () => app.run(async () => setB(await call('backups')))
  useEffect(() => { void load() }, [app.changed])
  if (!b) return null
  const day = (n: string) => date(n.slice(9, 19)), choose = () => app.run(async () => { const r = await call<Backups | null>('backupDir'); if (r) { setB(r); if (r.last) app.toast(tr('Đã lưu một bản vào thư mục này.')) } }).then(load)
  const parts = ask && [ask.niches && tr`${fmt(ask.niches)} ngách`, ask.keywords && tr`${fmt(ask.keywords)} từ khóa`, ask.ideas && tr`${fmt(ask.ideas)} ý tưởng`, ask.follows && tr`${fmt(ask.follows)} kênh theo dõi`, ask.scripts && tr`${fmt(ask.scripts)} kịch bản`, ask.talks && tr`${fmt(ask.talks)} cuộc trò chuyện`, ask.files && tr`${fmt(ask.files)} file đã nhập`].filter(Boolean)
  return <section><h3>{tr('Sao lưu và khôi phục')}</h3>
    <Row icon="folder" title={tr('Thư mục tự lưu')} note={b.dir ? <span className="path">{b.dir}</span> : tr('App lưu một bản mỗi tuần vào thư mục bạn chọn. Chọn thư mục trong OneDrive thì có luôn bản ở ngoài máy.')} below={b.error ? <p className="warn flat">{b.error}</p> : b.dir && <p className="muted">{b.last ? tr`Lần gần nhất: ${dateTime(b.last)}. App giữ ${b.keep} bản mới nhất.` : b.found.length ? tr`Thư mục này đã có bản sao lưu ngày ${day(b.found[0]!)}. Bấm Khôi phục từ file để lấy lại.` : tr('Bạn chưa có gì để lưu. App sẽ tự lưu khi bạn có ngách, từ khóa hoặc ý tưởng.')}</p>}>
      {b.dir ? <><button onClick={choose}><Icon n="folder" />{tr('Đổi thư mục')}</button><button onClick={() => app.run(async () => setB(await call('backupOff')))}><Icon n="clear" />{tr('Tắt tự lưu')}</button></> : <button className="primary" onClick={choose}><Icon n="folder" />{tr('Chọn thư mục')}</button>}</Row>
    <Row icon="save" title={tr('Lưu ra một file')} note={tr('Có ngách, từ khóa, ý tưởng, kịch bản, cuộc trò chuyện với AI, kênh theo dõi, bộ lọc, lựa chọn trong Cài đặt và file đã nhập.')}><button onClick={() => app.run(async () => { const f = await call<string | null>('backupNow'); if (f) app.toast(tr`Đã lưu: ${f}`) }).then(load)}><Icon n="save" />{tr('Lưu một bản ngay')}</button></Row>
    <Row icon="import" title={tr('Lấy lại từ bản đã lưu')} note={tr('App cho bạn xem trong file có gì trước khi thay dữ liệu đang có.')}><button onClick={() => app.run(async () => { const s = await call<Summary | null>('backupPick'); if (s) setAsk(s) })}><Icon n="import" />{tr('Khôi phục từ file')}</button></Row>
    {b.undo && <Row icon="back" title={tr('Lần khôi phục gần nhất')} note={tr('App giữ một bản của dữ liệu trước lần khôi phục đó.')}><button onClick={() => app.run(async () => setAsk(await call('backupUndo')))}><Icon n="hoantac" />{tr('Quay về trước lần khôi phục')}</button></Row>}
    <p className="muted">{tr('Các dữ liệu này chỉ nằm trên máy này. File không có API key và số liệu YouTube; số liệu được lấy lại khi app cập nhật. File không đặt mật khẩu, nên ai mở được thư mục thì đọc được ghi chú của bạn.')}</p>
    {ask && <Dialog title={tr('Khôi phục bản này?')} onClose={() => setAsk(null)}><p>{tr`Bản lưu lúc ${new Date(ask.at).toLocaleString(locale(), lang() === 'en' ? { dateStyle: 'medium', timeStyle: 'short' } : undefined)}: ${parts!.length ? parts!.join(', ') : tr('không có ngách, từ khóa hay ý tưởng nào')}.`}</p><p>{tr('Nội dung này sẽ thay cho ngách, từ khóa, ý tưởng, cuộc trò chuyện với AI, kênh theo dõi, danh sách chờ, bộ lọc và lựa chọn trong Cài đặt đang có. App giữ lại một bản của dữ liệu hiện tại để bạn quay về được.')}</p>
      <div className="acts"><button autoFocus onClick={() => setAsk(null)}><Icon n="clear" />{tr('Không khôi phục')}</button><button className="primary" disabled={busy} onClick={async () => { setBusy(true); const ok = await app.run(async () => { await call('backupRestore'); return true }); if (ok) sessionStorage.told = tr('Đã khôi phục dữ liệu.'); else setBusy(false) }}><Icon n="lichsu" />{tr('Khôi phục')}</button></div></Dialog>}</section>
}
/** Phần chấm điểm từ số của YouTube, khóa tới khi Google cho phép. */
const Locked = () => <section><h3>{tr('Phần này đang khóa')}</h3><div className="opt-body alone prose">
    <p>{tr('Chính sách API của YouTube không cho app tự tạo chỉ số mới từ dữ liệu của họ. Vì vậy app không tính view mỗi ngày, điểm bùng nổ, khả năng bật kiếm tiền hay doanh thu từ số của YouTube.')}</p>
    <p>{tr('Trong lúc chờ, bạn chấm tay bằng checklist trong từng ngách đã lưu.')}</p>
    <h4>{tr('Nếu bạn muốn xin phép')}</h4><p>{tr('Từ ngày 1/6/2026, bên đã qua kiểm duyệt có thể xin phép tạo chỉ số riêng cho mục đích phân tích. Google có thể không duyệt app cá nhân.')}</p>
    <ol><li>{tr('Đọc phần chỉ số tự tạo và lưu dữ liệu trong chính sách.')}</li><li>{tr('Gửi đơn kiểm duyệt và mô tả đúng cách bạn dùng app.')}</li><li>{tr('Khi được duyệt, phần chấm điểm mới được thiết kế theo đúng phạm vi Google cho phép.')}</li></ol>
    <p><Link href="https://developers.google.com/youtube/terms/developer-policies">{tr('Đọc chính sách dành cho nhà phát triển')}</Link></p>
    <p><Link href="https://developers.google.com/youtube/v3/guides/quota_and_compliance_audits">{tr('Xem cách gửi đơn kiểm duyệt')}</Link></p></div></section>
function About() {
  const { p, save } = usePrefs(), { report } = useApp()
  return <><Version auto={p.update} setAuto={update => save({ update })} />
    <section><h3>{tr('Liên hệ')}</h3><Row icon="loi" title={tr('Báo lỗi hoặc góp ý')} note={tr('App soạn sẵn nội dung, bạn đọc lại rồi tự gửi.')}><button onClick={report}><Icon n="loi" />{tr('Báo lỗi')}</button></Row></section>
    <section><h3>{tr('Dữ liệu và quyền riêng tư')}</h3><div className="opt-body alone prose">
      <Rules />
      <p>{tr('Key, ghi chú, kịch bản và kết quả nằm trên máy này. App không thu thập thông tin nào khác. Số liệu YouTube tự xóa sau 30 ngày nếu không được cập nhật.')}</p>
      <h4>{tr('App gửi gì ra ngoài')}</h4><Sent />
      <p>{tr('Ảnh trong Thử ảnh bìa không rời khỏi máy.')}</p></div></section></>
}
