import { createPortal } from 'react-dom'
import { giverOf, hoarse, type Kind, lead, type Reading, shares, SPEEDS, VOICE_MODELS, voiceModel, VOICES } from '../core/voice.ts'
import { tongue } from '../core/tongue.ts'
import { type Listening, speedText } from './Listen.tsx'
import { Dialog, fmt, Icon, useAi, useApp } from './lib.tsx'
import { Row, Toggle } from './Row.tsx'
import { tr } from '../core/lang.ts'

/** Tên giọng kèm lời tả ngắn, nữ và nam để riêng. Giọng hợp với nhân vật thì đứng trước. */
function Pick({ name, value, kind, set }: { name: string; value: string; kind: Kind; set(v: string): void }) {
  const group = (k: 'nu' | 'nam') => <optgroup key={k} label={k === 'nu' ? tr('Giọng nữ') : tr('Giọng nam')}>{VOICES.filter(v => v.kind === k).map(v => <option key={v.id} value={v.id}>{`${v.id}, ${tr(v.note)}`}</option>)}</optgroup>
  return <select aria-label={name} value={value} onChange={e => set(e.target.value)}>{kind === 'nam' ? [group('nam'), group('nu')] : [group('nu'), group('nam')]}</select>
}
/** Hộp chọn giọng: mỗi nhân vật một dòng, nghe thử được ngay. film: có video bên cạnh để đọc theo. Đặt thẳng vào trang để không dính kiểu dáng của khung xem video. */
export function Voices({ l, to, film, onKey, onClose }: { l: Listening; to: string; film: boolean; onKey(): void; onClose(): void }) {
  const { boot } = useApp(), { who, model, payee, fee } = useAi(), split = () => { onClose(); void l.start(l.now?.from ?? 0, true) }, voice: Reading = boot.prefs.voice, c = l.used, first = c ? lead(c) : 0, n = c ? shares(c) : [], kinds: Record<Kind, string> = { nam: tr('Nam'), nu: tr('Nữ'), be: tr('Trẻ em'), '': tr('Chưa rõ nam hay nữ') }
  /** Vì sao chưa chọn được nguồn này. Rỗng là chọn được. */
  const stuck = (m: (typeof VOICE_MODELS)[number]) => hoarse(m, to) ? tr`${m.name}, không đọc được ${tongue(to)}` : !(giverOf(m.id) === 'cloud' ? boot.hasCloud : boot.hasGemini) ? tr`${m.name}, cần thêm key` : boot.down[m.id] ? tr`${m.name}, tạm hết lượt` : ''
  const people = c?.people ?? [{ name: tr('Giọng đọc'), kind: '' as const }], order = people.map((_, i) => i).sort((a, b) => (n[b] ?? 0) - (n[a] ?? 0))
  return createPortal(<div onKeyDown={e => e.stopPropagation()} onMouseDown={e => e.stopPropagation()}><Dialog title={tr('Chọn giọng đọc')} wide onClose={() => { if (l.trial) void l.taste(+l.trial, ''); onClose() }}>
    <p className="muted">{tr('Giọng do AI tạo, không phải người thật. Tiếng đã đọc được giữ trên máy, nghe lại không tốn lượt.')}</p>
    <div className="voices">{order.map(i => { const p = people[i]!, v = l.voices[i]!; return <Row key={i} icon={c ? 'toi' : 'giong'} title={p.name} note={c ? i === first ? tr`${kinds[p.kind]}, ${fmt(n[i]!)} câu. Đổi giọng này thì app nhớ cho các video ${tongue(to)} sau.` : tr`${kinds[p.kind]}, ${fmt(n[i]!)} câu` : tr`App nhớ giọng này cho mọi bản dịch ${tongue(to)}.`}>
      <Pick name={tr`Giọng của ${p.name}`} value={v} kind={p.kind} set={x => l.choose(i, x, i === first)} /><button aria-label={tr`Nghe thử giọng của ${p.name}`} onClick={() => void l.taste(i, v)}><Icon n={l.trial === `${i}` ? 'dung' : 'loa'} />{l.trial === `${i}` ? tr('Dừng') : tr('Nghe thử')}</button></Row> })}</div>
    {l.error && <p className="wrong" role="alert">{l.error.text}</p>}
    <Toggle icon="nguoi" title={tr('Mỗi nhân vật một giọng')} note={tr`${model.name} đọc lời rồi đoán ai đang nói, nên có thể nhầm khi nhiều người nói chen nhau.`} on={voice.many} set={many => { l.save({ many }); if (many && !l.cast && who && !payee) split() }} />
    {film && <Toggle icon="phim" title={tr('Đọc theo video đang chạy')} note={tr('Tiếng gốc tắt, giọng tự nhanh chậm cho khớp. Tắt mục này thì video dừng trong lúc đọc.')} on={voice.along} set={along => l.save({ along })} />}
    {!(film && voice.along) && <Row icon="gio" title={tr('Tốc độ đọc')}><select aria-label={tr('Tốc độ đọc')} value={voice.speed} onChange={e => l.save({ speed: +e.target.value })}>{SPEEDS.map(s => <option key={s} value={s}>{s === 1 ? tr`${speedText(s)}, bình thường` : speedText(s)}</option>)}</select></Row>}
    <Row icon="ai" title={tr('Nguồn giọng')} note={tr(voiceModel(voice.model).note)} below={!boot.hasCloud && <p className="muted inline">{tr('Có thêm key Google Cloud thì nghe được lâu hơn nhiều.')} <button onClick={onKey}><Icon n="chiakhoa" />{tr('Thêm key Google Cloud')}</button></p>}><select aria-label={tr('Nguồn giọng')} value={voice.model} onChange={e => l.save({ model: e.target.value })}>{VOICE_MODELS.map(m => <option key={m.id} value={m.id} disabled={!!stuck(m)}>{stuck(m) || m.name}</option>)}</select></Row>
    <Toggle icon="doi" title={tr('Tự đổi nguồn khi hết lượt')} note={tr('Nguồn đang chọn hết lượt thì app đọc tiếp bằng nguồn khác bạn đã có key. Giọng giữ nguyên tên nên nghe gần giống.')} on={voice.turn} set={turn => l.save({ turn })} />
    <div className="acts">{voice.many && who && <button title={payee ? fee.trim() : undefined} onClick={split}><Icon n="refresh" />{c ? tr('Chia lại nhân vật') : tr('Chia nhân vật')}</button>}<button className="primary" onClick={onClose}><Icon n="check" />{tr('Xong')}</button></div></Dialog></div>, document.body)
}
