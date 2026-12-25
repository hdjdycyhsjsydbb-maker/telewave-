import { PageHeader } from "@/components/dashboard/shell"
import { AgentClient } from "@/components/agent/agent-client"
import { getAgent, getTargets, getContentStats, getChannelPosts } from "@/app/actions/agent"
import { getDrafts } from "@/app/actions/pipeline"
import { getBots, getChatsForUser } from "@/app/actions/bots"
import { getRules } from "@/app/actions/rules"
import { getCardQueue } from "@/app/actions/cards"

export const dynamic = "force-dynamic"

export default async function AgentPage() {
  const [agent, targets, drafts, contentStats, bots, chats, rules, posts, cardQueue] = await Promise.all([
    getAgent(),
    getTargets(),
    getDrafts(),
    getContentStats(),
    getBots(),
    getChatsForUser(),
    getRules(),
    getChannelPosts(),
    getCardQueue(),
  ])

  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader
        title="AI 员工"
        description="你上传角色卡文件夹，AI 员工改写成 Telegram 文案，并按排期发出。它不会自己写新帖。"
      />
      <AgentClient
        agent={
          agent
            ? {
                id: agent.id,
                name: agent.name,
                persona: agent.persona,
                tone: agent.tone,
                topics: agent.topics,
                modes: agent.modes,
                postsPerDay: agent.postsPerDay,
                activeFrom: agent.activeFrom,
                activeTo: agent.activeTo,
                chatId: agent.chatId,
                autopilot: agent.autopilot,
                useChannelStyle: agent.useChannelStyle,
                maxImages: agent.maxImages,
                promoLinks: agent.promoLinks,
                promoRatio: agent.promoRatio,
                language: agent.language,
                chatTitle: agent.chatTitle,
                lastRunAt: agent.lastRunAt,
              }
            : null
        }
        targets={targets.map((t) => ({
          chatId: t.chatId,
          title: t.title,
          username: t.username,
          type: t.type,
        }))}
        drafts={drafts.map((d) => ({
          id: d.id,
          topic: d.topic,
          kind: d.kind,
          mode: d.mode,
          content: d.content,
          imageUrl: d.imageUrl,
          imageUrls: d.imageUrls,
          status: d.status,
          error: d.error,
          publishedAt: d.publishedAt,
          createdAt: d.createdAt,
        }))}
        contentStats={contentStats.map((c) => ({
          chatId: c.chatId,
          chatTitle: c.chatTitle,
          count: c.count,
        }))}
        posts={posts.map((p) => ({
          id: p.id,
          chatId: p.chatId,
          content: p.content,
          source: p.source,
        }))}
        bots={bots.map((b) => ({ id: b.id, username: b.username }))}
        chats={chats.map((c) => ({ id: c.id, botId: c.botId, chatId: c.chatId, title: c.title }))}
        cardChats={chats.map((c) => ({
          id: c.id,
          botId: c.botId,
          chatId: c.chatId,
          title: c.title,
          username: c.username,
        }))}
        cardPosts={cardQueue.rows.map((row) => ({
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
