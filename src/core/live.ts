/** Đọc JSON đang viết dở: trả về phần đã có, chuỗi cuối có thể còn thiếu chữ. Chưa có gì đọc được thì trả về undefined. */
export function loose(s: string): any {
  let i = 0
  const space = () => { while (i < s.length && s.charCodeAt(i) <= 32) i++ }
  const word = (): string => {
    let j = ++i; while (j < s.length && s[j] !== '"') { const step = s[j] !== '\\' ? 1 : s[j + 1] === 'u' ? 6 : 2; if (j + step > s.length) break; j += step } // ký hiệu viết dở ở cuối thì bỏ
    const body = s.slice(i, j); i = s[j] === '"' ? j + 1 : s.length; try { return JSON.parse(`"${body}"`) } catch { return '' }
  }
  const value = (): any => {
    space(); const c = s[i]
    if (c === '"') return word()
    if (c === '[') { const out: any[] = []; for (i++; ;) { space(); if (s[i] === ',') { i++; continue } if (s[i] === ']') { i++; return out } const v = value(); if (v === undefined) return out; out.push(v) } }
    if (c === '{') { const out: Record<string, any> = {}; for (i++; ;) { space(); if (s[i] === ',') { i++; continue } if (s[i] !== '"') { if (s[i] === '}') i++; return out } const k = word(); space(); if (s[i] !== ':') return out; i++; const v = value(); if (v === undefined) return out; out[k] = v } }
    const m = /[^\s,\]}]*/y; m.lastIndex = i; const t = m.exec(s)![0]; if (i + t.length >= s.length) { i = s.length; return undefined } // số viết dở thì chưa lấy
    try { const v = JSON.parse(t); i += t.length; return v } catch { i = s.length; return undefined }
  }
  return value()
}
/** Báo dần có nhịp: dồn dập thì bỏ bớt lần ở giữa. Không hẹn giờ gửi bù, nên không bao giờ có phần dở tới sau kết quả cuối. */
export function paced<T>(f: (v: T) => void, ms: number, clock = Date.now): (v: T) => void {
  let last = -Infinity; return v => { const now = clock(); if (now - last >= ms) { last = now; f(v) } }
}
