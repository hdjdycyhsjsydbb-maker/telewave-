import { CalendarClient, type CalendarChat, type CalendarPost } from "@/components/calendar/calendar-client"
import { getChatsForUser } from "@/app/actions/bots"
import { getPosts } from "@/app/actions/posts"
import { getScheduledDrafts } from "@/app/actions/pipeline"
import { getCardQueue } from "@/app/actions/cards"

// Map an AI draft's lifecycle status onto the calendar's status vocabulary.
function draftStatus(s: string): string {
  if (s === "published") return "sent"
  if (s === "failed") return "failed"
  return "scheduled" // planned | generating | ready
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ when?: string }>
}) {
  const { when } = await searchParams
  const [chatRows, postRows, draftRows, cardQueue] = await Promise.all([
    getChatsForUser(),
    getPosts(),
    getScheduledDrafts(),
    getCardQueue(),
  ])

  const chats: CalendarChat[] = chatRows.map((c) => ({
    id: c.id,
    botId: c.botId,
    chatId: c.chatId,
    title: c.title,
    username: c.username,
  }))

  const manualPosts: CalendarPost[] = postRows.map((p) => ({
    id: p.id,
    source: "manual",
    chatId: p.chatId,
    chatTitle: p.chatTitle,
    content: p.content,
    imageUrls: p.imageUrls,
    scheduledAt: p.scheduledAt ? new Date(p.scheduledAt).toISOString() : null,
    status: p.status,
    sentAt: p.sentAt ? new Date(p.sentAt).toISOString() : null,
  }))

  // AI-employee drafts that have been laid out on the calendar.
  const aiPosts: CalendarPost[] = draftRows.map((d) => ({
    id: d.id,
    source: "ai",
    kind: d.kind,
    chatId: d.chatId ?? 0,
    chatTitle: d.chatTitle ?? `${d.agentName}（AI 员工）`,
    content: d.content ?? d.topic ?? "（待生成内容）",
    imageUrls: d.imageUrls,
    scheduledAt: d.scheduledAt ? new Date(d.scheduledAt).toISOString() : null,
    status: draftStatus(d.status),
    sentAt: d.publishedAt ? new Date(d.publishedAt).toISOString() : null,
  }))

  const cardPosts: CalendarPost[] = cardQueue.rows.map((row) => ({
    id: row.id,
    source: "card",
    chatId: row.chatId,
    chatTitle: row.chatTitle ?? row.name ?? "角色卡",
    content: row.content ?? row.rawText,
    imageUrls: null,
    scheduledAt: new Date(row.scheduledAt).toISOString(),
    status: row.status === "ready" || row.status === "sending" ? "scheduled" : row.status,
    sentAt: row.sentAt ? new Date(row.sentAt).toISOString() : null,
  }))

  return <CalendarClient chats={chats} posts={[...manualPosts, ...aiPosts, ...cardPosts]} startTomorrow={when === "tomorrow"} />
}
