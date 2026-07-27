"use server"

import { and, asc, desc, eq, inArray, isNotNull, lte } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db } from "@/lib/db"
import { agents, drafts, bots, events, channelPosts } from "@/lib/db/schema"
import { OWNER_ID } from "@/lib/gate"
import { hasAtlasKey } from "@/lib/ai"
import { get } from "@vercel/blob"
import { planTopics, generateCaption, generatePostImages, type AgentContext } from "@/lib/generate"
import { sendMessage, sendPhotoBytes, sendMediaGroupBytes } from "@/lib/telegram"

/** Parse the stored newline-separated promo links into a clean list. */
function parsePromoLinks(raw: string | null): string[] {
  if (!raw) return []
  return raw
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => /^https?:\/\//i.test(s) || s.startsWith("t.me/") || s.startsWith("@"))
}

/** Decide, per post, whether to attach a promo link (~45% of posts) and which. */
function pickPromoLink(raw: string | null): string | null {
  const links = parsePromoLinks(raw)
  if (links.length === 0) return null
  if (Math.random() > 0.45) return null
  return links[Math.floor(Math.random() * links.length)]
}

async function getUserId() {
  return OWNER_ID
}

// Modes that require an image asset.
const NEEDS_IMAGE = new Set(["text_image", "image_video"])
// Video isn't supported by the current provider; these modes degrade gracefully.
const NEEDS_VIDEO = new Set(["text_video", "image_video"])

/** Fetch real channel posts to use as a style reference, when enabled. */
async function getStyleSamples(userId: string, a: typeof agents.$inferSelect): Promise<string[]> {
  if (!a.useChannelStyle || a.chatId == null) return []
  const rows = await db
    .select({ content: channelPosts.content })
    .from(channelPosts)
    .where(and(eq(channelPosts.userId, userId), eq(channelPosts.chatId, a.chatId)))
    .orderBy(desc(channelPosts.postedAt))
    .limit(20)
  return rows.map((r) => r.content).filter(Boolean)
}

function ctx(a: typeof agents.$inferSelect, samples: string[] = []): AgentContext {
  return {
    name: a.name,
    persona: a.persona,
    topics: a.topics,
    language: a.language,
    imageStyle: a.imageStyle,
    samples,
  }
}

function pickMode(modesCsv: string, seed: number): string {
  const modes = modesCsv.split(",").map((m) => m.trim()).filter(Boolean)
  if (modes.length === 0) return "text"
  return modes[seed % modes.length]
}

async function log(userId: string, kind: string, detail: string) {
  await db.insert(events).values({ userId, kind, detail })
}

/**
 * Build future publish times, spreading `count` posts across upcoming days at
 * `postsPerDay` evenly-spaced slots inside the agent's active window. Times are
 * in server (UTC) hours, consistent with runAgentOnce's active-window check.
 */
function planSchedule(
  count: number,
  postsPerDay: number,
  activeFrom: number,
  activeTo: number,
  after: Date,
): Date[] {
  const perDay = Math.max(1, postsPerDay)
  const span = activeTo > activeFrom ? activeTo - activeFrom : 24 - activeFrom + activeTo
  // Evenly spaced hours within the window (excluding the exact edges).
  const hours: number[] = []
  for (let i = 0; i < perDay; i++) {
    const frac = (i + 1) / (perDay + 1)
    hours.push((activeFrom + frac * span) % 24)
  }
  const out: Date[] = []
  let dayOffset = 0
  while (out.length < count && dayOffset < 120) {
    const base = new Date(after)
    base.setHours(0, 0, 0, 0)
    base.setDate(base.getDate() + dayOffset)
    for (const h of hours) {
      const slot = new Date(base)
      const hh = Math.floor(h)
      slot.setHours(hh, Math.round((h - hh) * 60), 0, 0)
      if (slot.getTime() <= after.getTime()) continue // skip past/duplicate slots
      out.push(slot)
      if (out.length >= count) break
    }
    dayOffset++
  }
  return out
}

/** Recent topics for one agent (most recent first) so the planner avoids
 * repeats within that channel. */
async function recentTopics(userId: string, agentId: number, limit = 40): Promise<string[]> {
  const rows = await db
    .select({ topic: drafts.topic })
    .from(drafts)
    .where(and(eq(drafts.userId, userId), eq(drafts.agentId, agentId), isNotNull(drafts.topic)))
    .orderBy(desc(drafts.createdAt))
    .limit(limit)
  return rows.map((r) => r.topic).filter((t): t is string => !!t && t.trim().length > 0)
}

