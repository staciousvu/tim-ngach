// Nút Online, bảng tình trạng app và dòng bản quyền. Chạy riêng: node tests/e2e.mjs --online
import assert from 'node:assert/strict'

export async function online({ app, p, shot }) {
  const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [w, h]); await p.waitForTimeout(400) }, box = p.getByRole('dialog', { name: 'Tình trạng app' }), pill = p.locator('.live:not(.clock)')
  // Không phần nào của hai thanh được đè lên nhau
  const clear = async w => { const l = await p.evaluate(() => [['.seek', '.live'], ['.status>span', '.rights'], ['.rights', '.status>button']].map(([a, b]) => document.querySelector(b).getBoundingClientRect().left - document.querySelector(a).getBoundingClientRect().right)); assert.ok(l.every(g => g >= 8), `khoảng hở ở ${w}: ${l}`); const r = await p.evaluate(() => { const b = document.querySelector('.live').getBoundingClientRect(), a = navigator.windowControlsOverlay?.getTitlebarAreaRect(); return [b.right, a?.width ? a.right : innerWidth] }); assert.ok(r[0] <= r[1], `nút Online nằm dưới nút của Windows ở ${w}: ${r}`) }
  for (const w of [1440, 1100, 900]) { await size(w, w === 900 ? 600 : 860); await clear(w); await shot(`o1-${w}`) }
  await pill.click(); await box.waitFor(); await p.waitForTimeout(300); assert.equal(await box.locator('li').count(), 5); await shot('o2-bang-nho'); await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(200); await shot('o3-bang-toi'); await p.emulateMedia({ colorScheme: 'light' })
  await box.getByRole('button', { name: /YouTube/ }).click(); await box.waitFor({ state: 'hidden' }); assert.equal(await p.locator('main h2.part').innerText(), 'API key')
  await size(1440, 860); await p.context().setOffline(true); await p.locator('.toast').getByText('Mất mạng').waitFor(); assert.match(await pill.innerText(), /Mất mạng/); await pill.click(); await p.waitForTimeout(300); await shot('o4-mat-mang'); await p.keyboard.press('Escape'); await p.context().setOffline(false); await p.locator('.toast').getByText('Đã có mạng lại').waitFor(); assert.match(await pill.innerText(), /Online/)
}
