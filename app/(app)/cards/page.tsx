import { PageHeader } from "@/components/dashboard/shell"
import { CardsClient } from "@/components/cards/cards-client"
import { getCardQueue } from "@/app/actions/cards"
import { getChatsForUser } from "@/app/actions/bots"

export default async function CardsPage() {
  const [{ rows }, chats] = await Promise.all([getCardQueue(), getChatsForUser()])

  return (
    <>
      <PageHeader
        title="角色卡排期"
        description="贴入复制的角色卡，先看优化预览，确认后再加入排期。打开卡片用每张卡自己的链接，启动酒馆用固定链接。"
      />
      <CardsClient
        chats={chats.map((chat) => ({
          id: chat.id,
          botId: chat.botId,
          chatId: chat.chatId,
          title: chat.title,
          username: chat.username,
        }))}
        posts={rows.map((row) => ({
          id: row.id,
          name: row.name,
          rawText: row.rawText,
          content: row.content,
          inviteLinks: row.inviteLinks,
          chatTitle: row.chatTitle,
          scheduledAt: row.scheduledAt.toISOString(),
          status: row.status,
          error: row.error,
        }))}
      />
    </>
  )
}
