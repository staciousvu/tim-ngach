import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { type TestContext } from 'node:test'
import { FREE, Meter } from '../src/core/cloud.ts'
import type { Giver } from '../src/core/prefs.ts'
import { recite } from '../src/core/recite.ts'
import { Spares } from '../src/core/spare.ts'
import { wavSeconds } from '../src/core/sync.ts'
import { Tapes } from '../src/core/tapes.ts'
import { CLOUD, VOICE_MODELS } from '../src/core/voice.ts'
import { toWav } from '../src/core/wav.ts'

const [FLASH, LITE] = VOICE_MODELS.map(m => m.id) as [string, string], tone = (secs: number[]) => { const gap = 21600, n = secs.map(s => Math.round(s * 24000)), pcm = new Int16Array(n.reduce((a, x) => a + x + gap, -gap)); let at = 0; for (const x of n) { for (let i = 0; i < x; i++) pcm[at + i] = Math.round(Math.sin(i * 1.7) * 6000); at += x + gap } return Buffer.from(toWav(pcm, 24000)).toString('base64') }
const sec = (t: string) => t.length * .07, parts = ['Ngày xưa có một lâu đài trên đồi.', 'Mẹ ơi nhìn kìa!', 'Con đừng vào đó nhé con.'].map((text, i) => ({ text, voice: i === 1 ? 'Leda' : 'Charon' }))
/** Google giả. out: các nguồn đang hết lượt. */
function booth(t: TestContext, keys: Partial<Record<Giver, string[]>> = { gemini: ['khoa-gemini'] }, turn = true) {
  const dir = mkdtempSync(join(tmpdir(), 'doc-')), asked: string[] = [], out = new Set<string>(); t.after(() => rmSync(dir, { recursive: true, force: true })); let kept: string | null = null
  const http = (async (url: string, o: any) => { const b = JSON.parse(o.body); if (url.includes('texttospeech')) { asked.push(CLOUD); return new Response(JSON.stringify({ audioContent: tone([sec(b.input.text)]) })) }
    asked.push(b.model); if (out.has(b.model)) return new Response(JSON.stringify({ error: { code: 'quota_exceeded', message: 'x' } }), { status: 429 }); const list = b.input[0].content.flatMap((c: any) => c.text.split('<long pause>')).map((s: string) => s.trim()).filter(Boolean); return new Response(JSON.stringify({ status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'audio', data: tone(list.map(sec)) }] }] })) }) as unknown as typeof fetch
  const meter = new Meter({ get: () => kept, set: v => { kept = v } }), b = { tapes: new Tapes(dir, 1e9), meter, spares: new Spares(), http, keys: (a: Giver) => keys[a] ?? [], turn: () => turn }; return { asked, out, meter, b, say: (l = parts, model = FLASH) => recite(b, l, 'vi', model) }
}
const fits = (clips: Uint8Array[], l = parts) => { assert.equal(clips.length, l.length); clips.forEach((c, i) => assert.ok(Math.abs(wavSeconds(c) - sec(l[i]!.text)) < .25, `đoạn ${i} dài ${wavSeconds(c)}, phải chừng ${sec(l[i]!.text)}`)) }

test('đọc nhiều đoạn: một lượt Gemini cho cả nhóm, nghe lại thì lấy trên máy, không tốn lượt', async t => {
  const x = booth(t), r = await x.say(); fits(r.clips); assert.equal(r.by, FLASH); assert.deepEqual(x.asked, [FLASH]); const again = await x.say(); fits(again.clips); assert.equal(again.by, ''); assert.equal(x.asked.length, 1)
  const more = [...parts, { text: 'Thế là hết chuyện rồi nhé các bạn.', voice: 'Charon' }]; fits((await x.say(more)).clips, more); assert.equal(x.asked.length, 2, 'chỉ xin phần còn thiếu')
})
test('đọc: Gemini Flash hết lượt thì sang Flash-Lite, cả hai hết thì sang Google Cloud, lần sau đi thẳng tới đó', async t => {
  const x = booth(t, { gemini: ['khoa-gemini'], cloud: ['khoa-cloud'] }); x.out.add(FLASH); const r = await x.say(); fits(r.clips); assert.equal(r.by, LITE); assert.deepEqual(x.asked, [FLASH, LITE]); assert.equal(x.meter.used(), 0)
  x.out.add(LITE); const other = parts.map(p => ({ ...p, text: `${p.text} Nữa.` })), c = await x.say(other); fits(c.clips, other); assert.equal(c.by, CLOUD); assert.deepEqual(x.asked.slice(2), [LITE, CLOUD, CLOUD, CLOUD]); assert.equal(x.meter.used(), other.reduce((a, p) => a + p.text.length, 0), 'đếm đúng số chữ đã gửi')
})
test('đọc: tắt tự đổi nguồn thì chỉ hỏi đúng nguồn đã chọn rồi báo lỗi của nó', async t => { const x = booth(t, { gemini: ['khoa-gemini'], cloud: ['khoa-cloud'] }, false); x.out.add(FLASH); await assert.rejects(x.say(), (e: any) => e.rest === 'ngay' && /hết lượt của hôm nay/.test(e.message)); assert.deepEqual(x.asked, [FLASH]) })
test('đọc: Google Cloud sắp hết phần miễn phí thì dừng, không gửi thêm chữ nào', async t => {
  const x = booth(t, { cloud: ['khoa-cloud'] }); x.meter.add('a'.repeat(FREE - 5)); await assert.rejects(x.say(parts, CLOUD), (e: any) => e.rest === 'thang' && /miễn phí tháng này/.test(e.message)); assert.deepEqual(x.asked, [])
  const y = booth(t, { gemini: ['khoa-gemini'], cloud: ['khoa-cloud'] }); y.meter.add('a'.repeat(FREE - 5)); assert.equal((await y.say(parts, CLOUD)).by, FLASH, 'còn Gemini thì Gemini đọc thay')
})
test('đọc: chưa có key nào, hoặc chỉ có key của nguồn khác', async t => {
  await assert.rejects(booth(t, {}).say(), /Chưa có API key Gemini/); await assert.rejects(booth(t, {}).say(parts, CLOUD), /Chưa có API key Google Cloud/); assert.equal((await booth(t, { cloud: ['k'] }).say()).by, CLOUD); await assert.rejects(booth(t).say([]), /Không có gì để đọc/); await assert.rejects(booth(t).say([{ text: 'a', voice: '../x' }]), /Không có gì để đọc/)
})
