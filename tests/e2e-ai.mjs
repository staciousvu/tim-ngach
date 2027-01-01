// Câu trả lời dần giả của Claude, Gemini và ChatGPT, cách thêm key, và phần thử chữ hiện dần ở góp ý, dịch từ khóa. Chạy riêng: node tests/e2e.mjs --chia-nho
import assert from 'node:assert/strict'

/** Cài vào app: globalThis.say(ai, chữ) trả lời từng mẩu đúng kiểu sự kiện thật. globalThis.hold = 0..1 thì dừng ở đoạn đó cho tới khi đặt lại null. */
export const talk = app => app.evaluate(() => {
  const nap = n => new Promise(r => setTimeout(r, n)); globalThis.hold ??= null
  globalThis.say = (ai, text, { gap = 25, bits = 30, usage = { input_tokens: 1, output_tokens: 1 } } = {}) => {
    const claude = ai === 'claude', gpt = ai === 'chatgpt', size = Math.max(1, Math.ceil(text.length / bits)), cuts = Array.from({ length: Math.ceil(text.length / size) }, (_, i) => text.slice(i * size, i * size + size))
    return new Response(new ReadableStream({ async start(c) {
      const send = e => c.enqueue(new TextEncoder().encode(`event: ${e.type ?? e.event_type}\ndata: ${JSON.stringify(e)}\n\n`))
      if (claude) { send({ type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [], stop_reason: null, stop_sequence: null, usage: { ...usage, output_tokens: 0 } } }); send({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }) }
      for (const [i, t] of cuts.entries()) { while (globalThis.hold !== null && i / cuts.length >= globalThis.hold) await nap(20); send(gpt ? { type: 'response.output_text.delta', output_index: 0, content_index: 0, delta: t } : claude ? { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: t } } : { event_type: 'step.delta', index: 0, delta: { type: 'text', text: t } }); await nap(gap) }
      if (claude) { send({ type: 'content_block_stop', index: 0 }); send({ type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: usage.output_tokens } }); send({ type: 'message_stop' }) } else if (gpt) send({ type: 'response.completed', response: { status: 'completed', error: null, incomplete_details: null, usage } }); else send({ event_type: 'interaction.completed', interaction: { id: 'x', status: 'completed' } })
      c.close()
    } }), { headers: { 'content-type': 'text/event-stream' } })
  }
})
/** Ô của một key trong Cài đặt, và cách thêm key vào đó. */
export const keyCard = (p, kind) => p.locator('.opt-more').filter({ has: p.locator('summary', { hasText: new RegExp(`API key ${kind}|${kind} API key`) }) })
export const putKey = async (p, kind, key) => { const c = keyCard(p, kind); if (!await c.evaluate(e => e.open)) await c.locator('summary').click(); await c.getByLabel(`API key ${kind}`).fill(key); await c.getByRole('button', { name: 'Lưu key' }).click(); return c }
export const hold = (app, at) => app.evaluate((_e, at) => { globalThis.hold = at }, at)