/** Plan a batch of topics into 'planned' drafts for a specific agent. */
export async function planBatch(agentId: number, count?: number) {
  const userId = await getUserId()
  const agent = (await db.select().from(agents).where(and(eq(agents.id, agentId), eq(agents.userId, userId))).limit(1))[0]
  if (!agent) return { ok: false as const, error: "请先创建 AI 员工" }
  if (!hasAtlasKey()) return { ok: false as const, error: "AI 未配置：缺少 ATLASCLOUD_API_KEY" }

  const n = count ?? agent.postsPerDay
  try {
    const samples = await getStyleSamples(userId, agent)
    // Avoid repeating recent topics so each run brings fresh angles.
    const avoid = await recentTopics(userId, agent.id, 40)
    // How many of this batch should be promotional. Only weave promo when the
    // agent actually has links configured; otherwise plan pure content.
    const hasLinks = !!agent.promoLinks && agent.promoLinks.trim().length > 0
    const promoCount = hasLinks ? Math.round((n * (agent.promoRatio ?? 25)) / 100) : 0
    const topics = await planTopics(ctx(agent, samples), n, avoid, promoCount)
    if (topics.length === 0) return { ok: false as const, error: "未能生成选题，请重试" }

    // Lay the batch out on future slots, continuing after the last already
    // scheduled (unpublished) draft so batches don't overlap.
    const now = new Date()
    const lastScheduled = (
      await db
        .select({ s: drafts.scheduledAt })
        .from(drafts)
        .where(and(eq(drafts.userId, userId), eq(drafts.agentId, agent.id), isNotNull(drafts.scheduledAt), inArray(drafts.status, ["planned", "ready", "generating"])))
        .orderBy(desc(drafts.scheduledAt))
        .limit(1)
    )[0]?.s
    const after = lastScheduled && lastScheduled.getTime() > now.getTime() ? lastScheduled : now
    const times = planSchedule(topics.length, agent.postsPerDay, agent.activeFrom, agent.activeTo, after)

    let seed = Math.floor(Math.random() * 100)
    await db.insert(drafts).values(
      topics.map((t, i) => ({
        userId,
        agentId: agent.id,
        topic: t.topic,
        kind: t.kind,
        mode: pickMode(agent.modes, seed++),
        scheduledAt: times[i] ?? null,
        status: "planned" as const,
      })),
    )
    const promos = topics.filter((t) => t.kind === "promo").length
    await log(userId, "plan", `规划了 ${topics.length} 条选题（含 ${promos} 条推广）并排入日历`)
    revalidatePath("/agent")
    revalidatePath("/calendar")
    return { ok: true as const, count: topics.length }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { ok: false as const, error: friendlyAiError(msg) }
  }
}

/** Generate content (caption + optional image) for a single draft. */
export async function generateDraft(draftId: number) {
  const userId = await getUserId()
  const row = (
    await db.select().from(drafts).where(and(eq(drafts.id, draftId), eq(drafts.userId, userId))).limit(1)
  )[0]
  if (!row) return { ok: false as const, error: "草稿不存在" }
  const agent = (await db.select().from(agents).where(eq(agents.id, row.agentId)).limit(1))[0]
  if (!agent) return { ok: false as const, error: "AI 员工不存在" }

  await db.update(drafts).set({ status: "generating", error: null }).where(eq(drafts.id, draftId))
  revalidatePath("/agent")

  try {
    const topic = row.topic ?? agent.name
    const samples = await getStyleSamples(userId, agent)
    // Only promotional posts get a link/CTA. Pure content posts never promote.
    const promoLink = row.kind === "promo" ? pickPromoLink(agent.promoLinks) : null
    const content = await generateCaption(ctx(agent, samples), topic, promoLink)
    let images: string[] = []
    const notes: string[] = []
    if (NEEDS_IMAGE.has(row.mode)) {
      const result = await generatePostImages(ctx(agent, samples), topic, agent.maxImages)
      images = result.images
      // The image step was expected to produce images but returned none — make
      // this visible instead of silently shipping a text-only post.
      if (images.length === 0) {
        notes.push(`配图生成失败：${friendlyImageError(result.error)}`)
      }
    }
    if (NEEDS_VIDEO.has(row.mode)) {
      notes.push("视频生成暂未启用（当前 AI 服务不支持），已生成其余内容")
    }
    await db
      .update(drafts)
      .set({
        content,
        imageUrl: images[0] ?? null,
        imageUrls: images.length > 0 ? JSON.stringify(images) : null,
        status: "ready",
        error: notes.length > 0 ? notes.join("；") : null,
      })
      .where(eq(drafts.id, draftId))
    revalidatePath("/agent")
    return { ok: true as const }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    await db.update(drafts).set({ status: "failed", error: friendlyAiError(msg) }).where(eq(drafts.id, draftId))
    revalidatePath("/agent")
    return { ok: false as const, error: friendlyAiError(msg) }
  }
}

