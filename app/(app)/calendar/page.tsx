import { CalendarClient, type CalendarChat, type CalendarPost } from "@/components/calendar/calendar-client"
import { getChatsForUser } from "@/app/actions/bots"
import { getPosts } from "@/app/actions/posts"

export default async function CalendarPage() {
  const [chatRows, postRows] = await Promise.all([getChatsForUser(), getPosts()])

  const chats: CalendarChat[] = chatRows.map((c) => ({
    id: c.id,
    botId: c.botId,
    chatId: c.chatId,
    title: c.title,
    username: c.username,
  }))

  const posts: CalendarPost[] = postRows.map((p) => ({
    id: p.id,
    chatId: p.chatId,
    chatTitle: p.chatTitle,
    content: p.content,
    imageUrls: p.imageUrls,
    scheduledAt: p.scheduledAt ? new Date(p.scheduledAt).toISOString() : null,
    status: p.status,
    sentAt: p.sentAt ? new Date(p.sentAt).toISOString() : null,
  }))

  return <CalendarClient chats={chats} posts={posts} />
}
