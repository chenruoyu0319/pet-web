const routes = [
  { name: '北岸', limit: 8 },
  { name: '西岛', limit: 12 },
  { name: '南湾', limit: 16 },
] as const

const cases = [
  { delta: -1, brokenSeal: false, wrongRoute: false },
  { delta: 0, brokenSeal: false, wrongRoute: false },
  { delta: 1, brokenSeal: false, wrongRoute: false },
  { delta: -2, brokenSeal: true, wrongRoute: false },
  { delta: -1, brokenSeal: false, wrongRoute: true },
  { delta: 2, brokenSeal: false, wrongRoute: true },
  { delta: 1, brokenSeal: true, wrongRoute: true },
  { delta: -2, brokenSeal: false, wrongRoute: false },
] as const

export const inspectionCount = cases.length

export type InspectionCrate = {
  route: (typeof routes)[number]
  manifest: (typeof routes)[number]['name']
  weight: number
  brokenSeal: boolean
}

export function inspectionCrates(seed: number): InspectionCrate[] {
  const offset = seed % cases.length
  return cases.map((_, index) => {
    const entry = cases[(index + offset) % cases.length]!
    const routeIndex = (seed + index) % routes.length
    const route = routes[routeIndex]!
    const manifest = entry.wrongRoute ? routes[(routeIndex + 1) % routes.length]!.name : route.name
    return { route, manifest, weight: route.limit + entry.delta, brokenSeal: entry.brokenSeal }
  })
}

export function crateIssues(crate: InspectionCrate): string[] {
  const issues: string[] = []
  if (crate.brokenSeal) issues.push('封签破损')
  if (crate.manifest !== crate.route.name) issues.push('运单与航线不符')
  if (crate.weight > crate.route.limit) issues.push(`超重 ${crate.weight - crate.route.limit} 公斤`)
  return issues
}
