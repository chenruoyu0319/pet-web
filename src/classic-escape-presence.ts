import { saveKey } from './classic-care.ts'

export const escapeViewLock = `${saveKey}:escape-view`
const leaseTime = 3 * 60_000

export type EscapeViewLease = { held: () => boolean; release: () => void }

export async function claimEscapeView(): Promise<EscapeViewLease | undefined> {
  if (navigator.locks) {
    return new Promise((settle, reject) => {
      void navigator.locks.request(escapeViewLock, { ifAvailable: true }, lock => {
        if (!lock) return settle(undefined)
        return new Promise<void>(unlock => {
          let held = true
          settle({ held: () => held, release: () => { held = false; unlock() } })
        })
      }).catch(reject)
    })
  }

  const id = `${Date.now()}-${Math.random()}`
  function presence() {
    const [owner, until] = (localStorage.getItem(escapeViewLock) ?? '').split('|')
    return { owner, until: Number(until) }
  }
  const held = () => {
    try {
      const current = presence()
      return current.owner === id && current.until > Date.now()
    } catch {
      return false
    }
  }
  const refresh = () => localStorage.setItem(escapeViewLock, `${id}|${Date.now() + leaseTime}`)
  if (presence().until > Date.now()) return
  refresh()
  // Recheck once competing tabs have had a chance to publish their lease.
  await new Promise<void>(resolve => window.setTimeout(resolve, 50))
  if (!held()) return
  const timer = window.setInterval(() => {
    if (held()) refresh()
  }, 25_000)
  return { held, release: () => {
    window.clearInterval(timer)
    if (held()) localStorage.removeItem(escapeViewLock)
  } }
}
