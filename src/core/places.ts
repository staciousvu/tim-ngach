export const COUNTRIES: { code: string; name: string; lang: string }[] = [
  ['US', 'Mỹ', 'en'], ['GB', 'Anh', 'en'], ['CA', 'Canada', 'en'], ['AU', 'Úc', 'en'], ['DE', 'Đức', 'de'], ['AT', 'Áo', 'de'], ['CH', 'Thụy Sĩ', 'de'],
  ['FR', 'Pháp', 'fr'], ['ES', 'Tây Ban Nha', 'es'], ['MX', 'Mexico', 'es'], ['AR', 'Argentina', 'es'], ['CO', 'Colombia', 'es'],
  ['BR', 'Brazil', 'pt'], ['PT', 'Bồ Đào Nha', 'pt'], ['IT', 'Ý', 'it'], ['NL', 'Hà Lan', 'nl'], ['SE', 'Thụy Điển', 'sv'], ['NO', 'Na Uy', 'no'],
  ['DK', 'Đan Mạch', 'da'], ['PL', 'Ba Lan', 'pl'], ['JP', 'Nhật Bản', 'ja'], ['KR', 'Hàn Quốc', 'ko'], ['TW', 'Đài Loan', 'zh-Hant'], ['IN', 'Ấn Độ', 'hi'],
  ['ID', 'Indonesia', 'id'], ['TH', 'Thái Lan', 'th'], ['PH', 'Philippines', 'en'], ['VN', 'Việt Nam', 'vi'], ['TR', 'Thổ Nhĩ Kỳ', 'tr'], ['SA', 'Ả Rập Xê Út', 'ar'],
].map(([code, name, lang]) => ({ code: code!, name: name!, lang: lang! }))
export const countryName = (c: string) => COUNTRIES.find(x => x.code === c)?.name ?? c

const L = ['vi', 'en', 'de', 'fr', 'es', 'pt', 'ja', 'ko'] as const
export const TOPICS = [
  ['Lịch sử', 'lịch sử', 'history documentary', 'geschichte doku', 'documentaire histoire', 'documental historia', 'documentário história', '歴史 解説', '역사 다큐'],
  ['Bí ẩn, vụ án', 'vụ án bí ẩn', 'unsolved mysteries', 'ungelöste rätsel', 'mystères non résolus', 'misterios sin resolver', 'mistérios não resolvidos', '未解決事件', '미스터리 사건'],
  ['Khoa học, vũ trụ', 'khám phá vũ trụ', 'space explained', 'weltraum doku', 'espace documentaire', 'universo documental', 'universo documentário', '宇宙 解説', '우주 다큐'],
  ['Tâm lý học', 'tâm lý học', 'psychology explained', 'psychologie erklärt', 'psychologie expliquée', 'psicología explicada', 'psicologia explicada', '心理学 解説', '심리학'],
  ['Kinh doanh', 'câu chuyện kinh doanh', 'business case study', 'wirtschaft doku', 'histoire entreprise', 'historia de empresas', 'história de empresas', '企業 解説', '기업 이야기'],
  ['Tài chính cá nhân', 'tài chính cá nhân', 'personal finance', 'finanzen lernen', 'finances personnelles', 'finanzas personales', 'finanças pessoais', 'お金 勉強', '재테크'],
  ['Công nghệ, AI', 'công cụ AI', 'AI tools tutorial', 'KI tools anleitung', 'outils IA tutoriel', 'herramientas IA tutorial', 'ferramentas IA tutorial', 'AI ツール 使い方', 'AI 도구 사용법'],
  ['Địa lý, đất nước', 'khám phá đất nước', 'geography explained', 'geografie erklärt', 'géographie expliquée', 'geografía explicada', 'geografia explicada', '地理 解説', '지리 이야기'],
  ['Kỹ thuật, công trình', 'siêu công trình', 'engineering documentary', 'technik doku', 'ingénierie documentaire', 'ingeniería documental', 'engenharia documentário', '建築 技術 解説', '건축 공학 다큐'],
  ['Triết học, bài học sống', 'triết học khắc kỷ', 'stoicism philosophy', 'stoizismus philosophie', 'stoïcisme philosophie', 'estoicismo filosofía', 'estoicismo filosofia', '哲学 解説', '철학 이야기'],
  ['Thiên nhiên, động vật', 'thế giới động vật', 'wildlife documentary', 'tierdoku', 'documentaire animalier', 'documental animales', 'documentário animais', '動物 ドキュメンタリー', '동물 다큐'],
  ['Âm thanh thư giãn', 'nhạc thư giãn ngủ', 'relaxing sleep sounds', 'entspannungsmusik schlafen', 'musique relaxante sommeil', 'música relajante dormir', 'música relaxante dormir', '睡眠用 bgm', '수면 음악'],
].map(([name, ...t]) => ({ name: name!, terms: Object.fromEntries(L.map((l, i) => [l, t[i]!])) as Record<string, string> }))
export const topicTerm = (topic: number, country: string) => {
  const t = TOPICS[topic]!.terms; return t[COUNTRIES.find(c => c.code === country)?.lang ?? 'en'] ?? t.en!
}
