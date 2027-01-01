/** Tô màu khối mã trong câu trả lời của AI. Chỉ nhận vài loại dễ thấy: từ khóa, chuỗi, số, ghi chú. Không cần đúng hết ngữ pháp, chỉ cần không mất chữ nào. */
export type Ink = '' | 'tu' | 'chu' | 'so' | 'ghi'
const NAME: Record<string, string> = { js: 'JavaScript', javascript: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', ts: 'TypeScript', typescript: 'TypeScript', tsx: 'TypeScript', py: 'Python', python: 'Python', python3: 'Python', c: 'C', h: 'C', cpp: 'C++', 'c++': 'C++', cc: 'C++', hpp: 'C++', cs: 'C#', csharp: 'C#', 'c#': 'C#', java: 'Java', kt: 'Kotlin', kotlin: 'Kotlin', go: 'Go', golang: 'Go', rs: 'Rust', rust: 'Rust', php: 'PHP', rb: 'Ruby', ruby: 'Ruby', swift: 'Swift', dart: 'Dart',
  sh: 'Shell', bash: 'Shell', shell: 'Shell', zsh: 'Shell', powershell: 'PowerShell', ps1: 'PowerShell', sql: 'SQL', html: 'HTML', xml: 'XML', svg: 'SVG', vue: 'Vue', css: 'CSS', scss: 'SCSS', json: 'JSON', jsonc: 'JSON', yaml: 'YAML', yml: 'YAML', toml: 'TOML', ini: 'INI', md: 'Markdown', markdown: 'Markdown', excel: 'Excel', vba: 'VBA', regex: 'Regex', latex: 'LaTeX' }
/** Tên ngôn ngữ để hiện trên đầu khối. Rỗng: đây là chữ thường để chép, không phải mã. */
export const codeName = (lang: string): string => { const l = lang.toLowerCase(); return !l || /^(text|txt|plain|plaintext|none)$/.test(l) ? '' : NAME[l] ?? lang[0]!.toUpperCase() + lang.slice(1) }

const words = (s: string) => new Set(s.split(' '))
const C = 'if else for while do switch case default break continue return new try catch finally throw class struct enum interface public private protected static const void int long short char float double bool boolean true false null this super'
const KEYS: Record<string, Set<string>> = {
  JavaScript: words(`${C} let var function async await yield of in typeof instanceof import export from extends delete undefined NaN`), C: words(`${C} auto unsigned signed sizeof typedef union extern goto`),
  Java: words(`${C} package import extends implements final abstract throws instanceof byte var record`), Go: words('package import func return var const type struct interface map chan go defer if else for range switch case default break continue select true false nil string int error bool'),
  Rust: words('fn let mut pub struct enum impl trait use mod match if else for while loop return self Self true false const static async await move ref where as in dyn String Vec Option Result Some None Ok Err'), Python: words('def class return if elif else for while in not and or is import from as with try except finally raise pass break continue lambda yield global nonlocal assert del async await None True False self'),
  PHP: words(`${C} function echo foreach as use namespace require include array`), Ruby: words('def end class module if elsif else unless while do return yield require puts nil true false self begin rescue ensure'),
  Shell: words('if then else elif fi for in do done while case esac function return exit export local echo cd sudo set'), SQL: words('select from where and or not null insert into values update set delete create table drop alter add primary key foreign references join left right inner outer on group by order having limit offset as distinct union all case when then else end count sum avg min max in like between is exists asc desc'), JSON: words('true false null'),
}
KEYS.TypeScript = new Set([...KEYS.JavaScript!, ...words('type readonly declare namespace implements keyof infer never unknown any string number as satisfies')]); KEYS['C++'] = new Set([...KEYS.C!, ...words('namespace using template typename virtual override delete nullptr auto constexpr friend operator')])
KEYS['C#'] = new Set([...KEYS.Java!, ...words('using namespace var string async await override virtual foreach in get set')]); KEYS.Kotlin = KEYS.Swift = KEYS.Dart = new Set([...KEYS.Java!, ...words('fun val var func let guard when object data override init nil self String Int Bool')]); KEYS.PowerShell = new Set([...KEYS.Shell!, ...words('param foreach throw try catch')])

