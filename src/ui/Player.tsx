import { type RefObject, useEffect, useRef, useState } from 'react'
import { hear, hushedUntil, isVideoId, PLAYER, playerFault, playerUrl, PLAYING } from '../core/player.ts'
import { useVisible } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** go: phát tiếp. mute: tắt tiếng của video, và chỉ bật lại nếu chính app đã tắt. */
export interface Remote { toggle(): void; seek(s: number): void; pause(): void; go(): void; mute(on: boolean): void }
export interface Fault { text: string; retry?: boolean }
/** Khung bị gỡ lúc app đang tắt tiếng. YouTube nhớ việc tắt tiếng cho video sau, nên khung sau phải bật lại. */
let muffled = false
/** Trình phát chính thức của YouTube. onTime: giây đang xem của đúng video này, trạng thái và tốc độ xem. hide: khung đang được giấu đi để đọc kịch bản. onPlay: video vừa bắt đầu phát. Không đặt gì đè lên khung này. */
export function Player({ id, title, from, hide, remote, onTime, onPlay, onFault }: { id: string; title: string; from: number; hide: boolean; remote: RefObject<Remote | null>; onTime(s: number, state: number, rate: number): void; onPlay(): void; onFault(f: Fault | null): void }) {
  const box = useRef<HTMLIFrameElement>(null), state = useRef(-1), other = useRef(false), seen = useVisible(), shown = useRef(seen), hidden = useRef(hide), resume = useRef(false), hushed = useRef(0), play = useRef(onPlay), last = useRef(from), rate = useRef(1), muted = useRef(false), mine = useRef(false), freed = useRef(0), [src] = useState(() => playerUrl(id, from)), real = isVideoId(id)
  const post = (m: object) => box.current?.contentWindow?.postMessage(JSON.stringify({ id: 1, channel: 'widget', ...m }), PLAYER), tell = (func: string, ...args: unknown[]) => post({ event: 'command', func, args })
  play.current = onPlay
  useEffect(() => {
    onFault(null); if (!real) return
    // Trình phát chỉ bắt đầu báo sau khi được chào, nên chào lại đều đặn cho tới khi nó đáp.
    const hello = setInterval(() => post({ event: 'listening' }), 250), late = setTimeout(() => onFault({ text: tr('Chưa tải được trình phát YouTube. Kiểm tra mạng rồi thử lại.'), retry: true }), 15_000); let met = false
    const listen = (e: MessageEvent) => {
      if (e.origin !== PLAYER || e.source !== box.current?.contentWindow) return
      const h = hear(e.data); if (!h) return
      if (!met) { met = true; clearInterval(hello); clearTimeout(late); onFault(null); tell('addEventListener', 'onError'); if (muffled) { muffled = false; if (!mine.current) tell('unMute') } }
      if (h.error !== undefined) onFault({ text: playerFault(h.error) })
      if (h.rate) rate.current = h.rate; if (h.muted !== undefined) muted.current = h.muted
      if (h.state !== undefined) { const began = h.state === PLAYING && state.current !== PLAYING; state.current = h.state; if (h.state === PLAYING && (hidden.current || began && Date.now() < hushed.current)) tell('pauseVideo'); else if (began) play.current() } // vừa bảo dừng mà còn báo phát là trình phát tự chạy, không phải người xem bấm
      if (h.video) other.current = h.video !== id
      if (!other.current && (h.time ?? h.state) !== undefined) { last.current = h.time ?? last.current; onTime(last.current, state.current, rate.current) } // trình phát có thể tự nhảy sang video khác
    }
    window.addEventListener('message', listen)
    const go = () => { hushed.current = 0; if (hidden.current || !shown.current) resume.current = true; else tell('playVideo') }
    remote.current = { go, toggle: () => state.current === PLAYING ? tell('pauseVideo') : go(), seek: s => { tell('seekTo', s, true); go() },
      mute: on => { if (on ? muted.current : !mine.current) return; mine.current = muted.current = on; if (!on) freed.current = Date.now(); tell(on ? 'mute' : 'unMute') }, pause: () => { resume.current = false; hushed.current = Math.max(hushed.current, hushedUntil(state.current, Date.now())); tell('pauseVideo') } }
    return () => { clearInterval(hello); clearTimeout(late); window.removeEventListener('message', listen); remote.current = null; muffled ||= mine.current || Date.now() - freed.current < 1000 }
  }, [])
  // YouTube không cho phát khi người xem không nhìn thấy trình phát, nên thu nhỏ hay che kín app thì dừng lại. Lúc đó app định cho video chạy tiếp thì đợi mở app lên mới chạy.
  useEffect(() => { shown.current = seen; if (!seen) tell('pauseVideo'); else if (resume.current && !hidden.current) { resume.current = false; tell('playVideo') } }, [seen])
  // Giấu khung thì dừng, hiện lại thì phát tiếp nếu lúc giấu đang phát.
  useEffect(() => { hidden.current = hide; if (hide) { resume.current = state.current === PLAYING; tell('pauseVideo') } else if (resume.current) { resume.current = false; tell('playVideo') } }, [hide])
  return real ? <iframe ref={box} src={src} title={tr`Trình phát YouTube: ${title}`} allow="autoplay; fullscreen; encrypted-media; picture-in-picture; clipboard-write" allowFullScreen /> : <p className="nofilm">{tr('Đây là video mẫu nên không có gì để phát.')}</p>
}
