import { PageHeader } from "@/components/dashboard/shell"
import { ChannelsClient } from "@/components/channels/channels-client"
import { MembersManager } from "@/components/channels/members-manager"
import { getBots, getChatsForUser } from "@/app/actions/bots"

export default async function ChannelsPage() {
  const [bots, chats] = await Promise.all([getBots(), getChatsForUser()])

  return (
    <div>
      <PageHeader
        title="频道与群组"
        description="连接你的 Telegram 机器人，绑定要运营的频道与群组。"
      />
      <ChannelsClient
        bots={bots.map((b) => ({
          id: b.id,
          username: b.username,
          displayName: b.displayName,
          webhookActive: b.webhookActive,
        }))}
        chats={chats.map((c) => ({
          id: c.id,
          botId: c.botId,
          chatId: c.chatId,
          type: c.type,
          title: c.title,
          username: c.username,
          memberCount: c.memberCount,
        }))}
      />
      <div className="mt-6">
        <MembersManager
          chats={chats.map((c) => ({
            id: c.id,
            title: c.title,
            username: c.username,
            chatId: c.chatId,
          }))}
        />
      </div>
    </div>
  )
}
