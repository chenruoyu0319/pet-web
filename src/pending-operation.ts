export function pendingOperation<T>(userId: string, name: string) {
  const key = `pet-reborn:pending:${userId}:${name}`
  return {
    read(): T | undefined {
      try {
        const stored = sessionStorage.getItem(key)
        return stored === null ? undefined : JSON.parse(stored) ?? undefined
      } catch {
        return undefined
      }
    },
    write(value?: T) {
      try {
        if (value) sessionStorage.setItem(key, JSON.stringify(value))
        else sessionStorage.removeItem(key)
      } catch {
        // The current tab can still retry the in-memory request.
      }
    },
  }
}
