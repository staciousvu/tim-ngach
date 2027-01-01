/** Các cảnh của nền động. Tên là tiếng Việt, chỗ hiện ra thì tra bằng tr. */
export const SCENES = { tat: 'Tắt', theomua: 'Theo mùa', tuyet: 'Tuyết rơi', noel: 'Noel', mua: 'Mưa', tet: 'Tết', hoadao: 'Hoa anh đào', la: 'Lá thu', phaohoa: 'Pháo hoa', sao: 'Đêm sao', domdom: 'Đom đóm', bong: 'Bong bóng' } as const
export type SceneKind = keyof typeof SCENES
/** Cảnh vẽ ra được, tức là trừ Tắt và Theo mùa. */
export type Live = Exclude<SceneKind, 'tat' | 'theomua'>
export const LEVELS = { it: 'Ít', vua: 'Vừa', nhieu: 'Nhiều' } as const
export type Level = keyof typeof LEVELS
export interface Scene { kind: SceneKind; level: Level }
export const SCENE: Scene = { kind: 'tat', level: 'vua' }

/** Ngày cuối của từng cảnh trong năm, dạng tháng * 100 + ngày. */
const YEAR: [number, Live][] = [[101, 'phaohoa'], [114, 'tuyet'], [220, 'tet'], [430, 'hoadao'], [630, 'domdom'], [831, 'mua'], [1130, 'la'], [1230, 'noel'], [1231, 'phaohoa']]
export function sceneOf(kind: SceneKind, day: Date): Live | null {
  if (kind === 'tat') return null
  const d = (day.getMonth() + 1) * 100 + day.getDate(); return kind === 'theomua' ? YEAR.find(([end]) => d <= end)![1] : kind
}
/** Một hạt cho mỗi chừng này điểm ảnh, ở mức Vừa. */
const ROOM: Record<Live, number> = { tuyet: 13_000, noel: 15_000, mua: 9000, tet: 38_000, hoadao: 26_000, la: 36_000, phaohoa: 300_000, sao: 12_000, domdom: 34_000, bong: 42_000 }
/** Số hạt của một cảnh. Có mức trần để màn hình to cũng không nặng máy. */
export const amount = (kind: Live, level: Level, w: number, h: number) => Math.max(1, Math.min(260, Math.round(w * h / ROOM[kind] * { it: .5, vua: 1, nhieu: 2 }[level])))
