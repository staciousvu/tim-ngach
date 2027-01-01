import assert from 'node:assert/strict'
import test from 'node:test'
import { checkCloud, FREE, LOCALES, Meter, speakCloud } from '../src/core/cloud.ts'
import { monthOf, nextMonth } from '../src/core/queue.ts'
import { TONGUES } from '../src/core/tongue.ts'
import { CLOUD, hoarse, VOICE_MODELS, voiceModel } from '../src/core/voice.ts'
import { wavSeconds } from '../src/core/sync.ts'
import { toWav } from '../src/core/wav.ts'

const clip = (sec = 1) => toWav(new Int16Array(24000 * sec), 24000), ok = (b = clip()) => new Response(JSON.stringify({ audioContent: Buffer.from(b).toString('base64') }))
const wrong = (status: number, reason: string, message = 'x khoa-bi-mat') => new Response(JSON.stringify({ error: { code: status, message, status: 'X', details: [{ '@type': 'type.googleapis.com/google.rpc.ErrorInfo', reason }] } }), { status })
const net = (f: (body: any, n: number) => Response) => { const sent: { url: string; body: any; head: any }[] = []; return { sent, http: (async (url: string, o: any) => { const body = JSON.parse(o.body); sent.push({ url, body, head: o.headers }); return f(body, sent.length) }) as unknown as typeof fetch } }

test('giọng Google Cloud: gọi đúng khuôn, cùng tên giọng với Gemini, đủ mọi tiếng của app', async () => {
  const { sent, http } = net(() => ok()); assert.equal(wavSeconds(await speakCloud('khoa', 'Xin chào.', 'Kore', 'vi', http)), 1); const { url, body, head } = sent[0]!
  assert.equal(url, 'https://texttospeech.googleapis.com/v1/text:synthesize'); assert.ok(!url.includes('khoa')); assert.equal(head['x-goog-api-key'], 'khoa'); assert.deepEqual(body, { input: { text: 'Xin chào.' }, voice: { languageCode: 'vi-VN', name: 'vi-VN-Chirp3-HD-Kore' }, audioConfig: { audioEncoding: 'LINEAR16', sampleRateHertz: 24000 } })
  for (const t of TONGUES) assert.match(LOCALES[t], /^[a-z]{2,3}-[A-Z]{2}$/); assert.equal(voiceModel(CLOUD).id, CLOUD); assert.ok(TONGUES.every(t => !hoarse(voiceModel(CLOUD), t))); assert.equal(VOICE_MODELS[0]!.id, 'gemini-3.8-flash-tts')
})
test('giọng Google Cloud: lời dài quá mức một lượt thì chia ở dấu câu rồi nối tiếng lại', async () => {
  const { sent, http } = net(() => ok()), text = 'Câu này khá là dài đấy nhé. '.repeat(260).trim(), got = await speakCloud('khoa', text, 'Kore', 'vi', http); assert.ok(sent.length > 1); for (const s of sent) assert.ok(Buffer.byteLength(s.body.input.text) <= 5000); assert.equal(sent.map(s => s.body.input.text).join(' '), text); assert.equal(wavSeconds(got), sent.length)
})
test('giọng Google Cloud: chê câu dài quá thì app tự chia đôi rồi đọc lại', async () => {
  const text = `${'chữ '.repeat(80)}hết`, { sent, http } = net(b => b.input.text.length > 200 ? wrong(400, 'X', 'This request contains sentences that are too long.') : ok()); await speakCloud('khoa', text, 'Kore', 'vi', http); assert.equal(sent.filter(s => s.body.input.text.length <= 200).map(s => s.body.input.text).join(' '), text)
})
test('giọng Google Cloud: báo đúng lỗi và cách sửa, không lộ key', async () => {
  for (const [status, reason, want, rest] of [[400, 'API_KEY_INVALID', /không nhận key Google Cloud/, 'sai'], [403, 'SERVICE_DISABLED', /chưa bật Cloud Text-to-Speech API/, 'sai'], [403, 'API_KEY_SERVICE_BLOCKED', /giới hạn.*Cloud Text-to-Speech API/, 'sai'], [403, 'BILLING_DISABLED', /chưa bật thanh toán/, 'tien'], [401, 'CREDENTIALS_MISSING', /không nhận key Google Cloud/, 'sai'], [429, 'RATE_LIMIT_EXCEEDED', /đang bận/, 'phut'], [500, 'X', /lỗi 500/, undefined]] as const)
    await assert.rejects(speakCloud('khoa-bi-mat', 'a', 'Kore', 'vi', net(() => wrong(status, reason)).http, async () => {}), (e: any) => { assert.match(e.message, want); assert.equal(e.rest, rest); assert.ok(!e.message.includes('khoa-bi-mat')); return true })
  await assert.rejects(speakCloud('khoa', 'a', 'Kore', 'vi', (async () => { throw new Error('x') }) as unknown as typeof fetch), /Mất kết nối tới Google Cloud/)
  const { sent, http } = net(() => ok()); await checkCloud('khoa', http); assert.equal(sent.length, 1); assert.ok(sent[0]!.body.input.text.length < 5, 'thử key bằng lời thật ngắn')
})
test('đếm chữ Google Cloud: dừng trước khi hết phần miễn phí, sang tháng thì đếm lại từ đầu', () => {
  let kept: string | null = null, now = Date.UTC(2027, 0, 15); const m = () => new Meter({ get: () => kept, set: v => { kept = v } }, () => now); assert.equal(m().used(), 0); m().add('Xin chào\nbạn'); assert.equal(m().used(), 12, 'tính cả dấu cách và xuống dòng'); assert.equal(m().room('a'), true)
  m().add('a'.repeat(FREE - 12)); assert.equal(m().room('a'), false); assert.ok(FREE < 1_000_000, 'chừa một khoảng cho chắc'); now = Date.UTC(2027, 1, 1, 6); assert.equal(m().room('a'), false, 'ở California vẫn là tháng 1'); now = Date.UTC(2027, 1, 1, 9); assert.equal(m().used(), 0); assert.equal(m().room('a'), true); kept = 'hỏng'; assert.equal(m().used(), 0)
})
test('đầu tháng sau theo giờ California', () => { const t = nextMonth(Date.UTC(2026, 11, 20, 3)); assert.equal(monthOf(t), '2027-01'); assert.ok(t - Date.UTC(2027, 0, 1, 8) >= 0 && t - Date.UTC(2027, 0, 1, 8) < 20 * 60_000) })
