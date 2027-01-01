/** Đi qua màn hình chào như người mới: đồng ý điều khoản, chưa thêm key nào, không chạy nền. Đã qua từ lần mở trước thì thôi. */
export async function enter(p) {
  await p.locator('.welcome, nav').first().waitFor(); if (!await p.locator('.welcome').count()) return
  await p.getByRole('button', { name: 'Đồng ý và tiếp tục' }).click(); await p.getByRole('button', { name: 'Để sau, xem bằng dữ liệu mẫu' }).click(); await p.getByRole('button', { name: 'Để sau', exact: true }).click()
  await p.getByRole('button', { name: 'Xem đang có gì hot' }).click(); await p.locator('nav').waitFor()
}
