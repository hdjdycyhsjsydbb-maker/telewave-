"use server"

import { and, asc, desc, eq, ne, sql } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { generateText } from "ai"
import { db } from "@/lib/db"
import { agents, drafts, bots, chats, channelPosts } from "@/lib/db/schema"
import { OWNER_ID } from "@/lib/gate"
import { atlas, TEXT_MODEL, extractJson } from "@/lib/ai"

const ALLOWED_TONES = ["专业友好", "轻松活泼", "权威严谨", "幽默风趣", "温暖亲和", "简洁犀利"]

async function getUserId() {
  return OWNER_ID
}

export async function getAgent() {
  const userId = await getUserId()
  const rows = await db.select().from(agents).where(eq(agents.userId, userId)).limit(1)
  return rows[0] ?? null
}

/** All AI employees for the owner, oldest first (stable list order). */
export async function getAgents() {
  const userId = await getUserId()
  return db.select().from(agents).where(eq(agents.userId, userId)).orderBy(asc(agents.id))
}

export async function getTargets() {
  const userId = await getUserId()
  const rows = await db
    .select({
      chatId: chats.chatId,
      title: chats.title,
      username: chats.username,
      type: chats.type,
      botId: chats.botId,
    })
    .from(chats)
    .where(eq(chats.userId, userId))
    .orderBy(desc(chats.createdAt))
  return rows
}

export type AgentInput = {
  name: string
  persona: string
  topics: string
  modes: string[]
  postsPerDay: number
  activeFrom: number
  activeTo: number
  chatId: number | null
  autopilot: boolean
  useChannelStyle: boolean
  maxImages: number
  promoLinks: string
  promoRatio: number
  imageStyle: string
  language: string
}

export async function saveAgent(input: AgentInput, id?: number) {
  const userId = await getUserId()
  if (!input.name.trim() || !input.persona.trim()) {
    return { ok: false as const, error: "请填写名称和人设" }
  }

  // Enforce one-employee-per-channel: a channel can only be bound to a single
  // agent. Reject if another agent already owns this channel.
  if (input.chatId != null) {
    const conflict = (
      await db
        .select({ id: agents.id, name: agents.name })
        .from(agents)
        .where(
          and(
            eq(agents.userId, userId),
            eq(agents.chatId, input.chatId),
            id ? ne(agents.id, id) : sql`true`,
          ),
        )
        .limit(1)
    )[0]
    if (conflict) {
      return { ok: false as const, error: `该频道已绑定给员工「${conflict.name}」，一个频道只能由一个员工负责。` }
    }
  }

  // Resolve the target chat + bot for publishing.
  let botId: number | null = null
  let chatTitle: string | null = null
  if (input.chatId != null) {
    const target = await db
      .select()
      .from(chats)
      .where(and(eq(chats.userId, userId), eq(chats.chatId, input.chatId)))
      .limit(1)
    if (target[0]) {
      botId = target[0].botId
      chatTitle = target[0].title
    }
  }

  const values = {
    userId,
    name: input.name.trim(),
    persona: input.persona.trim(),
    // tone is deprecated (removed from the UI); keep a neutral default so the
    // NOT NULL column stays satisfied without influencing generation.
    tone: "自然",
    topics: input.topics.trim() || null,
    modes: input.modes.join(",") || "text",
    postsPerDay: input.postsPerDay,
    activeFrom: input.activeFrom,
    activeTo: input.activeTo,
    chatId: input.chatId,
    botId,
    chatTitle,
    autopilot: input.autopilot,
    useChannelStyle: input.useChannelStyle,
    maxImages: Math.max(1, Math.min(3, input.maxImages || 3)),
    promoLinks: input.promoLinks.trim() || null,
    promoRatio: Math.max(0, Math.min(100, input.promoRatio ?? 25)),
    imageStyle: input.imageStyle?.trim() || null,
    language: input.language,
  }

  if (id != null) {
    // Update only if the agent belongs to this owner.
    await db.update(agents).set(values).where(and(eq(agents.id, id), eq(agents.userId, userId)))
    revalidatePath("/agent")
    revalidatePath("/calendar")
    return { ok: true as const, id }
  }
  const inserted = await db.insert(agents).values(values).returning({ id: agents.id })
  revalidatePath("/agent")
  revalidatePath("/calendar")
  return { ok: true as const, id: inserted[0]?.id }
}

/** Delete an AI employee and all of its drafts (scoped to the owner). */
export async function deleteAgent(id: number) {
  const userId = await getUserId()
  await db.delete(drafts).where(and(eq(drafts.userId, userId), eq(drafts.agentId, id)))
  await db.delete(agents).where(and(eq(agents.id, id), eq(agents.userId, userId)))
  revalidatePath("/agent")
  revalidatePath("/calendar")
  return { ok: true as const }
}

export async function setAutopilot(agentId: number, enabled: boolean) {
  const userId = await getUserId()
  await db.update(agents).set({ autopilot: enabled }).where(and(eq(agents.id, agentId), eq(agents.userId, userId)))
  revalidatePath("/agent")
  return { ok: true as const }
}

/** How much channel content has been captured, grouped by chat. Drives the
 * "analyze channel" UI (which chats have enough material to analyze). */
