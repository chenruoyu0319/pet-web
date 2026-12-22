export const roomMenu = [
  { id: 'care', label: '照料', icon: 'richang.png', entries: [] },
  { id: 'growth', label: '养成', icon: 'chongwu.png', entries: [
    { id: 'study', label: '学习', icon: 'xuexi.png' },
    { id: 'work', label: '打工', icon: 'dagong.png' },
    { id: 'travel', label: '旅游', icon: 'lvyou.png' },
    { id: 'doctor', label: '看病', icon: 'zhibing.png' },
  ] },
  { id: 'activities', label: '活动', icon: 'gonggao.png', entries: [
    { id: 'pond', label: '池塘', icon: 'fish01.png' },
    { id: 'farm', label: '农场', icon: 'farm.png' },
    { id: 'games', label: '游戏', icon: 'game.svg' },
    { id: 'room', label: '密室', icon: 'mstx.png' },
    { id: 'community', label: '社区', icon: '' },
  ] },
  { id: 'tools', label: '工具', icon: 'renwu.png', entries: [
    { id: 'mail', label: '邮箱', icon: 'haoyou.png' },
    { id: 'tasks', label: '任务', icon: 'renwu.png' },
    { id: 'signin', label: '签到', icon: 'juanzhou00.png' },
    { id: 'settings', label: '设置', icon: 'guanli.png' },
  ] },
] as const

export type MenuGroup = (typeof roomMenu)[number]
export type MenuEntry = MenuGroup['entries'][number]
export const menuIcons = [...new Set([
  'zhibing.png', 'fenzhuan.png', ...roomMenu.flatMap(group => [group.icon, ...group.entries.map(entry => entry.icon)]),
])].filter(Boolean)
