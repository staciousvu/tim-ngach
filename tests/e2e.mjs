// Chạy app thật bằng dữ liệu mẫu trong thư mục tạm. node tests/e2e.mjs [đường dẫn .exe] 
import { _electron } from 'playwright-core'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const exe = process.argv[2], out = process.env.SHOTS || join(tmpdir(), 'timngach-shots'); mkdirSync(out, { recursive: true })
const data = mkdtempSync(join(tmpdir(), 'timngach-'))
const start = () => _electron.launch({ ...(exe ? { executablePath: exe, args: [] } : { args: ['.'] }), env: { ...process.env, TIMNGACH_DATA: data } })
let app = await start(), p = await app.firstWindow(); const errs = []
const watch = () => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())) }
watch(); await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1320, 880))
const shot = n => p.screenshot({ path: join(out, n + '.png') })
await p.getByRole('button', { name: 'Không chạy nền' }).click(); await p.locator('dialog').waitFor({ state: 'detached' })
await p.getByLabel('Từ khóa', { exact: true }).fill('history documentary')
await p.getByRole('button', { name: 'Thêm nước' }).click(); await p.getByLabel('Nhật Bản').check(); await p.getByLabel('Việt Nam').check(); await p.getByRole('button', { name: 'Xong' }).click()
await p.getByText('sẽ tốn 6 lượt tìm').waitFor(); await p.getByRole('button', { name: 'Quét', exact: true }).click()
await p.getByText('Hiện 84 trong 84 video').waitFor(); await shot('1-tim')
await p.getByLabel('Sub đến').fill('10000'); assert.ok(!(await p.locator('tbody').innerText()).includes('Ẩn\t')); await shot('2-loc')
await p.getByRole('button', { name: 'Bỏ lọc' }).click()
await p.locator('tbody tr').first().getByRole('button', { name: 'Lưu' }).click(); await p.getByLabel('Tên ngách mới').fill('Lịch sử kể bằng bản đồ'); await p.locator('dialog').getByRole('button', { name: 'Lưu', exact: true }).click()
await p.getByText('Đã lưu vào').waitFor()
await p.getByRole('button', { name: 'So nước' }).click(); await p.locator('.columns section').nth(2).waitFor(); await shot('3-nuoc')
await p.locator('.columns .chan').first().click(); await p.locator('.profile').waitFor(); await shot('4-kenh')
await p.getByRole('button', { name: 'Lưu kênh' }).click(); await p.locator('dialog').getByRole('button', { name: 'Lưu', exact: true }).click(); await p.getByText('Đã lưu vào').waitFor()
await p.getByRole('button', { name: 'Ngách đã lưu' }).click(); await p.locator('.items li').nth(1).waitFor()
for (const [i, v] of [4, 5, 4, 3, 4, 5].entries()) await p.locator('.stops').nth(i).locator('label').nth(v - 1).click()
await p.getByLabel('View mục tiêu mỗi tháng').fill('500000'); await p.getByLabel('RPM thấp ($)').fill('2,5'); await p.getByLabel('RPM cao ($)').fill('6')
await p.getByText('Khoảng $1.250 đến $3.000').waitFor()
await p.getByLabel('Ghi chú').fill('Kể lịch sử bằng bản đồ động.'); await p.getByPlaceholder('Mốc view').fill('5000000'); await p.getByRole('button', { name: 'Đặt mốc' }).first().click(); await p.getByText('Báo khi đạt 5.000.000 view').waitFor()
await p.getByRole('button', { name: 'Cập nhật số liệu' }).click(); await p.getByText('Đã cập nhật 2 mục').waitFor(); await shot('5-luu')
await p.locator('main').evaluate(e => e.scrollTo(0, 780)); await shot('6-luu-duoi')
for (const [btn, f] of [['Xuất PDF', 'ngach.pdf'], ['Xuất Excel', 'ngach.xlsx']]) {
  await app.evaluate(({ dialog }, filePath) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath }) }, join(out, f))
  await p.getByRole('button', { name: btn }).click(); await p.getByText(`Đã lưu file ${btn.slice(5)}`).waitFor()
}
await p.getByRole('button', { name: 'Chấm điểm tự động' }).click(); await shot('7-khoa')
await p.getByRole('button', { name: 'Cài đặt', exact: true }).click(); await p.getByLabel('API key YouTube').fill('ngan'); await p.getByRole('button', { name: 'Lưu key' }).first().click(); await p.getByText('không đúng dạng').waitFor()
await p.getByLabel('API key YouTube').fill('AIzaSyKeyGiaDeKiemTra0000000000000000000'); await p.getByRole('button', { name: 'Lưu key' }).first().click(); await p.getByText('YouTube không nhận API key này').waitFor(); await p.getByText('Dữ liệu mẫu.', { exact: true }).waitFor(); await p.getByLabel('API key Claude').fill('sk-ant-khoa-gia-de-kiem-tra-000000'); await p.getByRole('button', { name: 'Lưu key' }).nth(1).click(); await p.getByText('Đã lưu key.').waitFor(); await shot('8-caidat')
await p.getByRole('button', { name: 'Tối' }).click(); await p.getByRole('button', { name: 'Ngách đã lưu' }).click(); await p.locator('.items li').nth(1).waitFor(); await shot('9-toi')
await p.getByLabel('Ghi chú').fill('Sửa ngay trước khi đóng.')
await app.close(); app = await start(); p = await app.firstWindow(); watch()
await p.getByRole('button', { name: 'Ngách đã lưu' }).click(); assert.equal(await p.getByLabel('Ghi chú').inputValue(), 'Sửa ngay trước khi đóng.')
await p.getByRole('button', { name: 'Xem trước nội dung gửi' }).click(); assert.ok(!(await p.locator('dialog pre').innerText()).includes('history documentary')); await p.locator('dialog').getByRole('button', { name: 'Gửi', exact: true }).click(); await p.getByText('Claude không nhận API key này').waitFor()
await p.getByRole('button', { name: 'Mở kết quả' }).click(); await p.getByText('Hiện 84 trong 84 video').waitFor()
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(900, 700)); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false); await shot('10-hep')
await app.close(); assert.deepEqual(errs, []); console.log('E2E đạt. Ảnh:', out)
