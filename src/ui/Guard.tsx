import { Component, type ReactNode } from 'react'
import { call, Icon } from './lib.tsx'
import { tr } from '../core/lang.ts'

/** Chắn lỗi hiển thị. Không có lớp này thì một trang hỏng làm cả app thành trang trắng. whole: lớp ngoài cùng, chỉ còn cách tải lại app. quiet: phần phụ như mèo, hỏng thì ẩn đi. at: đổi sang trang khác thì thử hiện lại. */
export class Guard extends Component<{ children: ReactNode; whole?: boolean; quiet?: boolean; at?: string; report?(): void }, { bad: boolean }> {
  override state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  override componentDidCatch(e: unknown) { void call('fault', e instanceof Error ? `${e.name}: ${e.message}` : String(e)).catch(() => {}) }
  override componentDidUpdate(was: { at?: string }) { if (this.state.bad && was.at !== this.props.at) this.setState({ bad: false }) }
  override render() {
    const { children, whole, quiet, report } = this.props; if (!this.state.bad) return children; if (quiet) return null
    return <div className={whole ? 'empty broken' : 'empty'} role="alert"><p>{whole ? tr('App vừa gặp lỗi nên không hiện được. Dữ liệu của bạn vẫn còn nguyên.') : tr('Trang này vừa gặp lỗi. Dữ liệu của bạn vẫn còn nguyên, các trang khác vẫn dùng được.')}</p><div className="acts"><button type="button" className="primary" onClick={() => whole ? location.reload() : this.setState({ bad: false })}><Icon n="refresh" />{whole ? tr('Tải lại app') : tr('Mở lại trang')}</button>{report && <button type="button" onClick={report}><Icon n="loi" />{tr('Báo lỗi')}</button>}</div></div>
  }
}
