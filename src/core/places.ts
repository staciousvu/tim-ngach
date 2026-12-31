import { lang, tr } from './lang.ts'

export const COUNTRIES: { code: string; name: string; en: string; lang: string }[] = [
  ['US', 'Mỹ', 'United States', 'en'], ['GB', 'Anh', 'United Kingdom', 'en'], ['CA', 'Canada', 'Canada', 'en'], ['AU', 'Úc', 'Australia', 'en'], ['DE', 'Đức', 'Germany', 'de'], ['AT', 'Áo', 'Austria', 'de'], ['CH', 'Thụy Sĩ', 'Switzerland', 'de'],
  ['FR', 'Pháp', 'France', 'fr'], ['ES', 'Tây Ban Nha', 'Spain', 'es'], ['MX', 'Mexico', 'Mexico', 'es'], ['AR', 'Argentina', 'Argentina', 'es'], ['CO', 'Colombia', 'Colombia', 'es'],
  ['BR', 'Brazil', 'Brazil', 'pt'], ['PT', 'Bồ Đào Nha', 'Portugal', 'pt'], ['IT', 'Ý', 'Italy', 'it'], ['NL', 'Hà Lan', 'Netherlands', 'nl'], ['SE', 'Thụy Điển', 'Sweden', 'sv'], ['NO', 'Na Uy', 'Norway', 'no'],
  ['DK', 'Đan Mạch', 'Denmark', 'da'], ['PL', 'Ba Lan', 'Poland', 'pl'], ['JP', 'Nhật Bản', 'Japan', 'ja'], ['KR', 'Hàn Quốc', 'South Korea', 'ko'], ['TW', 'Đài Loan', 'Taiwan', 'zh-Hant'], ['IN', 'Ấn Độ', 'India', 'hi'],
  ['ID', 'Indonesia', 'Indonesia', 'id'], ['TH', 'Thái Lan', 'Thailand', 'th'], ['PH', 'Philippines', 'Philippines', 'en'], ['VN', 'Việt Nam', 'Vietnam', 'vi'], ['TR', 'Thổ Nhĩ Kỳ', 'Turkey', 'tr'], ['SA', 'Ả Rập Xê Út', 'Saudi Arabia', 'ar'],
].map(([code, name, en, lang]) => ({ code: code!, name: name!, en: en!, lang: lang! }))
/** Mã dùng khi người dùng không chọn nước. App không gửi nước hay ngôn ngữ nào cho YouTube. */
export const ANY = 'ALL'
export const countryName = (c: string) => c === ANY ? tr('Mọi nước') : COUNTRIES.find(x => x.code === c)?.[lang() === 'en' ? 'en' : 'name'] ?? c
