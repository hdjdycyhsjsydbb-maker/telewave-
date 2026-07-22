"use server"

import { and, eq, gte } from "drizzle-orm"
import { db } from "@/lib/db"
import { chats, posts, events } from "@/lib/db/schema"
import { OWNER_ID } from "@/lib/gate"

export type AnalyticsStat = { label: string; value: string; delta: string; positive: boolean; hint: string }
export type DayPoint = { day: string; views: number; members: number }
export type Breakdown = { label: string; value: number }
export type RankRow = { id: number; title: string; members: number; color: string }

export type Analytics = {
  stats: AnalyticsStat[]
  daily: DayPoint[]
  hasActivity: boolean
  breakdown: Breakdown[]
  ranking: RankRow[]
}

const palette = [
  "oklch(0.62 0.13 233)",
  "oklch(0.68 0.13 160)",
  "oklch(0.75 0.13 85)",
  "oklch(0.65 0.18 25)",
  "oklch(0.72 0.12 200)",
]

function fmt(n: number) {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}w`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return `${n}`
}

export async function getAnalytics(): Promise<Analytics> {
  const userId = OWNER_ID
  const now = Date.now()
  const weekAgo = new Date(now - 7 * 864e5)
  const twoWeeksAgo = new Date(now - 14 * 864e5)

  const [chatRows, postRows, recentEvents, prevEvents] = await Promise.all([
    db.select().from(chats).where(eq(chats.userId, userId)),
    db.select().from(posts).where(eq(posts.userId, userId)),
    db.select().from(events).where(and(eq(events.userId, userId), gte(events.createdAt, weekAgo))),
    db
      .select()
      .from(events)
      .where(and(eq(events.userId, userId), gte(events.createdAt, twoWeeksAgo))),
  ])

  const totalMembers = chatRows.reduce((sum, c) => sum + (c.memberCount ?? 0), 0)
  const publishedCount = postRows.filter((p) => p.status === "sent").length
  const scheduledCount = postRows.filter((p) => p.status === "scheduled").length

  // Automation triggers: welcome + keyword events
  const isTrigger = (k: string) => k === "welcome" || k === "keyword"
  const triggers7d = recentEvents.filter((e) => isTrigger(e.kind)).length
  const triggersPrev7d =
    prevEvents.filter((e) => isTrigger(e.kind) && new Date(e.createdAt) < weekAgo).length
  const triggerDelta =
    triggersPrev7d === 0
      ? triggers7d > 0
        ? "+100%"
        : "0%"
      : `${triggers7d - triggersPrev7d >= 0 ? "+" : ""}${Math.round(((triggers7d - triggersPrev7d) / triggersPrev7d) * 100)}%`

  const stats: AnalyticsStat[] = [
    { label: "绑定频道/群", value: String(chatRows.length), delta: "", positive: true, hint: "已连接会话" },
    { label: "总成员数", value: fmt(totalMembers), delta: "", positive: true, hint: "各会话成员合计" },
    { label: "已发布内容", value: String(publishedCount), delta: "", positive: true, hint: `${scheduledCount} 条待发布` },
    {
      label: "自动化触发",
      value: String(triggers7d),
      delta: triggerDelta,
      positive: triggers7d >= triggersPrev7d,
      hint: "近 7 天",
    },
  ]

  // Daily activity for the last 7 days
  const labels = ["日", "一", "二", "三", "四", "五", "六"]
  const daily: DayPoint[] = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now - (6 - i) * 864e5)
    d.setHours(0, 0, 0, 0)
    const next = new Date(d.getTime() + 864e5)
    const inDay = recentEvents.filter((e) => {
      const t = new Date(e.createdAt).getTime()
      return t >= d.getTime() && t < next.getTime()
    })
    return {
      day: `周${labels[d.getDay()]}`,
      views: inDay.filter((e) => isTrigger(e.kind)).length,
      members: inDay.filter((e) => e.kind === "publish").length,
    }
  })

  const hasActivity = recentEvents.length > 0

  // Event kind breakdown (all-time within fetched window)
  const kindMap: Record<string, string> = {
    welcome: "欢迎语",
    keyword: "关键词回复",
    publish: "内容发布",
    bot_added: "机器人接入",
    moderation: "成员管理",
    error: "错误",
  }
  const counts: Record<string, number> = {}
  for (const e of prevEvents) counts[e.kind] = (counts[e.kind] ?? 0) + 1
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const breakdown: Breakdown[] = Object.entries(counts)
    .map(([k, v]) => ({ label: kindMap[k] ?? k, value: total ? Math.round((v / total) * 100) : 0 }))
    .sort((a, b) => b.value - a.value)

  const ranking: RankRow[] = chatRows
    .map((c, i) => ({
      id: c.id,
      title: c.title ?? (c.username ? `@${c.username}` : `会话 ${c.chatId}`),
      members: c.memberCount ?? 0,
      color: palette[c.id % palette.length],
    }))
    .sort((a, b) => b.members - a.members)

  return { stats, daily, hasActivity, breakdown, ranking }
}
