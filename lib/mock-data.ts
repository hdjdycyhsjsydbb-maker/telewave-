export type ChannelType = "channel" | "group"

export interface TelegramEntity {
  id: string
  name: string
  handle: string
  type: ChannelType
  members: number
  memberGrowth: number
  avatarColor: string
  verified: boolean
  online?: number
}

export const entities: TelegramEntity[] = [
  {
    id: "1",
    name: "TeleWave 官方频道",
    handle: "@telewave_cn",
    type: "channel",
    members: 48210,
    memberGrowth: 3.2,
    avatarColor: "oklch(0.62 0.13 233)",
    verified: true,
  },
  {
    id: "2",
    name: "Web3 早知道",
    handle: "@web3_daily",
    type: "channel",
    members: 126540,
    memberGrowth: 5.8,
    avatarColor: "oklch(0.68 0.13 160)",
    verified: true,
  },
  {
    id: "3",
    name: "TeleWave 用户交流群",
    handle: "@telewave_chat",
    type: "group",
    members: 8932,
    memberGrowth: 1.4,
    avatarColor: "oklch(0.75 0.13 85)",
    verified: false,
    online: 412,
  },
  {
    id: "4",
    name: "空投猎人俱乐部",
    handle: "@airdrop_hunters",
    type: "group",
    members: 21870,
    memberGrowth: -0.6,
    avatarColor: "oklch(0.65 0.18 25)",
    verified: false,
    online: 1203,
  },
  {
    id: "5",
    name: "独居生活笔记",
    handle: "@solo_life_notes",
    type: "channel",
    members: 15320,
    memberGrowth: 2.1,
    avatarColor: "oklch(0.72 0.12 200)",
    verified: false,
  },
]

export interface StatCard {
  label: string
  value: string
  delta: string
  positive: boolean
  hint: string
}

export const overviewStats: StatCard[] = [
  { label: "总订阅数", value: "220,672", delta: "+3.4%", positive: true, hint: "5 个频道/群" },
  { label: "本周新增", value: "6,418", delta: "+12.7%", positive: true, hint: "较上周" },
  { label: "总曝光", value: "1.86M", delta: "+8.1%", positive: true, hint: "近 7 天" },
  { label: "平均互动率", value: "4.9%", delta: "-0.3%", positive: false, hint: "浏览/订阅" },
]

export type PostStatus = "scheduled" | "published" | "draft"

export interface Post {
  id: string
  entity: string
  handle: string
  content: string
  time: string
  status: PostStatus
  views?: number
  reactions?: number
  forwards?: number
  hasMedia?: boolean
}

export const upcomingPosts: Post[] = [
  {
    id: "p1",
    entity: "TeleWave 官方频道",
    handle: "@telewave_cn",
    content: "本周产品更新：全新排期日历上线，支持跨频道批量发布与最佳时段推荐。",
    time: "今天 20:00",
    status: "scheduled",
    hasMedia: true,
  },
  {
    id: "p2",
    entity: "Web3 早知道",
    handle: "@web3_daily",
    content: "早报 | 主流币种行情速览，附今日三条重点空投提醒。",
    time: "明天 08:30",
    status: "scheduled",
  },
  {
    id: "p3",
    entity: "独居生活笔记",
    handle: "@solo_life_notes",
    content: "一个人也要好好吃饭：分享本周的三道快手菜谱与购物清单。",
    time: "明天 12:00",
    status: "scheduled",
    hasMedia: true,
  },
  {
    id: "p4",
    entity: "空投猎人俱乐部",
    handle: "@airdrop_hunters",
    content: "周末活动预告：晚 9 点语音房，聊聊近期值得关注的测试网。",
    time: "周六 15:00",
    status: "draft",
  },
]

export const recentPosts: Post[] = [
  {
    id: "r1",
    entity: "Web3 早知道",
    handle: "@web3_daily",
    content: "深度长文 | 从零理解 Rollup：为什么它是以太坊扩容的未来。",
    time: "2 小时前",
    status: "published",
    views: 42800,
    reactions: 1820,
    forwards: 640,
  },
  {
    id: "r2",
    entity: "TeleWave 官方频道",
    handle: "@telewave_cn",
    content: "新功能上线：群自动化规则支持关键词触发与定时消息。",
    time: "6 小时前",
    status: "published",
    views: 18200,
    reactions: 940,
    forwards: 210,
  },
  {
    id: "r3",
    entity: "独居生活笔记",
    handle: "@solo_life_notes",
    content: "猫 Momo 的一天：清晨的阳光、午后的猫抓板和深夜的陪伴。",
    time: "昨天",
    status: "published",
    views: 9600,
    reactions: 1240,
    forwards: 88,
  },
]

