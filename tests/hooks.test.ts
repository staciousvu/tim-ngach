import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

/** Đọc một file giao diện, tìm chỗ gọi hàm use… sai luật của React: nằm trong nhánh có điều kiện, trong thuộc tính của thẻ, hoặc sau một lệnh return. Sai là cả giao diện sập thành trang trắng. */
function wrong(src: string): string[] {
  const out: string[] = [], heads = [...src.matchAll(/^(?:export )?(?:function ([A-Z]\w*|use[A-Z]\w*)|const ([A-Z]\w*|use[A-Z]\w*) = )/gm)]
  heads.forEach((h, n) => {
    const name = h[1] ?? h[2]!, body = src.slice(h.index, heads[n + 1]?.index).replace(/\/\*[^]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1'), whole = !!h[1], open = whole ? body.search(/\) *(?::[^{=]+)?\{\n/) : 0, text = body.slice(whole ? body.indexOf('{\n', open) + 1 : 0)
    let braces = 0, left = false, quote = ''; const tags: number[] = []
    for (let i = 0; i < text.length; i++) {
      const c = text[i]!; if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue } if ((c === "'" || c === '"') && /[\s(=,[{:?|&!+]/.test(text[i - 1] ?? ' ')) { quote = c; continue }
      if (c === '{') { braces++; if (text[i - 1] === '=') tags.push(braces) } else if (c === '}') { if (tags.at(-1) === braces) tags.pop(); braces-- }
      if (/\w/.test(text[i - 1] ?? ' ')) continue; const rest = text.slice(i, i + 60)
      if (whole && braces === 0 && /^return\b/.test(rest)) { left = true; const end = text.slice(i).search(/\n  \S|\n\}/); if (/[?&|]{1,2} *use[A-Z]\w*\(/.test(text.slice(i, end < 0 ? undefined : i + end))) out.push(`${name}: trong nhánh của return`) }
      const use = /^(use[A-Z]\w*)\(/.exec(rest)?.[1]; if (!use) continue
      if (tags.length) out.push(`${name}: ${use} trong thuộc tính của thẻ`); else if (left && braces === 0 && !/return *$/.test(text.slice(0, i))) out.push(`${name}: ${use} sau return`); else if (/(\?|&&|\|\|) *$/.test(text.slice(0, i))) out.push(`${name}: ${use} trong nhánh`)
    }
  })
  return out
}
test('hàm use… luôn được gọi ở đầu thành phần, không nằm trong nhánh hay sau return', () => {
  assert.deepEqual(wrong("export function A({ x }: { x: number }) {\n  const [on] = useState(1)\n  return on ? <b><C hat={useHat()} /></b> : null\n}\n"), ['A: useHat trong thuộc tính của thẻ'])
  assert.deepEqual(wrong("function B() {\n  if (!x) return null\n  const a = useApp()\n  return a\n}\n"), ['B: useApp sau return']); assert.deepEqual(wrong("function D() {\n  const a = x ? useApp() : null\n  return a\n}\n"), ['D: useApp trong nhánh'])
  assert.deepEqual(wrong("function E() {\n  const a = useApp(), f = () => { if (!a) return; go() }\n  useEffect(() => { if (!a) return; go() }, [])\n  return <b>{a}</b>\n}\n"), [])
  const dir = new URL('../src/ui/', import.meta.url); assert.deepEqual(readdirSync(dir).filter(f => /\.tsx?$/.test(f)).flatMap(f => wrong(readFileSync(new URL(f, dir), 'utf8').replace(/\r\n/g, '\n')).map(x => `${f} ${x}`)), [])
})
