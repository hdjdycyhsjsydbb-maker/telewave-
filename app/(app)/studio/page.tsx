import { StudioClient, type StudioChat } from "@/components/studio/studio-client"
import { getChatsForUser } from "@/app/actions/bots"

export default async function StudioPage() {
  const rows = await getChatsForUser()
  const chats: StudioChat[] = rows.map((c) => ({
    id: c.id,
    botId: c.botId,
    chatId: c.chatId,
    title: c.title,
    username: c.username,
    type: c.type,
  }))
  return <StudioClient chats={chats} />
}
