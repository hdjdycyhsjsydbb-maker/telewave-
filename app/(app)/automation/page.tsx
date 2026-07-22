import { PageHeader } from "@/components/dashboard/shell"
import { AutomationClient } from "@/components/automation/automation-client"
import { getBots, getChatsForUser } from "@/app/actions/bots"
import { getRules } from "@/app/actions/rules"

export default async function AutomationPage() {
  const [bots, chats, rules] = await Promise.all([getBots(), getChatsForUser(), getRules()])

  return (
    <div>
      <PageHeader
        title="群自动化"
        description="配置欢迎语和关键词自动回复，机器人会通过 Webhook 实时响应群消息。"
      />
      <AutomationClient
        bots={bots.map((b) => ({ id: b.id, username: b.username }))}
        chats={chats.map((c) => ({ id: c.id, botId: c.botId, chatId: c.chatId, title: c.title }))}
        rules={rules.map((r) => ({
          id: r.id,
          botId: r.botId,
          chatId: r.chatId,
          kind: r.kind,
          keyword: r.keyword,
          matchType: r.matchType,
          reply: r.reply,
          enabled: r.enabled,
          triggerCount: r.triggerCount,
        }))}
      />
    </div>
  )
}