export interface Member {
  id: string
  name: string
  handle: string
  role: "owner" | "admin" | "member"
  joined: string
  messages: number
  status: "active" | "muted" | "warned"
}

export const members: Member[] = [
  { id: "m1", name: "林小满", handle: "@linxiaoman", role: "owner", joined: "2023-08-01", messages: 3820, status: "active" },
  { id: "m2", name: "Alex Chen", handle: "@alexc", role: "admin", joined: "2023-09-14", messages: 2190, status: "active" },
  { id: "m3", name: "夜行者", handle: "@night_walker", role: "admin", joined: "2024-01-03", messages: 1560, status: "active" },
  { id: "m4", name: "小柚子", handle: "@youzi", role: "member", joined: "2024-03-22", messages: 842, status: "active" },
  { id: "m5", name: "CryptoMax", handle: "@cryptomax", role: "member", joined: "2024-05-10", messages: 96, status: "warned" },
  { id: "m6", name: "广告轰炸机", handle: "@spam_bot_x", role: "member", joined: "2024-06-01", messages: 12, status: "muted" },
  { id: "m7", name: "Momo 铲屎官", handle: "@momo_owner", role: "member", joined: "2024-02-18", messages: 1305, status: "active" },
]

export interface AutomationRule {
  id: string
  name: string
  description: string
  trigger: string
  enabled: boolean
  triggered: number
  category: "welcome" | "keyword" | "antispam" | "schedule"
}

export const automationRules: AutomationRule[] = [
  {
    id: "a1",
    name: "新成员欢迎语",
    description: "成员入群后自动发送欢迎消息与群规按钮",
    trigger: "成员加入",
    enabled: true,
    triggered: 1284,
    category: "welcome",
  },
  {
    id: "a2",
    name: "关键词自动回复",
    description: "命中「教程 / 如何使用 / 帮助」时回复置顶指南链接",
    trigger: "关键词命中",
    enabled: true,
    triggered: 3610,
    category: "keyword",
  },
  {
    id: "a3",
    name: "反垃圾广告",
    description: "检测到外链、邀请码或高频刷屏时自动禁言并提醒管理员",
    trigger: "垃圾内容识别",
    enabled: true,
    triggered: 428,
    category: "antispam",
  },
  {
    id: "a4",
    name: "每日晚安定时消息",
    description: "每晚 23:00 向群内推送当日精华总结",
    trigger: "定时 23:00",
    enabled: false,
    triggered: 96,
    category: "schedule",
  },
  {
    id: "a5",
    name: "入群验证码",
    description: "新成员需在 60 秒内点击按钮验证，防止机器人批量进群",
    trigger: "成员加入",
    enabled: true,
    triggered: 2044,
    category: "antispam",
  },
]

export interface DayActivity {
  day: string
  views: number
  members: number
}

export const weeklyActivity: DayActivity[] = [
  { day: "周一", views: 210000, members: 620 },
  { day: "周二", views: 248000, members: 810 },
  { day: "周三", views: 196000, members: 540 },
  { day: "周四", views: 302000, members: 1120 },
  { day: "周五", views: 358000, members: 1340 },
  { day: "周六", views: 274000, members: 980 },
  { day: "周日", views: 232000, members: 1008 },
]

export interface ContentPoolItem {
  id: string
  title: string
  category: string
  usedCount: number
  lastUsed: string
  performance: "high" | "medium" | "low"
}

export const contentPool: ContentPoolItem[] = [
  { id: "c1", title: "新人必读：三分钟上手指南", category: "教程", usedCount: 42, lastUsed: "3 天前", performance: "high" },
  { id: "c2", title: "每周行情复盘模板", category: "行情", usedCount: 28, lastUsed: "1 天前", performance: "high" },
  { id: "c3", title: "节日祝福文案合集", category: "节日", usedCount: 15, lastUsed: "2 周前", performance: "medium" },
  { id: "c4", title: "投票互动：你更喜欢哪种内容？", category: "互动", usedCount: 33, lastUsed: "5 天前", performance: "high" },
  { id: "c5", title: "群规与免责声明", category: "公告", usedCount: 8, lastUsed: "1 个月前", performance: "low" },
  { id: "c6", title: "AI 早报开场白模板", category: "行情", usedCount: 51, lastUsed: "今天", performance: "high" },
]

export const scheduleSlots = [
  { time: "08:00", label: "早高峰", recommended: true },
  { time: "12:00", label: "午间", recommended: true },
  { time: "18:00", label: "晚高峰", recommended: true },
  { time: "22:00", label: "睡前", recommended: false },
]
