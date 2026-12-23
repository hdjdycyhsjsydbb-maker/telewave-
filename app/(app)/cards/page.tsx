export const maxDuration = 300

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
        description="一次贴很多张。每条帖子可以带一张图或一段视频。图片按你写的提示词生成，发出时和帖子一起发到频道。"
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
          mediaPath: row.mediaPath,
          mediaKind: row.mediaKind,
          chatTitle: row.chatTitle,
          scheduledAt: row.scheduledAt.toISOString(),
          status: row.status,
          error: row.error,
        }))}
      />
    </>
  )
}
