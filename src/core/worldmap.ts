/**
 * Bản đồ chấm của trang So nước, vẽ theo phép chiếu Mercator, cắt từ kinh độ -140 tới 156. Chỉ để chỉ chỗ: không có biên giới, bỏ các đảo nhỏ hơn một chấm.
 * Mỗi ký tự là một chấm: cách là biển, dấu chấm là đất, chữ cái là nước thứ mấy trong ON_MAP.
 */
export const COLS = 129
export const ON_MAP = 'US GB CA AU DE AT CH FR ES MX AR CO BR PT IT NL SE NO DK PL JP KR TW IN ID TH PH VN TR SA'.split(' ')
const KEYS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcd'
const ROWS = [
  '         CCCCCC       CCCCC          ...............                                       ......................',
  '         CCCCCCC        CCCC         ...............                                       ........................     ....',
  '          CCCCCC    C    CCCC        ..............                                        .......................... ........',
  '          CCCCCC    CC    CCCC       ..............                    RR.                 ......................................',
  ' CCCCC    CCCCCC    CCCC   CCCC      .............                  .RR....                ......................................',
  'CCCCCCCCC           CCCC    CCCC      ...........                   RQ......             ........................................',
  'CCCCCCCCCCCCCC      CCCCC   CCCC      .........                    RRQ.......   .................................................',
  'CCCCCCCCCCCCCCCCCCCCCCCCC   CCCCC     ........                     RQQQ.......  .................................................',
  'CCCCCCCCCCCCCCCCCCCCCCCCC    CCCCC    ........     ...            RRQQQ....... ..................................................',
  'CCCCCCCCCCCCCCCCCCCCCCCC     CCCC     .......      ....           RQQQ ......  ..................................................',
  'CCCCCCCCCCCCCCCCCCCCCCC       CCC      .....       ...           RRQQQ ..........................................................',
  'CCCCCCCCCCCCCCCCCCCCCC         CC      ....                     RRRQQ ...........................................................',
  'CCCCCCCCCCCCCCCCCCCCC      CC           ...                     RRQQQ ...........................................................',
  'CCCCCCCCCCCCCCCCCCCC       CCC           .                     RRRQQQ  ..........................................................',
  'CCCCCCCCCCCCCCCCCCCC       CCC                                 RRRQQQ  ..........................................................',
  ' CCCCCCCCCCCCCCCCCCC       CCCCCC                              RR QQQ  ....................................................',
  '  CCCCCCCCCCCCCCCCCCC      CCCCCCC                        BB      QQ  ....................................................',
  '   CCCCCCCCCCCCCCCCCCCC    CCCCCCC                        BB    SSQQ  ...................................................',
  '    CCCCCCCCCCCCCCCCCCCC   CCCCCCCC                        B    SS   ...................................................',
  '    CCCCCCCCCCCCCCCCCCCCC  CCCCCCCCC                     . BB   EEETTTT..................................................',
  '     CCCCCCCCCCCCCCCCCCCCC CCCCCCCCC                     . BB  PEEETTTT...................................................',
  '     CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC                      BB .EEEETTTT...................................................',
  '       CCCCCCCCCCCCCCCCCCCCCCCCC    C                        HHHEE....T...................................................',
  '       AAAAAAAAAAAAAACCCCCCCCCCCC  CCC                     HHHHHEEFF......................................................',
  '       AAAAAAAAAAAAAAAAACCCCCCAACC                          HHHHG.O............... ......................................',
  '       AAAAAAAAAAAAAAAAAACCCAAAAC                           HHHHOO........   .....  ....................................',
  '       AAAAAAAAAAAAAAAAAACAAAA                           II..H   OO .....     ....  ...................................   UU',
  '       AAAAAAAAAAAAAAAAAAAAAAA                           NIIII    OO ....     ...   ..................................',
  '       AAAAAAAAAAAAAAAAAAAAAA                            NIII      OO . cccccccc..  .................................     U',
  '        AAAAAAAAAAAAAAAAAAAA                             NII      OO  .  ccccccc..  .............................  .V    U',
  '        AAAAAAAAAAAAAAAAAAAA                              . .....           .....................................   V  UUU',
  '         AAAAAAAAAAAAAAAAAA                               ........          .....................................     UUU',
  '          JAAAAAAAAAAAAAAA                               ...........  ..    ......................................',
  '          J JJJJAAAAAAAAAA                               .................. .ddd.............XX...................',
  '           JJJJJJAA      A                              ....................ddddd. .........XXXX.................',
  '             JJJJJA      .                             ..................... dddddd  ......XXXXXXXXX.X...........',
  '              JJJJ                                    ...................... dddddd...    .XXXXXXXXXX..........  W',
  '               JJJ      ...                           ....................... dddddd...     XXXXXXXX......b...',
  '               JJJJ  JJ                               ....................... ddddddd.      XXXXXX   ...Z.b.',
  '                 JJJJJ                                ........................ ddd...        XXXX     ..ZZ.      a',
  '                    J..                               ........................ ....          XXX       .ZZ.b     a',
  '                      ...                             ......................... .            XXX       .ZZ.b',
  '                       .    .L.                       .............................           XX       .  .b       a',
  '                        ....LL.....                    ...........................            X           b       aa',
  '                           LLLL.....                    ..........................                      .          a',
  '                           LLLLL..MMMM                           ................                             ...',
  '                          .LLLLLMMMMMMM                          ................                      YY    ..Y',
  '                          ..LLLMMMMMMMM                          ...............                        Y    YYY Y',
  '                          ....LMMMMMMMMMMM                       ..............                          Y   YYY Y    Y',
  '                          ....MMMMMMMMMMMMMMM                     ............                            Y            YYY..',
  '                          ...MMMMMMMMMMMMMMMMM                    ............                             YYY          YY...',
  '                           ....MMMMMMMMMMMMMM                     ............                                               .',
  '                           ......MMMMMMMMMMMM                      ...........',
  '                            .......MMMMMMMMM                      ............                                      DDDD  D',
  '                             ......MMMMMMMMM                      ...........   ...                                DDDDDD DD',
  '                              .....MMMMMMMMM                      ..........    ..                                DDDDDDDDDD',
  '                              ......MMMMMMM                       ..........    ..                              DDDDDDDDDDDDD',
  '                              ..K...MMMMMM.                        .........    ..                            DDDDDDDDDDDDDDDD',
  '                              ..KKKK.MMM                           .........                                   DDDDDDDDDDDDDDDD',
  '                              .KKKKKKMMM                           ........                                    DDDDDDDDDDDDDDDD',
  '                              .KKKKKKMM.                            .......                                    DDDDDDDDDDDDDDDD',
  '                              .KKKKKMMM                             ......                                     DDDDDDDDDDDDDDDD',
  '                             .KKKKKK.M                               ....                                      DDDD    DDDDDDDD',
  '                             .KKKKKK                                                                                    DDDDDDD',
  '                             .KKKKKK                                                                                     DDDDD',
  '                             .KKKKK                                                                                        DD',
  '                             .KKK',
  '                             .KKK                                                                                           D',
  '                             .KKK',
]
export const LINES = ROWS.length
/** Tâm của từng nước, tính bằng chấm. */
export const SPOT: Record<string, readonly [number, number]> = { US: [17.8, 28.4], GB: [59.7, 19.6], CA: [14.7, 16.5], AU: [118.6, 58.1], DE: [64.7, 20.9], AT: [66.7, 23.3], CH: [63.8, 23.8], FR: [61.5, 23.8], ES: [58.8, 27.8], MX: [16, 36.3], AR: [32.3, 63.1], CO: [28.6, 45.1], BR: [37.8, 51.7], PT: [56.8, 28.1], IT: [65.8, 26.2], NL: [62.8, 20.1], SE: [67.1, 12.7], NO: [64.2, 13.2], DK: [64.5, 17.3], PL: [68.8, 20.2], JP: [120.4, 29.9], KR: [115.9, 29.8], TW: [113, 36.2], IN: [94.5, 37], ID: [109.7, 47.3], TH: [104.3, 40], PH: [113.6, 41.4], VN: [107.1, 40], TR: [75.6, 28.4], SA: [79.9, 36.1] }

