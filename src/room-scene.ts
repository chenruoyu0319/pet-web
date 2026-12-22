import Phaser from 'phaser'
import penguinSheet from './assets/penguin-idle-round.png'
import walkSheet from './assets/penguin-walk.png'
import { drawBathBasin, drawPenguinDetails, drawSnackBowl } from './room-art'
import type { GrowthProgress } from './pet-state'

const penguinTexture = 'penguin-idle'
const walkTexture = 'penguin-walk'
const walkingFrames = [1, 0, 1, 2]
const frameWidth = 84
const frameHeight = 96
const stageScale = { young: 1, growing: 1.08, mature: 1.15 }

export class RoomScene extends Phaser.Scene {
  private pet!: Phaser.GameObjects.Container
  private penguin!: Phaser.GameObjects.Container
  private face!: Phaser.GameObjects.Sprite
  private details!: Phaser.GameObjects.Graphics
  private walking?: Phaser.Tweens.Tween
  private affection?: Phaser.Tweens.Tween
  private shake?: Phaser.Tweens.Tween
  private dirtReminder?: Phaser.Time.TimerEvent
  private walkRight = true
  private acting = false
  private blinking = false
  private classicVisible = false
  private stage: GrowthProgress['stage'] = 'young'
  private reducedMotion = false
  private dirtReminderEnabled = true
  private resting = false

  constructor(private dirty: boolean, private readonly roomReady: () => void, private readonly greeted: () => void) {
    super('room')
  }

  preload(): void {
    this.load.spritesheet(penguinTexture, penguinSheet, { frameWidth, frameHeight })
    this.load.spritesheet(walkTexture, walkSheet, { frameWidth, frameHeight })
  }

  create(): void {
    const shadow = this.add.ellipse(0, -2, 67, 12, 0x674d70, 0.27)
    this.face = this.add.sprite(0, 0, penguinTexture, 0).setOrigin(0.5, 1)
    this.details = this.add.graphics()
    this.penguin = this.add.container(0, 0, [this.face, this.details])
    this.pet = this.add.container(320, 286, [shadow, this.penguin])
      .setSize(frameWidth, frameHeight)
      .setInteractive(new Phaser.Geom.Rectangle(0, -frameHeight / 2, frameWidth, frameHeight), Phaser.Geom.Rectangle.Contains)
    this.pet.input!.cursor = 'pointer'
    this.pet.on('pointerdown', () => this.showAffection())
    this.paintPenguin()

    this.time.addEvent({ delay: 2700, loop: true, callback: () => this.blink() })
    this.time.addEvent({ delay: 3500, loop: true, callback: () => this.walk() })
    this.scheduleDirtReminder()
    this.roomReady()
  }

  syncDirt(dirty: boolean): void {
    if (this.dirty === dirty) return
    this.dirty = dirty
    this.paintPenguin()
    this.scheduleDirtReminder()
  }

  syncGrowth(stage: GrowthProgress['stage']): void {
    this.stage = stage
    this.penguin.setScale(stageScale[stage])
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced
    if (reduced && !this.acting) {
      this.walking?.stop()
      this.affection?.stop()
      this.shake?.stop()
    }
    this.scheduleDirtReminder()
  }

  setDirtReminder(enabled: boolean): void {
    this.dirtReminderEnabled = enabled
    if (!enabled) this.shake?.stop()
    this.scheduleDirtReminder()
  }

  setResting(resting: boolean): void {
    if (this.resting === resting) return
    this.resting = resting
    if (!this.acting) {
      if (resting) {
        this.walking?.stop()
        this.affection?.stop()
        this.shake?.stop()
      }
      this.paintPenguin()
    }
    this.scheduleDirtReminder()
  }

  setClassicVisible(visible: boolean): void {
    if (this.classicVisible === visible) return
    this.classicVisible = visible
    if (visible) {
      this.walking?.stop()
      this.pet.x = 320
    }
    this.penguin.setVisible(!visible)
  }

