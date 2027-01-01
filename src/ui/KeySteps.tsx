import { type KeyKind, Link } from './lib.tsx'
import { trx } from './trx.ts'
import { tr } from '../core/lang.ts'

/** Các bước lấy key của từng bên. Dùng ở Cài đặt và ở màn hình chào. */
export function KeySteps({ kind }: { kind: KeyKind }) {
  return <ol>{kind === 'youtube' ? <>
    <li>{trx`Mở ${<Link href="https://console.cloud.google.com/projectcreate">Google Cloud Console</Link>}, đăng nhập và tạo một dự án mới.`}</li>
    <li>{trx`Mở trang ${<Link href="https://console.cloud.google.com/apis/library/youtube.googleapis.com">YouTube Data API v3</Link>}, chọn đúng dự án rồi bấm Enable.`}</li>
    <li>{trx`Mở trang ${<Link href="https://console.cloud.google.com/apis/credentials">Credentials</Link>}, bấm Create credentials, chọn API key.`}</li>
    <li>{tr('Nên giới hạn key chỉ dùng cho YouTube Data API v3. Sao chép key rồi dán vào app.')}</li></> : kind === 'gemini' ? <>
    <li>{trx`Mở ${<Link href="https://aistudio.google.com/api-keys">Google AI Studio</Link>}, đăng nhập bằng tài khoản Google và đồng ý điều khoản.`}</li>
    <li>{tr('Bấm Create API key. Nếu được hỏi dự án, chọn tạo dự án mới.')}</li>
    <li>{tr('Sao chép key rồi dán vào app. Key này khác key YouTube.')}</li></> : kind === 'cloud' ? <>
    <li>{trx`Mở ${<Link href="https://console.cloud.google.com/projectcreate">Google Cloud Console</Link>}, tạo một dự án mới chỉ để đọc. Đừng dùng chung dự án với key Gemini, vì bật thanh toán rồi thì Gemini cũng hết miễn phí.`}</li>
    <li>{trx`Mở trang ${<Link href="https://console.cloud.google.com/billing/linkedaccount">{tr('Thanh toán')}</Link>}, nối dự án đó với một tài khoản thanh toán. Google thường hỏi thẻ.`}</li>
    <li>{trx`Mở trang ${<Link href="https://console.cloud.google.com/apis/library/texttospeech.googleapis.com">Cloud Text-to-Speech API</Link>}, chọn đúng dự án rồi bấm Enable.`}</li>
    <li>{trx`Mở trang ${<Link href="https://console.cloud.google.com/apis/credentials">Credentials</Link>}, bấm Create credentials, chọn API key và giới hạn key cho Cloud Text-to-Speech API. Sao chép key rồi dán vào app.`}</li></> : kind === 'chatgpt' ? <>
    <li>{trx`Mở trang ${<Link href="https://platform.openai.com/settings/organization/billing/overview">{tr('Billing của OpenAI')}</Link>}, đăng nhập và nạp tiền.`}</li>
    <li>{trx`Mở trang ${<Link href="https://platform.openai.com/settings/organization/api-keys">API keys</Link>}, bấm Create new secret key.`}</li>
    <li>{tr('Sao chép key ngay vì trang đó chỉ hiện một lần, rồi dán vào app.')}</li></> : <>
    <li>{trx`Mở ${<Link href="https://platform.claude.com/settings/keys">Claude Console</Link>}, đăng nhập và tạo một key.`}</li>
    <li>{tr('Sao chép key rồi dán vào app.')}</li></>}</ol>
}