/** Các chấm gộp thành một nét vẽ cho mỗi nước, '' là đất của các nước còn lại. */
export function dots(): Record<string, string> {
  const out: Record<string, string> = {}
  ROWS.forEach((line, y) => { for (let x = 0; x < line.length; x++) { const k = line[x]!; if (k === ' ') continue; const code = k === '.' ? '' : ON_MAP[KEYS.indexOf(k)]!; out[code] = `${out[code] ?? ''}M${x + .5} ${y + .5}h0` } })
  return out
}
export interface Pin { x: number; y: number }
/** Đẩy các ghim quá gần nhau ra xa, để châu Âu không chồng lên nhau. gap: khoảng cách nhỏ nhất, cùng đơn vị với x và y. Ghim đầu danh sách ít bị đẩy hơn. */
export function spread<T extends Pin>(pins: T[], gap: number, wide: number, high: number): T[] {
  const out = pins.map(p => ({ ...p })), clamp = (v: number, max: number) => Math.min(max - gap / 2, Math.max(gap / 2, v))
  for (let turn = 0; turn < 120; turn++) {
    let moved = false
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const a = out[i]!, b = out[j]!; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= gap - .01) continue
      if (d < .01) { dx = .1 * (j % 3 - 1 || 1); dy = .1; d = Math.hypot(dx, dy) }
      const push = (gap - d) / d, half = i === 0 ? 0 : .4; a.x -= dx * push * half; a.y -= dy * push * half; b.x += dx * push * (1 - half); b.y += dy * push * (1 - half); moved = true
    }
    for (const p of out) { p.x = clamp(p.x, wide); p.y = clamp(p.y, high) }
    if (!moved) break
  }
  return out
}