  playFeeding(onComplete: () => void, itemCode?: string): void {
    this.beginCare()
    this.paintPenguin(false, false)
    const direction = this.pet.x > 340 ? -1 : 1
    const bowl = this.add.graphics().setPosition(this.pet.x + direction * 82, this.pet.y + 2)
    bowl.setAlpha(0)
    drawSnackBowl(bowl, 2, itemCode)
    this.tweens.add({
      targets: bowl,
      x: this.pet.x + direction * 48,
      alpha: 1,
      duration: 330,
      ease: 'Sine.out',
    })

    const peck = (bitesLeft: number) => ({
      x: direction * 17,
      angle: direction * 25,
      scaleY: 0.84,
      y: 5,
      duration: 200,
      ease: 'Quad.in',
      onStart: () => this.paintPenguin(true, false),
      onComplete: () => {
        const crumb = this.add.rectangle(bowl.x - direction * 4, bowl.y - 9, 5, 4, 0xe7af66)
        drawSnackBowl(bowl, bitesLeft, itemCode)
        this.tweens.add({
          targets: crumb,
          x: this.pet.x + direction * 30,
          y: this.pet.y - 34,
          alpha: 0,
          duration: 145,
          onComplete: () => crumb.destroy(),
        })
        this.paintPenguin(false, false)
      },
    })

    const liftHead = {
      x: direction * 8,
      angle: direction * 9,
      scaleY: 0.98,
      y: 0,
      duration: 250,
      ease: 'Quad.out',
    }

    this.tweens.chain({
      targets: this.penguin,
      tweens: [
        { x: direction * 8, angle: direction * 9, duration: 300, delay: 210, ease: 'Sine.out' },
        peck(1),
        liftHead,
        peck(0),
        { x: 0, angle: 0, scaleY: 1, y: 0, duration: 250, ease: 'Quad.out' },
        {
          y: -4,
          scaleY: 1.04,
          duration: 165,
          yoyo: true,
          hold: 420,
          onStart: () => this.paintPenguin(false, true),
        },
      ],
      onComplete: () => {
        bowl.destroy()
        this.endCare(onComplete)
      },
    })
  }

  playCleaning(onComplete: () => void): void {
    this.beginCare()
    this.paintPenguin(false, false)

    const back = this.add.graphics().setAlpha(0)
    const front = this.add.graphics().setAlpha(0)
    drawBathBasin(back, front)
    this.pet.addAt(back, 1)
    this.pet.add(front)
    this.tweens.add({ targets: [back, front], alpha: 1, duration: 240 })

    this.tweens.chain({
      targets: this.penguin,
      tweens: [
        { y: 6, scaleY: 0.9, duration: 210, delay: 160, ease: 'Quad.out' },
        {
          angle: { from: -5, to: 5 },
          duration: 155,
          yoyo: true,
          repeat: 2,
          onStart: () => {
            this.paintPenguin(false, true)
            this.makeSoapBubbles()
          },
        },
        {
          y: 0,
          scaleY: 1,
          angle: 0,
          duration: 230,
          ease: 'Sine.out',
          onStart: () => {
            this.dirty = false
            this.dirtReminder?.remove()
            this.paintPenguin(false, true)
            this.splashBathWater()
          },
        },
        {
          angle: { from: -5, to: 5 },
          duration: 75,
          yoyo: true,
          repeat: 1,
        },
        {
          angle: 0,
          y: -4,
          duration: 150,
          yoyo: true,
          hold: 240,
          onStart: () => {
            this.tweens.add({ targets: [back, front], alpha: 0, duration: 350 })
          },
        },
      ],
      onComplete: () => {
        back.destroy()
        front.destroy()
        this.endCare(onComplete)
      },
    })
  }