/** Publish a ready draft to the agent's target Telegram chat. */
export async function publishDraft(draftId: number) {
  const userId = await getUserId()
  const row = (
    await db.select().from(drafts).where(and(eq(drafts.id, draftId), eq(drafts.userId, userId))).limit(1)
  )[0]
  if (!row) return { ok: false as const, error: "草稿不存在" }
  if (!row.content && !row.imageUrl) return { ok: false as const, error: "草稿还没有内容，请先生成" }

  const agent = (await db.select().from(agents).where(eq(agents.id, row.agentId)).limit(1))[0]
  if (!agent?.botId || agent.chatId == null) {
    return { ok: false as const, error: "请先在设定里选择要发布的目标频道 / 群" }
  }
  const bot = (await db.select().from(bots).where(eq(bots.id, agent.botId)).limit(1))[0]
  if (!bot) return { ok: false as const, error: "机器人不存在，请重新��接" }

  // Resolve all image pathnames (multi-image posts use imageUrls JSON; older
  // single-image drafts fall back to imageUrl).
  let pathnames: string[] = []
  if (row.imageUrls) {
    try {
      const parsed = JSON.parse(row.imageUrls)
      if (Array.isArray(parsed)) pathnames = parsed.filter((p) => typeof p === "string")
    } catch {
      pathnames = []
    }
  }
  if (pathnames.length === 0 && row.imageUrl) pathnames = [row.imageUrl]

  // Fetch bytes for each image from the private Blob store.
  const photos: { bytes: Uint8Array; filename: string }[] = []
  for (const p of pathnames) {
    const blob = await get(p, { access: "private" })
    if (blob) {
      const bytes = new Uint8Array(await new Response(blob.stream).arrayBuffer())
      photos.push({ bytes, filename: p.split("/").pop() || "image.png" })
    }
  }

  let res
  if (photos.length > 1) {
    res = await sendMediaGroupBytes(bot.token, agent.chatId, photos, row.content ?? undefined)
  } else if (photos.length === 1) {
    res = await sendPhotoBytes(bot.token, agent.chatId, photos[0].bytes, photos[0].filename, row.content ?? undefined)
  } else if (pathnames.length > 0) {
    // Images were expected but none could be read.
    res = { ok: false as const, error: "配图读取失败" }
  } else {
    res = await sendMessage(bot.token, agent.chatId, row.content ?? "")
  }

  if (!res.ok) {
    await db.update(drafts).set({ status: "failed", error: res.error }).where(eq(drafts.id, draftId))
    await log(userId, "error", `发布失败：${res.error}`)
    revalidatePath("/agent")
    return { ok: false as const, error: res.error }
  }

  await db
    .update(drafts)
    .set({ status: "published", publishedAt: new Date(), messageId: res.result.message_id, error: null })
    .where(eq(drafts.id, draftId))
  await log(userId, "publish", `AI 员工发布到「${agent.chatTitle ?? "频道"}」`)
  revalidatePath("/agent")
  return { ok: true as const }
}

/**
 * One autopilot cycle: ensure there are planned drafts, generate the next
 * pending one, and (if autopilot) publish ready drafts. Designed to be called
 * repeatedly by cron. Does a bounded amount of work per call to stay fast.
 */
