import { Icon } from './lib.tsx'
import { tr } from '../core/lang.ts'
import { trx } from './trx.ts'

/** Hai cách nghe video bằng tiếng của mình. Tiếng lồng có sẵn thì chỉ người xem tự chọn được trong trình phát, app không có lệnh nào để chọn thay. */
export function Dub({ ready, onListen, onKey }: { ready: boolean; onListen(): void; onKey(): void }) {
  return <aside className="dub" aria-label={tr('Lồng tiếng')}><h2>{tr('Tiếng lồng có sẵn')}</h2><p>{tr('Nhiều video đã được lồng tiếng sẵn, miễn phí và khớp với hình.')}</p>
    <ol><li>{trx`Phát video, rồi bấm ${<b>{tr('hình bánh răng')}</b>} ở góc dưới bên phải.`}</li><li>{trx`Chọn ${<b>{tr('Bản âm thanh')}</b>} (Audio track).`}</li><li>{tr('Chọn tiếng bạn muốn nghe.')}</li></ol>
    <p className="muted">{tr('Không thấy dòng này là video chưa có tiếng lồng.')}</p><hr />
    <h2>{tr('Giọng AI đọc bản dịch')}</h2><p className="when">{tr('Video vẫn chạy, tiếng gốc tắt, giọng AI đọc bản dịch và tự nhanh chậm cho khớp.')}</p>
    {ready ? <button className="primary" onClick={onListen}><Icon n="loa" />{tr('Nghe bản dịch')}</button> : <><p className="muted">{tr('Giọng đọc dùng key Gemini hoặc Google Cloud, đều có mức miễn phí.')}</p><button className="primary" onClick={onKey}><Icon n="chiakhoa" />{tr('Thêm key Gemini')}</button></>}</aside>
}