  private makeSoapBubbles(): void {
    const positions = [[-31, -42], [-11, -35], [19, -45], [31, -57], [-19, -61], [9, -54]]
    positions.forEach(([x, y], index) => {
      const bubble = this.add.graphics().setPosition(this.pet.x + x, this.pet.y + y)
      const radius = index % 2 === 0 ? 11 : 8
      bubble.fillStyle(0xd4f0f0).fillCircle(0, 0, radius)
      bubble.lineStyle(2, 0x729eab).strokeCircle(0, 0, radius)
      bubble.fillStyle(0xffffff).fillRect(-4, -5, 4, 4)
      this.tweens.add({
        targets: bubble,
        y: bubble.y - 35,
        alpha: 0,
        duration: 780,
        delay: index * 75,
        onComplete: () => bubble.destroy(),
      })
    })
  }

  private splashBathWater(): void {
    const splash = this.add.graphics().setPosition(this.pet.x, this.pet.y)
    splash.fillStyle(0x79acc7).fillRect(-31, -40, 5, 8).fillRect(27, -35, 5, 8)
    splash.fillStyle(0xc2e6ec).fillRect(-39, -46, 4, 5).fillRect(38, -44, 4, 5)
    splash.fillStyle(0xf5f8db).fillRect(37, -70, 3, 13).fillRect(32, -65, 13, 3)
    this.tweens.add({
      targets: splash,
      y: splash.y - 17,
      alpha: 0,
      duration: 480,
      ease: 'Sine.out',
      onComplete: () => splash.destroy(),
    })
  }

  playWithBall(onComplete: () => void): void {
    this.beginCare()
    const direction = this.pet.x > 320 ? -1 : 1
    const destination = direction === 1 ? 405 : 235
    const ball = this.add.graphics().setPosition(this.pet.x + direction * 44, this.pet.y - 12)
    ball.fillStyle(0x895265).fillCircle(0, 0, 13)
    ball.fillStyle(0xe39b96).fillCircle(0, 0, 10)
    ball.fillStyle(0xffdfbc).fillRect(-4, -7, 7, 5)
    this.tweens.add({ targets: ball, x: destination + direction * 32, duration: 620, ease: 'Sine.out' })
    this.tweens.add({ targets: ball, y: ball.y - 12, duration: 150, repeat: 1, yoyo: true })
    this.walkTo(destination, 690, 320, () => {
      ball.destroy()
      this.blinking = true
      this.paintPenguin()
      this.tweens.add({
        targets: this.penguin,
        y: -25,
        duration: 190,
        yoyo: true,
        ease: 'Sine.out',
        onComplete: () => {
          this.blinking = false
          this.dirty = true
          this.endCare(onComplete)
          this.scheduleDirtReminder()
        },
      })
    })
  }

  private beginCare(): void {
    this.walking?.stop()
    this.affection?.stop()
    this.shake?.stop()
    this.penguin.y = 0
    this.acting = true
  }

  private endCare(onComplete: () => void): void {
    this.acting = false
    this.penguin.y = 0
    this.paintPenguin()
    onComplete()
  }

  private paintPenguin(beakOpen = false, eyesClosed = this.blinking): void {
    this.face.setFrame(eyesClosed || (this.resting && !this.acting) ? 1 : 0)
    drawPenguinDetails(this.details, beakOpen, this.dirty)
  }

  private blink(): void {
    if (this.reducedMotion || this.resting || this.acting || this.walking?.isPlaying()) return
    this.blinking = true
    this.paintPenguin()
    this.time.delayedCall(145, () => {
      this.blinking = false
      if (!this.acting && !this.walking?.isPlaying()) this.paintPenguin()
    })
  }

  private walk(): void {
    if (this.reducedMotion || this.resting || this.classicVisible || this.acting || this.affection?.isPlaying() || this.shake?.isPlaying()) return
    this.walkRight = !this.walkRight
    this.walkTo(this.walkRight ? 360 : 278, 1000, 480)
  }

