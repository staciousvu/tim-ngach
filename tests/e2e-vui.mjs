// Đồng hồ, nền động và câu vui của con mèo. Chạy riêng: node tests/e2e.mjs --vui
import assert from 'node:assert/strict'

const SCENES = ['Tuyết rơi', 'Noel', 'Mưa', 'Tết', 'Hoa anh đào', 'Lá thu', 'Pháo hoa', 'Đêm sao', 'Đom đóm', 'Bong bóng']
export async function fun({ app, p, shot, nav, cfg }) {
  const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [w, h]); await p.waitForTimeout(400) }, theme = v => app.evaluate(({ nativeTheme }, v) => { nativeTheme.themeSource = v }, v)
  const clock = p.locator('.titlebar .clock'), zones = p.getByRole('dialog', { name: 'Giờ thế giới' }), mew = p.locator('.mew'), focus = () => p.evaluate(() => window.dispatchEvent(new Event('focus')))
  await size(1320, 860); await mew.waitFor({ timeout: 6000 }) // lời chào khi mở app
  // Đồng hồ nhảy từng giây, đổi múi giờ thì thanh tiêu đề đổi theo
  const a = await clock.innerText(); await p.waitForTimeout(1300); assert.notEqual(await clock.innerText(), a); await clock.click(); await zones.waitFor(); await p.waitForTimeout(400); await shot('v1-gio')
  await zones.getByRole('button', { name: /New York/ }).click(); await zones.waitFor({ state: 'hidden' }); await p.locator('.titlebar .clock .flag[src*="us"]').waitFor()
  const there = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(); assert.ok((await clock.innerText()).replace(/\s/g, '').startsWith(there), await clock.innerText())
  // Chọn từng cảnh: nền đổi ngay, mèo reo lên
  await cfg('Chung'); const pick = p.getByRole('group', { name: 'Cảnh nền' }), tile = n => pick.getByRole('button', { name: n, exact: true }); await pick.scrollIntoViewIfNeeded(); await shot('v2-chon')
  for (const [i, n] of SCENES.entries()) { await cfg('Chung'); await tile(n).click(); await p.locator('canvas.scene').waitFor(); if (!i) await mew.getByText('Tuyết rơi kìa').waitFor(); await nav(i % 2 ? 'Tìm ngách' : 'Dành cho bạn'); await focus(); await p.waitForTimeout(2200); await p.screenshot({ path: `${process.env.SHOTS}/c-sang-${i}.png` }) }
  await theme('dark'); for (const [i, n] of SCENES.entries()) { if (![0, 1, 2, 6, 7, 8].includes(i)) continue; await cfg('Chung'); await tile(n).click(); await nav('Dành cho bạn'); await focus(); await p.waitForTimeout(2200); await p.screenshot({ path: `${process.env.SHOTS}/c-toi-${i}.png` }) }
  // Đo máy lúc nhiều hạt nhất
  await cfg('Chung'); await tile('Tuyết rơi').click(); await p.getByLabel('Dày hay thưa').selectOption('nhieu'); await nav('Dành cho bạn'); await focus(); const cpu = () => app.evaluate(({ app }) => app.getAppMetrics().reduce((s, m) => s + m.cpu.percentCPUUsage, 0)); await cpu(); await p.waitForTimeout(4000); console.log('CPU khi tuyết rơi dày (% một máy):', (await cpu()).toFixed(1))
  // Đi vắng hơn 5 phút thì mèo hỏi và giữ câu đó, quay lại thì mèo chào
  await p.evaluate(() => { const real = Date.now; Date.now = () => real() + 6 * 60_000 }); await p.waitForFunction(() => /đi đâu|đâu rồi|trông app|Alo|lấy nước|đếm lông|chợp mắt/.test(document.querySelector('.mew')?.textContent ?? ''), null, { timeout: 25_000 }); await p.waitForTimeout(7000); const gone = await mew.innerText(); await shot('v3-vang'); assert.equal(await mew.innerText(), gone, 'chưa ai đụng chuột thì giữ nguyên câu hỏi')
  await p.mouse.move(400, 300); await p.mouse.move(420, 320); await p.waitForFunction(t => { const m = document.querySelector('.mew')?.textContent; return m && m !== t }, gone, { timeout: 4000 }); console.log('Mèo:', gone, '→', await mew.innerText())
  await theme('light'); await size(900, 600); await shot('v4-nho'); await cfg('Chung'); await pick.scrollIntoViewIfNeeded(); await shot('v5-nho-cai-dat')
  // Tắt hết: không còn cảnh, không còn đồng hồ
  await p.getByLabel('Hiệu ứng chuyển động').uncheck(); await p.locator('canvas.scene').waitFor({ state: 'detached' }); await p.getByLabel('Hiệu ứng chuyển động').check(); await tile('Tắt').click(); await p.locator('canvas.scene').waitFor({ state: 'detached' }); await p.getByLabel('Hiện đồng hồ trên thanh tiêu đề').uncheck(); await clock.waitFor({ state: 'detached' })
}
