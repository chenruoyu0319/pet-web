export type VaultAction = 'strike' | 'guard' | 'evade'
type VaultIntent = 'brace' | 'sweep' | 'lunge'

const rooms: readonly (readonly VaultIntent[])[] = [
  ['sweep', 'brace', 'lunge'],
  ['lunge', 'sweep', 'brace', 'lunge'],
  ['brace', 'lunge', 'sweep', 'brace', 'sweep'],
]

const counters: Record<VaultIntent, VaultAction> = { brace: 'strike', sweep: 'guard', lunge: 'evade' }
export const vaultRoomCount = rooms.length
export const vaultMaxHealth = 3

export type VaultRun = { room: number; beat: number; health: number; blocked: boolean; outcome: 'playing' | 'won' | 'lost' }
export const startVault = (): VaultRun => ({ room: 0, beat: 0, health: vaultMaxHealth, blocked: false, outcome: 'playing' })

export function vaultIntent(run: VaultRun) {
  return run.outcome === 'playing' ? rooms[run.room]?.[run.beat] : undefined
}

export function actInVault(run: VaultRun, action: VaultAction): VaultRun {
  const intent = vaultIntent(run)
  if (!intent) return run
  if (action !== counters[intent]) {
    const health = run.health - 1
    return { ...run, health, blocked: true, outcome: health ? 'playing' : 'lost' }
  }
  const beat = run.beat + 1
  if (beat < rooms[run.room]!.length) return { ...run, beat, blocked: false }
  const room = run.room + 1
  return { ...run, room, beat: 0, blocked: false, outcome: room === rooms.length ? 'won' : 'playing' }
}