  private walkTo(destination: number, duration: number, cycleMs: number, onComplete?: () => void): void {
    const direction = destination < this.pet.x ? -1 : 1
    this.face.setTexture(walkTexture, walkingFrames[0]).setFlipX(direction < 0)
    this.details.setScale(direction, 1)

    const reset = () => {
      this.face.setTexture(penguinTexture).setFlipX(false)
      this.details.setScale(1)
      this.penguin.setPosition(0, 0).setAngle(0)
      this.paintPenguin()
    }

    this.walking = this.tweens.add({
      targets: this.pet,
      x: destination,
      duration,
      ease: 'Sine.inOut',
      onUpdate: (tween) => {
        const step = tween.progress * duration / cycleMs
        const phase = step * Math.PI * 2
        this.face.setFrame(walkingFrames[Math.floor(step * walkingFrames.length) % walkingFrames.length])
        this.penguin.angle = Math.sin(phase) * 3 * direction
        this.penguin.y = -Math.round(Math.abs(Math.sin(phase)) * 2)
      },
      onComplete: () => {
        reset()
        onComplete?.()
      },
      onStop: reset,
    })
  }

  private scheduleDirtReminder(delay = 2400): void {
    this.dirtReminder?.remove()
    if (!this.dirty || this.reducedMotion || this.resting || !this.dirtReminderEnabled) return

    this.dirtReminder = this.time.delayedCall(delay, () => {
      this.dirtReminder = undefined
      if (!this.dirty) return
      if (this.acting || this.walking?.isPlaying() || this.affection?.isPlaying()) {
        this.scheduleDirtReminder(850)
        return
      }

      this.shakeOffDust()
      this.scheduleDirtReminder(8500)
    })
  }

  private shakeOffDust(): void {
    const dust = this.add.graphics().setPosition(this.pet.x, this.pet.y)
    dust.fillStyle(0x9d785d).fillRect(-42, -29, 6, 6).fillRect(38, -35, 6, 6)
    dust.fillStyle(0xc39a73).fillRect(-49, -42, 4, 4).fillRect(47, -47, 4, 4)

    const reset = () => {
      this.penguin.angle = 0
      dust.destroy()
    }

    this.shake = this.tweens.add({
      targets: dust,
      alpha: 0,
      y: dust.y - 19,
      duration: 620,
      onUpdate: (tween) => {
        const progress = tween.progress
        this.penguin.angle = 10 * (1 - progress) * Math.sin(progress * Math.PI * 6)
      },
      onComplete: reset,
      onStop: reset,
    })
  }

  showAffection(): void {
    if (this.acting) return
    this.greeted()
    if (this.reducedMotion || this.resting || this.classicVisible) return
    this.walking?.stop()
    this.affection?.stop()
    this.shake?.stop()
    this.penguin.y = 0
    this.blink()

    const heart = this.add.graphics().setPosition(this.pet.x + 20, this.pet.y - 100)
    heart.fillStyle(0xc66273)
    heart.fillRect(0, 0, 8, 4).fillRect(12, 0, 8, 4)
    heart.fillRect(0, 4, 20, 6).fillRect(4, 10, 12, 4).fillRect(8, 14, 4, 4)
    const stage = this.stage
    const reset = () => {
      this.penguin.setPosition(0, 0).setAngle(0)
      heart.destroy()
    }
    this.affection = this.tweens.add({
      targets: heart,
      y: heart.y - 24,
      alpha: 0,
      duration: 850,
      ease: 'Quad.out',
      onUpdate: (tween) => {
        const progress = tween.progress
        if (stage === 'young') this.penguin.angle = Math.sin(progress * Math.PI * 4) * 8
        else if (stage === 'growing') this.penguin.y = -Math.abs(Math.sin(progress * Math.PI * 2)) * 18
        else this.penguin.angle = Math.sin(progress * Math.PI) * 16
      },
      onComplete: reset,
      onStop: reset,
    })
  }
}
