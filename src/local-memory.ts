import type { MemoryView } from './account-api'

export const memorySymbols = [
  { icon: '☂', label: '小伞' }, { icon: '✦', label: '星星' }, { icon: '❋', label: '花朵' },
  { icon: '☾', label: '月牙' }, { icon: '◆', label: '宝石' }, { icon: '♫', label: '音符' },
] as const

export class LocalMemory {
  readonly id = crypto.randomUUID()
  private readonly board = memorySymbols.flatMap((_, symbol) => [symbol, symbol])
  private readonly matched = new Set<number>()
  private shown: number[] = []
  private moves = 0
  private revision = 0
  private readonly startedAt = Date.now()
  private status: MemoryView['status'] = 'playing'
  private elapsedMs: number | null = null

  constructor() {
    for (let index = this.board.length - 1; index > 0; index -= 1) {
      const other = Math.floor(Math.random() * (index + 1))
      const chosen = this.board[index]!
      this.board[index] = this.board[other]!
      this.board[other] = chosen
    }
  }

  flip(index: number): MemoryView {
    if (this.status !== 'playing' || this.matched.has(index) || (this.shown.length === 1 && this.shown[0] === index)) return this.view()
    this.revision += 1
    if (this.shown.length !== 1) {
      this.shown = [index]
    } else {
      this.moves += 1
      const first = this.shown[0]!
      if (this.board[first] === this.board[index]) {
        this.matched.add(first)
        this.matched.add(index)
        this.shown = []
      } else this.shown.push(index)
    }
    if (this.matched.size === this.board.length) {
      this.status = 'completed'
      this.elapsedMs = Date.now() - this.startedAt
    }
    return this.view()
  }

  end(): MemoryView {
    if (this.status === 'playing') this.status = 'ended'
    return this.view()
  }

  view(): MemoryView {
    return {
      id: this.id, status: this.status, moves: this.moves, revision: this.revision, reward: 0, elapsedMs: this.elapsedMs,
      cards: this.board.map((symbol, index) => ({
        symbol: this.matched.has(index) || this.shown.includes(index) ? symbol : null,
        matched: this.matched.has(index),
      })),
    }
  }
}
