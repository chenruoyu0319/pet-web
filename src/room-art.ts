import type Phaser from 'phaser'

export function drawBathBasin(
  back: Phaser.GameObjects.Graphics,
  front: Phaser.GameObjects.Graphics,
): void {
  back.fillStyle(0x455d75).fillRect(-52, -23, 104, 27).fillRect(-46, -29, 92, 6)
  back.fillStyle(0xafdae2).fillRect(-47, -23, 94, 22).fillRect(-41, -26, 82, 3)
  back.fillStyle(0x82afc6).fillRect(-44, -19, 27, 2).fillRect(20, -12, 21, 2)

  front.fillStyle(0x455d75).fillRect(-52, -13, 104, 8).fillRect(-46, -5, 92, 13)
  front.fillStyle(0x455d75).fillRect(-40, 8, 80, 4)
  front.fillStyle(0x80a9c2).fillRect(-48, -9, 96, 5).fillRect(-42, -4, 84, 11)
  front.fillStyle(0x668dab).fillRect(-39, 4, 78, 4)
  front.fillStyle(0xc1e2e6).fillRect(-46, -10, 25, 3).fillRect(26, -10, 17, 3)
}

const foodColors = {
  food_basic: [0xa56a49, 0xe7af66],
  food_stew: [0xa98452, 0xf7cf85],
  food_porridge: [0xc5a170, 0xf8e7b2],
} as const

export function drawSnackBowl(art: Phaser.GameObjects.Graphics, bites: number, itemCode?: string): void {
  const [filling, highlight] = Object.hasOwn(foodColors, itemCode ?? '')
    ? foodColors[itemCode as keyof typeof foodColors] : foodColors.food_basic
  art.clear()
  art.fillStyle(0x765563).fillRect(-17, -7, 34, 6).fillRect(-13, -1, 26, 6)
  art.fillStyle(0xa86d78).fillRect(-13, -1, 26, 3)
  art.fillStyle(0x604656).fillRect(-13, -8, 26, 3)

  for (let index = 0; index < bites; index++) {
    const x = index === 0 ? -8 : 2
    art.fillStyle(filling).fillRect(x, -12, 7, 6)
    art.fillStyle(highlight).fillRect(x + 1, -13, 5, 3)
  }
}

export function drawPenguinDetails(
  art: Phaser.GameObjects.Graphics,
  beakOpen: boolean,
  dirty: boolean,
): void {
  art.clear()
  if (dirty) {
    art.fillStyle(0x9f765e).fillRect(4, -25, 10, 7).fillRect(7, -28, 6, 3)
    art.fillStyle(0xb18669).fillRect(-11, -17, 6, 4)
  }
  if (beakOpen) {
    art.fillStyle(0x703d39).fillRect(-1, -48, 5, 3)
  }
}
