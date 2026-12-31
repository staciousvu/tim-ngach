import { createElement, Fragment, type ReactNode } from 'react'
import { fill, found, keyOf } from '../core/lang.ts'

/** Như tr, dùng khi trong câu có phần tử giao diện: trx`Đang xem ${<b>{ten}</b>} ở ${nuoc}`. */
export function trx(s: TemplateStringsArray, ...args: ReactNode[]): ReactNode {
  const en = found(keyOf(s)); return createElement(Fragment, null, ...(en === null ? s.flatMap((x, i) => i ? [args[i - 1], x] : [x]) : fill(en, args)))
}
