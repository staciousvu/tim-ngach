import { tr } from './lang.ts'
import type { Live } from './scene.ts'

/** Các câu vui của con mèo, chia theo lúc. Câu phải ngắn, không nhắc tới số liệu, không khen chê kênh hay video cụ thể nào. */
export const LINES = {
  sang: ['Chào buổi sáng! Cà phê chưa bạn?', 'Sáng nay mình săn ngách nào đây?', 'Ngày mới, ý tưởng mới nha!', 'Mèo vươn vai xong rồi, làm thôi!'],
  trua: ['Trưa rồi, bạn ăn cơm chưa?', 'Ăn no rồi mình làm tiếp nha.', 'Trưa nắng, mèo nằm đây trông app cho.'],
  chieu: ['Chiều rồi, cố thêm chút nữa nha!', 'Buổi chiều hợp để viết kịch bản đó.', 'Làm ly trà rồi mình tiếp tục nè.'],
  toi: ['Tối nay mình làm gì vui đây?', 'Buổi tối yên tĩnh, dễ ra ý hay ghê.', 'Xong việc nhớ nghỉ ngơi nha bạn.'],
  khuya: ['Khuya rồi, mai mình làm tiếp nha?', 'Mèo còn thức, mà bạn nên ngủ rồi đó.', 'Ngủ đủ mới nghĩ ra ý hay nha!', 'Mắt bạn díp lại rồi kìa, mèo thấy hết.'],
  vang: ['Bạn đi đâu rồi? Mèo buồn ngủ quá…', 'Ủa, bạn đâu rồi ta?', 'Mèo ngồi đây trông app cho bạn nè.', 'Alo alo, có ai ở đó không?', 'Bạn đi lấy nước hả? Lấy mèo miếng với!', 'Vắng bạn, mèo đếm lông cho đỡ chán.', 'Mèo chợp mắt chút, về nhớ gọi nha.'],
  ve: ['A, bạn về rồi! Mèo chờ nãy giờ.', 'Bạn đây rồi! Mình làm tới đâu rồi ta?', 'Mừng quá, có người chơi với mèo rồi!', 'Mèo không ngủ quên đâu nha, thiệt đó.', 'Về rồi hả? Mèo giữ chỗ cho bạn nè.'],
  lau: ['Làm lâu rồi, uống miếng nước nha!', 'Nhìn ra xa 20 giây cho mắt nghỉ nè.', 'Đứng dậy vươn vai như mèo coi nào!', 'Ngồi lâu mỏi lưng, đi vài bước nha.'],
  quet: ['Nhiều video quá, mèo hoa cả mắt!', 'Quét xong! Có con cá to nào không ta?', 'Mèo ngửi thấy mùi ngách ngon đâu đây.', 'Thấy video nào lạ lạ thì bấm vô coi nha.', 'Xong rồi nè, mèo chạy nhanh không?'],
  luu: ['Cất kỹ rồi, mèo ngồi canh cho!', 'Kho của bạn lại đầy thêm rồi nè.', 'Lưu cái này là có gu lắm nha!'],
  ytuong: ['Ý này nghe hay đó nha!', 'Ghi liền là đúng rồi, để lâu quên mất.', 'Đầu bạn nhảy số nhanh ghê!', 'Thêm một ý, video mới gần hơn rồi.'],
  viet: ['Viết tới đâu mèo đọc ké tới đó nha.', 'Câu mở đầu hay là thắng nửa trận đó!', 'Đọc to lên thử, nghe xuôi là được.'],
  theodoi: ['Mèo để mắt tới chỗ này cho bạn.', 'Có gì mới là mèo báo liền nha.'],
  hoi: ['Hỏi đi bạn, hỏi hoài cũng không phiền.', 'Hỏi AI hay hỏi mèo đều được, meo!'],
  xephang: ['Xếp hàng ngay ngắn, mèo quét từng cái nha.', 'Bạn cứ làm việc khác, mèo canh cho.'],
  xuat: ['File xong rồi, gọn gàng sạch sẽ!', 'Mèo gói file cẩn thận lắm đó.'],
  anh: ['Ảnh này bắt mắt đó nha!', 'Thu ảnh nhỏ lại coi còn rõ chữ không nè.'],
  xoa: ['Dọn bớt cho nhẹ nhà, tốt đó!', 'Nhà cửa gọn gàng hẳn ra nè.'],
  loi: ['Trục trặc chút thôi, thử lại nha!', 'Mèo không có đụng vô dây đâu nha…', 'Bình tĩnh, hít thở, rồi bấm lại nè.'],
  ranh: ['Meo!', 'Bạn gãi đầu mèo cái coi?', 'Kênh nào cũng bắt đầu từ video đầu tiên.', 'Mỗi ngày một chút, rồi sẽ tới thôi.', 'Mèo tin bạn làm được, thiệt luôn.', 'Bí ý tưởng hả? Dạo trang Tìm ngách đi.', 'Có bạn ở đây vui ghê.', 'Nay bạn chăm quá, mèo cho một like!', 'Cứ làm đều đặn, mèo ngồi đây với bạn.', 'Mèo vừa bắt được chuột. Chuột máy tính!', 'Bấm vào mèo đi, mèo chỉ cách dùng app cho.'],
  tuyet: ['Tuyết rơi kìa, mèo lạnh mà thích!'], noel: ['Giáng sinh an lành! Mèo có mũ mới nè.'], mua: ['Mưa rồi, may mà mèo có dù.'], tet: ['Năm mới vui vẻ, vạn sự như ý nha!'], hoadao: ['Hoa rơi đẹp ghê, chụp hình mèo đi!'],
  la: ['Lá rơi kìa, để mèo vồ một cái!'], phaohoa: ['Pháo hoa kìa! Đẹp quá trời!'], sao: ['Sao băng kìa, ước một điều đi!'], domdom: ['Đom đóm kìa, để mèo rình một con!'], bong: ['Bong bóng! Mèo chọc bể hết nha!'],
} as const satisfies Record<Live, readonly string[]> & Record<string, readonly string[]>
export type Mood = keyof typeof LINES

