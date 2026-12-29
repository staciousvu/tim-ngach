export const COUNTRIES: { code: string; name: string; lang: string }[] = [
  ['US', 'Mỹ', 'en'], ['GB', 'Anh', 'en'], ['CA', 'Canada', 'en'], ['AU', 'Úc', 'en'], ['DE', 'Đức', 'de'], ['AT', 'Áo', 'de'], ['CH', 'Thụy Sĩ', 'de'],
  ['FR', 'Pháp', 'fr'], ['ES', 'Tây Ban Nha', 'es'], ['MX', 'Mexico', 'es'], ['AR', 'Argentina', 'es'], ['CO', 'Colombia', 'es'],
  ['BR', 'Brazil', 'pt'], ['PT', 'Bồ Đào Nha', 'pt'], ['IT', 'Ý', 'it'], ['NL', 'Hà Lan', 'nl'], ['SE', 'Thụy Điển', 'sv'], ['NO', 'Na Uy', 'no'],
  ['DK', 'Đan Mạch', 'da'], ['PL', 'Ba Lan', 'pl'], ['JP', 'Nhật Bản', 'ja'], ['KR', 'Hàn Quốc', 'ko'], ['TW', 'Đài Loan', 'zh-Hant'], ['IN', 'Ấn Độ', 'hi'],
  ['ID', 'Indonesia', 'id'], ['TH', 'Thái Lan', 'th'], ['PH', 'Philippines', 'en'], ['VN', 'Việt Nam', 'vi'], ['TR', 'Thổ Nhĩ Kỳ', 'tr'], ['SA', 'Ả Rập Xê Út', 'ar'],
].map(([code, name, lang]) => ({ code: code!, name: name!, lang: lang! }))
/** Mã dùng khi người dùng không chọn nước. App không gửi nước hay ngôn ngữ nào cho YouTube. */
export const ANY = 'ALL'
export const countryName = (c: string) => c === ANY ? 'Mọi nước' : COUNTRIES.find(x => x.code === c)?.name ?? c