export async function getContentStats() {
  const userId = await getUserId()
  const rows = await db
    .select({
      chatId: channelPosts.chatId,
      chatTitle: channelPosts.chatTitle,
      count: sql<number>`count(*)::int`,
    })
    .from(channelPosts)
    .where(eq(channelPosts.userId, userId))
    .groupBy(channelPosts.chatId, channelPosts.chatTitle)
    .orderBy(desc(sql`count(*)`))
  return rows
}

/**
 * Manually import historical posts into a channel's corpus. Telegram bots can't
 * read messages from before they joined, so this lets the user paste/upload the
 * channel's existing posts to seed the style reference and analysis.
 */
export async function importChannelPosts(chatId: number, texts: string[]) {
  const userId = await getUserId()
  const clean = texts.map((t) => t.trim()).filter((t) => t.length > 0)
  if (clean.length === 0) return { ok: false as const, error: "没有可导入的内容" }

  // Resolve the owning chat + bot so the imported posts attach to the channel.
  const target = (
    await db
      .select()
      .from(chats)
      .where(and(eq(chats.userId, userId), eq(chats.chatId, chatId)))
      .limit(1)
  )[0]
  if (!target) return { ok: false as const, error: "请选择一个已绑定的频道 / 群" }

  await db.insert(channelPosts).values(
    clean.map((content) => ({
      userId,
      botId: target.botId,
      chatId: target.chatId,
      chatTitle: target.title,
      content: content.slice(0, 4000),
      source: "manual" as const,
    })),
  )
  revalidatePath("/agent")
  return { ok: true as const, count: clean.length }
}

/** List collected posts (imported + auto-captured) for display/management. */
export async function getChannelPosts() {
  const userId = await getUserId()
  const rows = await db
    .select({
      id: channelPosts.id,
      chatId: channelPosts.chatId,
      content: channelPosts.content,
      source: channelPosts.source,
      createdAt: channelPosts.createdAt,
    })
    .from(channelPosts)
    .where(eq(channelPosts.userId, userId))
    .orderBy(desc(channelPosts.createdAt))
    .limit(300)
  return rows
}

/** Delete a single collected post by id (scoped to the owner). */
export async function deleteChannelPost(id: number) {
  const userId = await getUserId()
  await db.delete(channelPosts).where(and(eq(channelPosts.userId, userId), eq(channelPosts.id, id)))
  revalidatePath("/agent")
  return { ok: true as const }
}

export type ChannelAnalysis = {
  persona: string
  tone: string
  topics: string
  summary: string
  sampleCount: number
}

/**
 * Analyze recently captured channel/group content and reverse-engineer a
 * suggested AI-employee setup (persona, tone, topics). Returns suggestions the
 * user can review and apply to the setup form.
 */
export async function analyzeChannel(chatId: number | null): Promise<
  { ok: true; analysis: ChannelAnalysis } | { ok: false; error: string }
> {
  const userId = await getUserId()

  const where = chatId != null
    ? and(eq(channelPosts.userId, userId), eq(channelPosts.chatId, chatId))
    : eq(channelPosts.userId, userId)

  const posts = await db
    .select({ content: channelPosts.content, title: channelPosts.chatTitle })
    .from(channelPosts)
    .where(where)
    .orderBy(desc(channelPosts.postedAt))
    .limit(60)

  if (posts.length < 3) {
    return {
      ok: false,
      error:
        "捕获到的频道内容还太少（至少需要 3 条）。请确保机器人已作为管理员加入频道，之后在频道里发几条帖子，系统会自动收集后再来分析。",
    }
  }

  const chatTitle = posts.find((p) => p.title)?.title ?? "该频道"
  const corpus = posts
    .map((p, i) => `${i + 1}. ${p.content.replace(/\s+/g, " ").slice(0, 300)}`)
    .join("\n")

  try {
    const { text } = await generateText({
      model: atlas(TEXT_MODEL),
      prompt: `你是一个资深社媒运营分析师。下面是频道「${chatTitle}」最近的 ${posts.length} 条真实帖子内容。请分析其定位、受众、内容方向和语气风格，反向总结出一份可直接用于「AI 内容运营员工」的设定。

帖子样本：
${corpus}

请只返回如下 JSON（不要额外说明）：
{
  "persona": "一段完整的人设与职责设定，说明这个账号是谁、面向什么受众、内容方向、目标与风格，可直接作为 AI 员工的人设，150-300字",
  "tone": "从这些选项里选最贴切的一个：${ALLOWED_TONES.join("、")}",
  "topics": "3-6 个高频/核心主题，用中文逗号分隔",
  "summary": "一句话总结这个频道的内容特征（50字内）"
}`,
    })

    const parsed = extractJson<{ persona?: string; tone?: string; topics?: string; summary?: string }>(text)
    if (!parsed?.persona) {
      return { ok: false, error: "分析失败：AI 未能返回有效结果，请稍后重试。" }
    }

    const tone = ALLOWED_TONES.includes(parsed.tone ?? "") ? (parsed.tone as string) : "专业友好"
    return {
      ok: true,
      analysis: {
        persona: parsed.persona.trim(),
        tone,
        topics: (parsed.topics ?? "").trim(),
        summary: (parsed.summary ?? "").trim(),
        sampleCount: posts.length,
      },
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "分析失败"
    if (/quota|credit|billing|insufficient|payment/i.test(msg)) {
      return { ok: false, error: "AI 额度不足，请在账户中为 AI 服务充值后重试。" }
    }
    return { ok: false, error: "分析失败，请稍后重试。" }
  }
}
