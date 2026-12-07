import { PageHeader } from "@/components/dashboard/shell"
import { CardsClient } from "@/components/cards/cards-client"
import { getCardQueue } from "@/app/actions/cards"
import { getChatsForUser } from "@/app/actions/bots"

export default async function CardsPage() {
  const [{ rows, inviteLinks }, chats] = await Promise.all([getCardQueue(), getChatsForUser()])

  return (
    <>
      <PageHeader
        title="角色卡排期"
        description="先把角色卡原文和邀请链接放进来。发出去之前会改成频道列表里能停住滑动的帖子，并按北京时间排队。"
      />
      <CardsClient
        inviteLinks={inviteLinks}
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
          chatTitle: row.chatTitle,
          scheduledAt: row.scheduledAt.toISOString(),
          status: row.status,
          error: row.error,
        }))}
      />
    </>
  )
}
