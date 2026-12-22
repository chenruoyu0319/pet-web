import { saveKey } from './classic-care.ts'

export const farmViewLock = `${saveKey}:farm-view`
const prefix = `${farmViewLock}:`
const leaseTime = 3 * 60_000

export function holdFarmView(): Promise<() => void> {
  if (navigator.locks) {
    return new Promise((entered, reject) => {
      void navigator.locks.request(farmViewLock, { mode: 'shared' }, () => new Promise<void>(release => entered(release))).catch(reject)
    })
  }
  const key = `${prefix}${Date.now()}-${Math.random()}`
  const refresh = () => localStorage.setItem(key, String(Date.now() + leaseTime))
  const leave = () => localStorage.removeItem(key)
  refresh()
  const timer = window.setInterval(refresh, 30_000)
  window.addEventListener('pagehide', leave)
  window.addEventListener('pageshow', refresh)
  return Promise.resolve(() => {
    window.clearInterval(timer)
    window.removeEventListener('pagehide', leave)
    window.removeEventListener('pageshow', refresh)
    leave()
  })
}

export function withFarmView<T>(operation: (open: boolean) => T): T | Promise<T> {
  if (navigator.locks) return navigator.locks.request(farmViewLock, { ifAvailable: true }, lock => operation(!lock))
  const now = Date.now()
  let open = false
  for (let index = localStorage.length - 1; index >= 0; index--) {
    const key = localStorage.key(index)
    if (!key?.startsWith(prefix)) continue
    if (Number(localStorage.getItem(key)) > now) open = true
    else localStorage.removeItem(key)
  }
  return operation(open)
}
