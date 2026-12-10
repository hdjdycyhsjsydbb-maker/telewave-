import { CalendarClient, type CalendarChat, type CalendarPost } from "@/components/calendar/calendar-client"
import { getChatsForUser } from "@/app/actions/bots"
import { getPosts } from "@/app/actions/posts"
import { getScheduledDrafts } from "@/app/actions/pipeline"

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
  const [chatRows, postRows, draftRows] = await Promise.all([
    getChatsForUser(),
    getPosts(),
    getScheduledDrafts(),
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

  return <CalendarClient chats={chats} posts={[...manualPosts, ...aiPosts]} startTomorrow={when === "tomorrow"} />
}
