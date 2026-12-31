// Nơi lưu file tải về: ảnh bìa, Excel, PDF. Chạy riêng: node tests/e2e.mjs --tai-ve
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

export async function saving({ app, p, data, shot, nav, cfg }) {
  const main = p.locator('main:not([inert])'), row = main.locator('.opt', { hasText: 'Nơi lưu file tải về' }), view = p.locator('dialog.viewer'), said = view.locator('.said'), files = d => existsSync(d) ? readdirSync(d) : []
  const usual = join(data, 'Creator Manager'), mine = join(data, 'O dia rieng', 'Tai nguyen'), other = join(data, 'Cho khac'), broken = join(data, 'khong-phai-thu-muc'); mkdirSync(mine, { recursive: true }); mkdirSync(other); writeFileSync(broken, 'x')
  // Hộp chọn của Windows được thay bằng câu trả lời sẵn; không mở File Explorer của người dùng. Hộp lưu trả về đúng chỗ app gợi ý
  await app.evaluate(({ dialog, shell }) => { globalThis.asked = []; globalThis.answer = null; shell.showItemInFolder = f => { globalThis.folder = f }
    dialog.showOpenDialog = async (_w, o) => { globalThis.asked.push(o); return globalThis.answer ? { canceled: false, filePaths: [globalThis.answer] } : { canceled: true, filePaths: [] } }
    dialog.showSaveDialog = async (_w, o) => { globalThis.asked.push(o); return { canceled: !globalThis.write, filePath: o.defaultPath } } })
  const answer = d => app.evaluate((_, d) => { globalThis.answer = d }, d), last = () => app.evaluate(() => globalThis.asked.at(-1))
  const cover = async () => { await nav('Dành cho bạn'); const c = main.locator('.cards:visible li').first(); await c.locator('.shot').hover(); await c.getByRole('button', { name: /^Xem ảnh bìa/ }).click(); await view.getByText('Cỡ ảnh 1280 × 720').waitFor(); await view.getByRole('button', { name: 'Tải ảnh', exact: true }).click(); await said.locator('p').waitFor(); return said.innerText() }
  const shut = async () => { await p.keyboard.press('Escape'); await view.waitFor({ state: 'detached' }) }

  const snap = async n => { await p.waitForTimeout(600); await shot(n) }, gone = [...'QRXYZWVUT'].find(c => !existsSync(c + ':\\')) // chữ cái ổ đĩa không có trên máy

  // Chưa chọn thì vẫn như trước
  await main.locator('.cards:visible li').first().waitFor(); assert.match(await cover(), /Đã tải vào Ảnh\\Creator Manager: /); assert.equal(files(usual).length, 1); await shut()
  await cfg('Dữ liệu'); await row.getByText('Ảnh bìa đang vào').waitFor(); assert.equal(await row.getByRole('button', { name: 'Về mặc định ban đầu' }).count(), 0); await snap('v1-chua-chon')
  // Đóng hộp chọn thì giữ nguyên; chỗ không ghi được thì báo ngay và không đổi
  await row.getByRole('button', { name: 'Chọn thư mục' }).click(); await p.waitForTimeout(200); assert.deepEqual((await last()).properties, ['openDirectory', 'createDirectory']); await row.getByText('Ảnh bìa đang vào').waitFor()
  for (const d of [broken, gone + ':\\']) { await answer(d); await row.getByRole('button', { name: 'Chọn thư mục' }).click(); await p.getByText('App không ghi được vào chỗ này').waitFor(); await row.getByText('Ảnh bìa đang vào').waitFor(); await p.reload(); await cfg('Dữ liệu') }
  // Chọn xong thì hiện đường dẫn, không để lại file thử nào, tải lại trang vẫn còn
  await answer(mine); await row.getByRole('button', { name: 'Chọn thư mục' }).click(); await row.getByText(mine).waitFor(); assert.deepEqual(files(mine), []); await p.reload(); await cfg('Dữ liệu'); await row.getByText(mine).waitFor(); await snap('v2-da-chon')
  // Ảnh bìa vào đúng chỗ, mở thư mục cũng đúng chỗ, tải lại không đẻ thêm file
  assert.ok((await cover()).includes(`Đã tải vào ${mine}: `)); assert.equal(files(mine).length, 1); assert.match(files(mine)[0], /\.png$/); assert.equal(files(usual).length, 1); await snap('v3-tai-anh'); await view.getByRole('button', { name: 'Mở thư mục' }).click(); assert.equal(dirname(await app.evaluate(() => globalThis.folder)), mine)
  await view.getByRole('button', { name: 'Tải ảnh', exact: true }).click(); await p.waitForTimeout(400); assert.equal(files(mine).length, 1); await shut()
  // Excel và PDF: hộp lưu mở sẵn ở chỗ đã chọn, file ghi ra đọc được
  await app.evaluate(() => { globalThis.write = true }); await nav('Ngách đã lưu'); await main.getByLabel('Tên ngách mới').fill('Thử nơi lưu'); await main.getByRole('button', { name: 'Thêm', exact: true }).first().click(); await main.getByRole('button', { name: 'Xuất PDF' }).click(); await p.getByText('Đã lưu file PDF.').waitFor(); assert.equal((await last()).defaultPath, join(mine, 'Thử nơi lưu.pdf')); assert.equal(readFileSync(join(mine, 'Thử nơi lưu.pdf')).subarray(0, 5).toString(), '%PDF-')
  await nav('Ngách đã lưu'); await main.getByRole('button', { name: 'Xuất Excel' }).click(); await p.getByText('Đã lưu file Excel.').waitFor(); assert.equal(dirname((await last()).defaultPath), mine); assert.equal(readFileSync(join(mine, basename((await last()).defaultPath))).subarray(0, 2).toString(), 'PK')
  // Đổi sang chỗ khác: hộp chọn mở ở chỗ đang dùng; ổ đĩa bị rút thì nói rõ, Excel quay về Tài liệu
  await cfg('Dữ liệu'); await answer(other); await row.getByRole('button', { name: 'Đổi thư mục' }).click(); await row.getByText(other).waitFor(); assert.equal((await last()).defaultPath, mine)
  rmSync(other, { recursive: true }); writeFileSync(other, 'x'); assert.match(await cover(), /Không ghi được ảnh vào .*Cho khac\. .*Cài đặt, Dữ liệu/); assert.equal(await view.locator('.said.bad').count(), 1); await snap('v4-khong-ghi-duoc'); await shut()
  await app.evaluate(() => { globalThis.write = false }); await nav('Ngách đã lưu'); await main.getByRole('button', { name: 'Xuất Excel' }).click(); await p.waitForTimeout(300); assert.equal(dirname((await last()).defaultPath), await app.evaluate(({ app }) => app.getPath('documents')))
  // Về mặc định
  await cfg('Dữ liệu'); await row.getByRole('button', { name: 'Về mặc định ban đầu' }).click(); await row.getByText('Ảnh bìa đang vào').waitFor(); assert.match(await cover(), /Đã tải vào Ảnh\\Creator Manager: /); assert.equal(files(usual).length, 1)
}