export async function runAgentOnce(agentId: number, force = false) {
  const userId = await getUserId()
  const agent = (await db.select().from(agents).where(and(eq(agents.id, agentId), eq(agents.userId, userId))).limit(1))[0]
  if (!agent) return { ok: false as const, error: "没有 AI 员工" }
  if (!force && !agent.autopilot) return { ok: true as const, skipped: "自动驾驶已关闭" }
  if (!hasAtlasKey()) return { ok: false as const, error: "AI 未配置" }

  // Respect active hours (server hour, best-effort).
  const hour = new Date().getHours()
  const inWindow = agent.activeFrom <= agent.activeTo
    ? hour >= agent.activeFrom && hour < agent.activeTo
    : hour >= agent.activeFrom || hour < agent.activeTo
  if (!force && !inWindow) return { ok: true as const, skipped: "不在活跃时段" }

  // 1) Ensure a backlog of planned drafts exists for THIS agent.
  const pending = await db
    .select()
    .from(drafts)
    .where(and(eq(drafts.userId, userId), eq(drafts.agentId, agent.id), inArray(drafts.status, ["planned", "ready"])))
  if (pending.length === 0) {
    const planned = await planBatch(agent.id, agent.postsPerDay)
    if (!planned.ok) return planned
  }

  // 2) Publish everything now due for THIS agent. Generate content on demand if
  //    a due draft hasn't been generated yet. Autopilot only.
  if (agent.autopilot || force) {
    const due = await db
      .select()
      .from(drafts)
      .where(
        and(
          eq(drafts.userId, userId),
          eq(drafts.agentId, agent.id),
          isNotNull(drafts.scheduledAt),
          lte(drafts.scheduledAt, new Date()),
          inArray(drafts.status, ["planned", "ready", "generating"]),
        ),
      )
      .orderBy(asc(drafts.scheduledAt))
      .limit(25)
    for (const d of due) {
      if (d.status !== "ready") {
        const gen = await generateDraft(d.id)
        if (!gen.ok) continue
      }
      await publishDraft(d.id)
    }
  }

  // 3) Pre-generate the next upcoming planned draft for THIS agent.
  const next = (
    await db
      .select()
      .from(drafts)
      .where(and(eq(drafts.userId, userId), eq(drafts.agentId, agent.id), eq(drafts.status, "planned")))
      .orderBy(asc(drafts.scheduledAt))
      .limit(1)
  )[0]
  if (next) {
    await generateDraft(next.id)
  }

  await db.update(agents).set({ lastRunAt: new Date() }).where(eq(agents.id, agent.id))
  revalidatePath("/agent")
  return { ok: true as const }
}

/**
 * Run one cycle for every AI employee. Used by cron so all channels advance on
 * schedule. Non-autopilot agents are skipped inside runAgentOnce.
 */
export async function runAllAgents() {
  const userId = await getUserId()
  const all = await db.select({ id: agents.id }).from(agents).where(eq(agents.userId, userId))
  const results: { id: number; ok: boolean }[] = []
  for (const a of all) {
    const res = await runAgentOnce(a.id, false)
    results.push({ id: a.id, ok: res.ok })
  }
  return { ok: true as const, count: results.length }
}

/** Drafts for a specific agent (or all agents when agentId is omitted). */
export async function getDrafts(agentId?: number) {
  const userId = await getUserId()
  const where = agentId != null
    ? and(eq(drafts.userId, userId), eq(drafts.agentId, agentId))
    : eq(drafts.userId, userId)
  return db.select().from(drafts).where(where).orderBy(desc(drafts.createdAt)).limit(60)
}

/**
 * AI-employee drafts that have a scheduled slot, shaped for the calendar.
 * Joined with the agent to reuse its target channel title.
 */
export async function getScheduledDrafts() {
  const userId = await getUserId()
  const rows = await db
    .select({
      id: drafts.id,
      chatId: agents.chatId,
      chatTitle: agents.chatTitle,
      agentName: agents.name,
      topic: drafts.topic,
      kind: drafts.kind,
      content: drafts.content,
      imageUrls: drafts.imageUrls,
      status: drafts.status,
      scheduledAt: drafts.scheduledAt,
      publishedAt: drafts.publishedAt,
    })
    .from(drafts)
    .innerJoin(agents, eq(drafts.agentId, agents.id))
    .where(and(eq(drafts.userId, userId), isNotNull(drafts.scheduledAt)))
    .orderBy(asc(drafts.scheduledAt))
    .limit(200)
  return rows
}

export async function deleteDraft(id: number) {
  const userId = await getUserId()
  await db.delete(drafts).where(and(eq(drafts.id, id), eq(drafts.userId, userId)))
  revalidatePath("/agent")
  return { ok: true as const }
}

function friendlyImageError(msg: string | null) {
  if (!msg) return "未知原因，未生成任何图片"
  if (/Just a moment|cloudflare|403/i.test(msg)) {
    return "图片服务 ZenCreator 被 Cloudflare 拦截（返回 403），当前服务器无法通过其人机验证。请确认该 API ��否需要 IP 白名单，或改用其他图片服务。"
  }
  if (/ZENCREATOR_API_KEY|缺少/i.test(msg)) return "缺少或未配置 ZENCREATOR_API_KEY。"
  if (/timeout|超时/i.test(msg)) return "图片生成超时，请稍后重试。"
  return msg.slice(0, 160)
}

function friendlyAiError(msg: string) {
  if (/credit card|payment|unlock your free credits|quota|billing|insufficient/i.test(msg)) {
    return "AI 额度不足或未启用付费，请检查 AI 服务账户。"
  }
  if (/api key|unauthorized|401/i.test(msg)) return "AI 密钥无效或缺失（ATLASCLOUD_API_KEY）。"
  return "生成失败，请稍后重试。"
}
