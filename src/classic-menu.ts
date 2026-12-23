export const roomMenu = [
  { id: 'care', label: '照料', icon: 'richang.png', entries: [] },
  { id: 'growth', label: '养成', icon: 'chongwu.png', entries: [
    { id: 'study', label: '学习', icon: 'xuexi.png', symbol: '📚' },
    { id: 'work', label: '打工', icon: 'dagong.png', symbol: '💼' },
    { id: 'travel', label: '旅游', icon: 'lvyou.png', symbol: '🧳' },
    { id: 'doctor', label: '看病', icon: 'zhibing.png', symbol: '🩺' },
  ] },
  { id: 'activities', label: '活动', icon: 'gonggao.png', entries: [
    { id: 'pond', label: '池塘', icon: 'fish01.png', symbol: '🐟' },
    { id: 'farm', label: '农场', icon: 'farm.png', symbol: '🌱' },
    { id: 'games', label: '游戏', icon: 'game.svg', symbol: '🎮' },
    { id: 'room', label: '密室', icon: 'mstx.png', symbol: '🗝️' },
    { id: 'community', label: '社区', icon: 'community.png', symbol: '🏘️' },
  ] },
  { id: 'tools', label: '工具', icon: 'renwu.png', entries: [
    { id: 'mail', label: '邮箱', icon: 'haoyou.png', symbol: '✉️' },
    { id: 'tasks', label: '任务', icon: 'renwu.png', symbol: '📋' },
    { id: 'signin', label: '签到', icon: 'juanzhou00.png', symbol: '📅' },
    { id: 'settings', label: '设置', icon: 'guanli.png', symbol: '⚙️' },
  ] },
] as const

export type MenuGroup = (typeof roomMenu)[number]
export type MenuEntry = MenuGroup['entries'][number]
export const menuIcons = [...new Set([
  'zhibing.png', 'fenzhuan.png', ...roomMenu.flatMap(group => [group.icon, ...group.entries.map(entry => entry.icon)]),
])].filter(Boolean)