/** Góp ý và dịch từ khóa bằng Claude: chữ hiện dần, đang viết dở thì chưa dùng được, hỏng thì trả lại như cũ. */
export async function answering({ app, p, shot, nav, cfg }) {
  await talk(app); const main = p.locator('main:not([inert])'), TIP = 'Câu hỏi nên tự trả lời\n1. Bạn có đủ tư liệu cho 50 video không?\n2. Người xem quay lại vì điều gì?\n\nRủi ro cần kiểm tra\n1. Nội dung làm hàng loạt, video nào cũng giống nhau.\n2. Dùng lại hình của người khác.\n\nÝ tưởng video\nVì sao thành phố này bị bỏ hoang\nKể qua lời một người từng sống ở đó.'
  await cfg('API key'); await putKey(p, 'Claude', 'sk-ant-khoa-gia-de-kiem-tra-000000'); await p.getByLabel('AI dùng trong app').selectOption('claude'); await p.getByText('Đã lưu key.').waitFor()
  await app.evaluate(({ net }, tip) => { const real = net.fetch; globalThis.claudeBad = false; net.fetch = async (u, o) => { if (!String(u?.url ?? u).startsWith('https://api.anthropic.com/')) return real(u, o); const f = JSON.parse(o.body).output_config.format; if (globalThis.claudeBad) return new Response(new ReadableStream({ async start(c) { const ok = globalThis.say('claude', '{"ja":"チェ', { bits: 2 }).body.getReader(); for (let i = 0; i < 4; i++) c.enqueue((await ok.read()).value); await new Promise(r => setTimeout(r, 400)); c.enqueue(new TextEncoder().encode('event: error\ndata: {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}\n\n')); c.close() } }), { headers: { 'content-type': 'text/event-stream' } })
    return globalThis.say('claude', f ? JSON.stringify(Object.fromEntries(f.schema.required.map(l => [l, `từ khóa tiếng ${l}`]))) : tip) } }, TIP)

  // Góp ý: đang viết thì thấy phần đã viết, viết xong thì hết con trỏ
  await nav('Ngách đã lưu'); await main.getByLabel('Tên ngách mới').fill('Thành phố bỏ hoang'); await main.getByRole('button', { name: 'Thêm', exact: true }).first().click(); await main.getByRole('button', { name: 'Xem trước nội dung gửi' }).click(); await hold(app, 0); await p.locator('dialog').getByRole('button', { name: 'Gửi', exact: true }).click()
  const tip = main.locator('.ai'); await tip.getByText('Claude đang đọc ghi chú').waitFor(); await hold(app, .5); await tip.getByText('Câu hỏi nên tự trả lời').waitFor(); await p.waitForTimeout(500); const half = await tip.innerText(); assert.ok(TIP.startsWith(half.trimEnd()) && half.length > 80 && half.length < TIP.length * .7, 'phải hiện phần đã viết: ' + half); assert.equal(await tip.locator('.typing').count(), 1); await shot('g1-gop-y-dang-viet')
  // Trang tự đi theo chữ mới, khung không co giãn theo độ dài câu. Người dùng cuộn lên thì trang ở yên
  const view = () => tip.evaluate(e => { const m = e.closest('main'), b = e.getBoundingClientRect(); return { seen: b.bottom <= m.getBoundingClientRect().bottom, wide: Math.round(b.width), top: Math.round(m.scrollTop) } }), a = await view(); assert.ok(a.seen, 'chữ mới phải nằm trong màn hình'); await hold(app, .7); await p.waitForTimeout(500); const b = await view(); assert.ok(b.seen && b.top > a.top); assert.equal(b.wide, a.wide, 'khung góp ý không được nhảy bề ngang')
  await main.evaluate(m => { m.scrollTop -= 200 }); await p.waitForTimeout(100); const c = await view()
  await hold(app, null); await tip.getByText('Kể qua lời một người từng sống ở đó.').waitFor(); await tip.locator('.typing').waitFor({ state: 'detached' }); assert.equal((await tip.innerText()).trim(), TIP); assert.equal((await view()).top, c.top, 'đang đọc phần trên thì trang không tự cuộn'); assert.equal((await view()).wide, a.wide)

  // Dịch từ khóa: từng nước hiện dần, chưa xong thì chưa cho quét, từ bạn sửa trong lúc chờ được giữ
  await nav('Tìm ngách'); const edit = main.getByRole('button', { name: 'Sửa', exact: true }); if (await edit.count()) await edit.click(); await main.getByRole('button', { name: /^(Thêm|Chọn) nước$/ }).click(); for (const c of ['Mỹ', 'Nhật Bản', 'Đức']) await p.getByRole('checkbox', { name: c, exact: true }).check(); await p.getByRole('button', { name: 'Xong' }).click(); await main.getByRole('combobox', { name: 'Từ khóa', exact: true }).fill('cờ vua')
  const own = c => main.locator('.own-terms label', { hasText: c }).locator('input'), scan = main.getByRole('button', { name: 'Quét', exact: true }), go = main.getByRole('button', { name: 'Dịch sang tiếng của từng nước' })
  await main.getByText('Từ khóa riêng cho từng nước').click(); await own('Mỹ').fill('chess'); await hold(app, .6); await go.click(); await p.waitForFunction(() => [...document.querySelectorAll('.own-terms input')].filter(e => /^từ khóa tiếng/.test(e.value)).length === 1); await p.waitForTimeout(300); assert.ok(await scan.isDisabled(), 'đang dịch dở thì chưa quét được'); await own('Mỹ').fill('chess openings'); await shot('g2-dich-tu-khoa')
  await hold(app, null); await p.getByText('Đã dịch. Xem lại').waitFor(); assert.deepEqual([await own('Mỹ').inputValue(), await own('Nhật Bản').inputValue(), await own('Đức').inputValue()], ['chess openings', 'từ khóa tiếng ja', 'từ khóa tiếng de']); assert.equal(await scan.isDisabled(), false)
  // Đứt giữa chừng: báo lỗi và trả lại từ khóa cũ, không để sót chữ viết dở
  await main.getByRole('combobox', { name: 'Từ khóa', exact: true }).fill('cờ tướng'); await app.evaluate(() => { globalThis.claudeBad = true }); await go.click(); await p.getByText('Claude đang bận hoặc bị ngắt giữa chừng').waitFor(); assert.equal(await own('Nhật Bản').inputValue(), 'cờ tướng'); await app.evaluate(() => { globalThis.claudeBad = false })
  // Dịch thể loại ở Dành cho bạn: thấy từ đang viết cạnh số đã dịch
  await nav('Dành cho bạn'); await p.locator('.locate:visible').click(); await p.locator('#chon-xem select').first().selectOption('TH'); await p.keyboard.press('Escape'); await main.getByText('Chưa có từ khóa bản xứ').waitFor(); await hold(app, .8); await main.getByRole('button', { name: 'Dịch bằng Claude' }).click(); await main.getByRole('button', { name: /^Đang dịch 1\// }).waitFor(); await main.locator('.typing', { hasText: 'Lịch sử: từ khóa' }).waitFor(); await shot('g3-dich-the-loai'); await hold(app, null); await p.getByText(/^Đã dịch \d thể loại/).waitFor(); assert.equal(await main.getByText('Chưa có từ khóa bản xứ').count(), 0); assert.equal(await main.locator('.typing').count(), 0)
}