/** Lời chào theo giờ của máy. */
export const timeMood = (hour: number): Mood => hour < 5 || hour >= 23 ? 'khuya' : hour < 11 ? 'sang' : hour < 14 ? 'trua' : hour < 18 ? 'chieu' : 'toi'
/** Việc app vừa làm xong ứng với lời nào. Chỉ kể những việc người dùng tự bấm, không kể việc app tự chạy. */
const ACTS: Record<string, Mood> = { scan: 'quet', createNiche: 'luu', addItems: 'luu', addIdea: 'ytuong', addIdeas: 'ytuong', writeOutline: 'viet', writePart: 'viet', follow: 'theodoi', followLink: 'theodoi', followTopic: 'theodoi', chatRun: 'hoi', queueAdd: 'xephang', coverSave: 'anh',
  exportRows: 'xuat', exportNiches: 'xuat', exportPdf: 'xuat', exportChannels: 'xuat', exportQueue: 'xuat', exportTopic: 'xuat', exportScript: 'xuat', deleteNiche: 'xoa', deleteIdea: 'xoa', removeItem: 'xoa', queueRemove: 'xoa', queueClear: 'xoa' }
/** got rỗng là người dùng đã bấm Hủy, tham số cuối là false nghĩa là bỏ theo dõi: cả hai đều không có gì để nói. */
export const moodOf = (name: string, args: unknown[], got: unknown): Mood | null => got === null || got === false || args.at(-1) === false ? null : Object.hasOwn(ACTS, name) ? ACTS[name]! : null

/** Hai câu vui cách nhau ít nhất chừng này, để người dùng thấy vui chứ không thấy phiền. */
const GAP = 4 * 60_000
/** Chọn câu để nói: thưa, không lặp, lâu lâu gọi tên người dùng. */
export class Banter {
  private last = -Infinity; private left = new Map<Mood, string[]>(); private before = ''; private rnd: () => number
  constructor(rnd: () => number = Math.random) { this.rnd = rnd }
  /** must: nói ngay, không đợi và không bỏ lượt. Trả về null nghĩa là lần này mèo im. */
  say(mood: Mood, now: number, o: { must?: boolean; name?: string } = {}): string | null {
    if (!o.must && (now - this.last < GAP || this.rnd() > .6)) return null
    let bag = this.left.get(mood) ?? []; if (!bag.length) bag = LINES[mood].filter((l: string) => LINES[mood].length < 2 || l !== this.before)
    const line = bag[Math.min(bag.length - 1, Math.floor(this.rnd() * bag.length))]!; this.left.set(mood, bag.filter(l => l !== line)); this.last = now; this.before = line
    const name = o.name?.trim(), said = tr(line); if (!name || this.rnd() >= .3) return said
    const rest = /^(I\b|AI\b|App\b|[^\p{Lu}])/u.test(said) ? said : said[0]!.toLowerCase() + said.slice(1); return tr`${name[0]!.toUpperCase() + name.slice(1)} ơi, ${rest}`
  }
}
