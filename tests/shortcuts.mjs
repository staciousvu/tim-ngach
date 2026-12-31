// Khi app tạo thông báo, Windows sinh một lối tắt trong menu Start. Bản chạy thử mà trùng mã với app thật thì app thật hiện biểu tượng Electron.
import { readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
/** Gọi trước khi đóng app: xóa lối tắt của bản chạy thử và chắc chắn nó không mang mã của app thật. */
export async function cleanShortcuts(app, must = true) {
  const dir = join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs'), files = readdirSync(dir).filter(f => f.endsWith('.lnk')).map(f => join(dir, f))
  const mine = await app.evaluate(({ shell }, files) => files.flatMap(file => { try { const s = shell.readShortcutLink(file); return s.target.toLowerCase() === process.execPath.toLowerCase() ? [{ file, id: s.appUserModelId }] : [] } catch { return [] } }), files)
  for (const x of mine) if (x.id === 'vn.timngach.thu') rmSync(x.file)
  assert.deepEqual(mine.filter(x => x.id !== 'vn.timngach.thu'), [], 'bản chạy thử không được dùng mã của app thật')
  if (must) assert.ok(mine.length, 'có tạo thông báo thì phải thấy lối tắt của bản chạy thử')
}
