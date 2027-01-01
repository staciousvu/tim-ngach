/** Con mèo ở góc màn hình. Toạ độ tính theo khung vẽ 560 × 486 của nó. */
/** Chuột gần mặt mèo hơn chừng này điểm ảnh thì nó để ý. */
export const NEAR = 260
/** Con ngươi dời đi bao nhiêu để nhìn theo chuột. dx, dy: chuột cách mặt mèo bao xa. Chuột ở xa thì null, mèo nhìn như trong logo: hơi liếc sang phải. */
export function gaze(dx: number, dy: number): { x: number; y: number } | null {
  const far = Math.hypot(dx, dy); if (far > NEAR) return null
  const k = far || 1; return { x: Math.round(dx / k * 22) - 18, y: Math.round(dy / k * 18) + 0 }
}
