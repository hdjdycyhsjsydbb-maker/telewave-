import { PageHeader } from "@/components/dashboard/shell"
import { AgentClient } from "@/components/agent/agent-client"
import { getAgent, getTargets, getContentStats } from "@/app/actions/agent"
import { getDrafts } from "@/app/actions/pipeline"

export const dynamic = "force-dynamic"

export default async function AgentPage() {
  const [agent, targets, drafts, contentStats] = await Promise.all([
    getAgent(),
    getTargets(),
    getDrafts(),
    getContentStats(),
  ])

  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader
        title="AI 员工"
        description="给它一个人设，它会自动规划选题、生成文案配图，并发布到你的频道。"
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
          mode: d.mode,
          content: d.content,
          imageUrl: d.imageUrl,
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
      />
    </div>
  )
}
