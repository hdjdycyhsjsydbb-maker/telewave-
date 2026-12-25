"use server"

import { and, desc, eq, gte, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { chats, posts, events } from "@/lib/db/schema"
import { getCardQueue } from "@/app/actions/cards"
import { OWNER_ID } from "@/lib/gate"

const PALETTE = [
  "oklch(0.62 0.13 233)",
  "oklch(0.68 0.13 160)",
  "oklch(0.75 0.13 85)",
  "oklch(0.65 0.18 25)",
  "oklch(0.72 0.12 200)",
]

const DAY_LABELS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"]

export async function getOverview() {
  const userId = OWNER_ID

  const chatRows = await db
    .select()
    .from(chats)
    .where(eq(chats.userId, userId))
    .orderBy(desc(chats.memberCount))

  const totalMembers = chatRows.reduce((sum, c) => sum + (c.memberCount ?? 0), 0)
  const channelCount = chatRows.filter((c) => c.type === "channel").length
  const groupCount = chatRows.filter((c) => c.type !== "channel").length

  // Upcoming scheduled posts (soonest first).
  const [upcoming, cardQueue] = await Promise.all([
    db
      .select()
      .from(posts)
      .where(and(eq(posts.userId, userId), eq(posts.status, "scheduled")))
      .orderBy(posts.scheduledAt)
      .limit(8),
    getCardQueue(),
  ])

  // Recently sent posts.
  const recent = await db
    .select()
    .from(posts)
    .where(and(eq(posts.userId, userId), eq(posts.status, "sent")))
    .orderBy(desc(posts.sentAt))
    .limit(5)

  const [{ count: publishedCount } = { count: 0 }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(posts)
    .where(and(eq(posts.userId, userId), eq(posts.status, "sent")))

  // Activity for the last 7 days (published posts + automation events per day).
  const since = new Date()
  since.setDate(since.getDate() - 6)
  since.setHours(0, 0, 0, 0)

  const evRows = await db
    .select({ createdAt: events.createdAt })
    .from(events)
    .where(and(eq(events.userId, userId), gte(events.createdAt, since)))

  const [{ count: eventCount } = { count: 0 }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(events)
    .where(eq(events.userId, userId))

  const buckets = new Map<string, number>()
  for (let i = 0; i < 7; i++) {
    const d = new Date(since)
    d.setDate(since.getDate() + i)
    buckets.set(d.toDateString(), 0)
  }
  for (const ev of evRows) {
    const key = new Date(ev.createdAt).toDateString()
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1)
  }
  const weekly = Array.from(buckets.entries()).map(([key, count]) => ({
    day: DAY_LABELS[new Date(key).getDay()],
    views: count,
    members: 0,
  }))

  return {
    hasChats: chatRows.length > 0,
    stats: { totalMembers, channelCount, groupCount, publishedCount, eventCount },
    entities: chatRows.map((c, i) => ({
      id: c.id,
      name: c.title ?? "未命名",
      handle: c.username ? `@${c.username}` : String(c.chatId),
      type: (c.type === "channel" ? "channel" : "group") as "channel" | "group",
      members: c.memberCount ?? 0,
      color: PALETTE[i % PALETTE.length],
    })),
    upcoming: [
      ...upcoming.map((p) => ({
        id: `post-${p.id}`,
        source: "post" as const,
        recordId: p.id,
        at: p.scheduledAt ? new Date(p.scheduledAt).getTime() : Number.MAX_SAFE_INTEGER,
        entity: p.chatTitle ?? String(p.chatId),
        content: p.content,
        time: p.scheduledAt ? new Date(p.scheduledAt).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "待定",
      })),
      ...cardQueue.rows
        .filter((p) => p.status === "ready" || p.status === "sending")
        .map((p) => ({
          id: `card-${p.id}`,
          source: "card" as const,
          recordId: p.id,
          at: new Date(p.scheduledAt).getTime(),
          entity: p.chatTitle ?? "频道",
          content: p.name ? `${p.name} ${p.content ?? ""}`.trim() : p.content ?? "",
          time: new Date(p.scheduledAt).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }),
        })),
    ]
      .sort((a, b) => a.at - b.at)
      .slice(0, 8)
      .map(({ at: _at, ...item }) => item),
    recent: recent.map((p) => ({
      id: p.id,
      entity: p.chatTitle ?? String(p.chatId),
      content: p.content,
      time: p.sentAt ? new Date(p.sentAt).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "",
      views: p.views ?? 0,
    })),
    weekly,
  }
}