const SLASH = String.raw`\/\/[^\n]*|\/\*[^]*?(?:\*\/|$)`, HASH = String.raw`#[^\n]*`, QUOTE = String.raw`"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?`, TICK = '`(?:\\\\.|[^`\\\\])*`?'
const NUM = String.raw`(?<![\w$])\d[\w.]*`, WORD = String.raw`[\p{L}_$][\p{L}\p{N}_$]*`, TRIPLE = String.raw`"""[^]*?(?:"""|$)|'''[^]*?(?:'''|$)`
const make = (note: string, text: string, key = '(?!)') => new RegExp(`(?<ghi>${note})|(?<chu>${text})|(?<tu>${key})|(?<so>${NUM})|(?<w>${WORD})`, 'gu')
const MARK = /(?<ghi><!--[^]*?(?:-->|$))|(?<tu><\/?[\w:-]+|\/?>)|(?<chu>(?<==)\s*(?:"[^"]*"?|'[^']*'?))/g
const CLIKE = make(SLASH, QUOTE), HASHED = make(HASH, QUOTE), RULE: Record<string, RegExp> = {
  JavaScript: make(SLASH, `${QUOTE}|${TICK}`), TypeScript: make(SLASH, `${QUOTE}|${TICK}`), Go: make(SLASH, `${QUOTE}|${TICK}`), C: make(SLASH, QUOTE, String.raw`(?<=^|\n)[ \t]*#[^\n]*`), 'C++': make(SLASH, QUOTE, String.raw`(?<=^|\n)[ \t]*#[^\n]*`), Java: CLIKE, 'C#': CLIKE, Kotlin: CLIKE, Swift: CLIKE, Dart: CLIKE,
  Rust: make(SLASH, String.raw`"(?:\\.|[^"\\])*"?`), PHP: make(`${SLASH}|${HASH}`, QUOTE), CSS: make(String.raw`\/\*[^]*?(?:\*\/|$)`, QUOTE, '@[\\w-]+'), SCSS: make(SLASH, QUOTE, '@[\\w-]+'), Python: make(HASH, `${TRIPLE}|${QUOTE}`), Ruby: HASHED, Shell: HASHED, PowerShell: HASHED, YAML: HASHED, TOML: HASHED, INI: make('[#;][^\\n]*', QUOTE),
  SQL: make(String.raw`--[^\n]*|\/\*[^]*?(?:\*\/|$)`, QUOTE), JSON: make(SLASH, QUOTE), HTML: MARK, XML: MARK, SVG: MARK, Vue: MARK,
}
/** Chia mã thành các mẩu có màu. Ngôn ngữ lạ thì trả về nguyên một mẩu không màu. */
export function paint(text: string, lang: string): [Ink, string][] {
  const name = codeName(lang), rule = RULE[name], keys = KEYS[name], out: [Ink, string][] = [], put = (k: Ink, t: string) => { const last = out.at(-1); if (!t) return; if (last && !k && !last[0]) last[1] += t; else out.push([k, t]) }
  if (!rule) return text ? [['', text]] : []
  let from = 0
  for (const m of text.matchAll(rule)) { const g = m.groups!, k: Ink = g.ghi ? 'ghi' : g.chu ? 'chu' : g.tu ? 'tu' : g.so ? 'so' : g.w && keys?.has(name === 'SQL' ? g.w.toLowerCase() : g.w) ? 'tu' : ''; put('', text.slice(from, m.index)); put(k, m[0]); from = m.index + m[0].length }
  put('', text.slice(from)); return out
}
const LINE = /[;{}]\s*$|^\s*(#include|import\s|from\s+\S+\s+import|def\s.+:|class\s.+[:{]|function\s|const\s|let\s|var\s|return\b|if\s*\(|for\s*\(|<\/?[a-z][\w-]*[\s>]|SELECT\s|\$\s|npm\s|pip\s)/
/** AI quên ghi tên ngôn ngữ: đoán xem đây là mã hay là chữ thường để chép. */
export const looksCode = (text: string): boolean => { const l = text.split('\n').filter(x => x.trim()); return l.length > 0 && l.filter(x => LINE.test(x)).length * 2 >= l.length }
