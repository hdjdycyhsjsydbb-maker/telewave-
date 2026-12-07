"use server"

import { and, asc, desc, eq, inArray, lte } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db, pool } from "@/lib/db"
import { bots, cardPosts, channelPrefs, chats } from "@/lib/db/schema"
import { OWNER_ID } from "@/lib/gate"
import { deliverContent } from "@/lib/deliver-media"
import { parseInviteLinks, rewriteCharacterCards, splitCardDrafts } from "@/lib/card-copy"

let ready: Promise<void> | null = null

function ensureTables() {
  ready ??= pool.query(`
    CREATE TABLE IF NOT EXISTS card_posts (
      id serial PRIMARY KEY,
      "userId" text NOT NULL,
      name text,
      "rawText" text NOT NULL,
      "inviteLinks" text NOT NULL,
      content text,
      "botId" integer NOT NULL,
      "chatId" bigint NOT NULL,
      "chatTitle" text,
      "scheduledAt" timestamp NOT NULL,
      status text NOT NULL DEFAULT 'ready',
      error text,
      "messageId" bigint,
      "sentAt" timestamp,
      "createdAt" timestamp NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS channel_prefs (
      "userId" text PRIMARY KEY,
      "inviteLinks" text,
      "updatedAt" timestamp NOT NULL DEFAULT now()
    );
  `).then(() => undefined)
  return ready
}

function getUserId() {
  return OWNER_ID
}

export async function getCardQueue() {
  await ensureTables()
  const userId = getUserId()
  const [rows, prefs] = await Promise.all([
    db.select().from(cardPosts).where(eq(cardPosts.userId, userId)).orderBy(desc(cardPosts.scheduledAt)).limit(80),
    db.select().from(channelPrefs).where(eq(channelPrefs.userId, userId)).limit(1),
  ])
  return { rows, inviteLinks: prefs[0]?.inviteLinks ?? "" }
}

export async function queueCharacterCards(input: {
  raw: string
  inviteLinks: string
  botId: number
  chatId: number
  startAt: string
  intervalHours: number
}) {
  await ensureTables()
  const userId = getUserId()
  const cards = splitCardDrafts(input.raw)
  if (cards.length === 0) return { ok: false as const, error: "先贴至少一张角色卡。多张之间用单独一行的 --- 隔开。" }

  const links = parseInviteLinks(input.inviteLinks)
  if (links.length === 0) return { ok: false as const, error: "邀请链接需要是 https://、t.me/ 或 @用户名，一行一个。" }

  const start = new Date(input.startAt)
  if (Number.isNaN(start.getTime())) return { ok: false as const, error: "开始时间无效" }
  const interval = Math.min(48, Math.max(1, input.intervalHours || 6))

  const [chat] = await db
    .select()
    .from(chats)
    .where(and(eq(chats.userId, userId), eq(chats.botId, input.botId), eq(chats.chatId, input.chatId)))
    .limit(1)
  if (!chat) return { ok: false as const, error: "找不到这个频道，请先到「频道与群组」绑定。" }

  await db
    .insert(channelPrefs)
    .values({ userId, inviteLinks: links.join("\n") })
    .onConflictDoUpdate({
      target: channelPrefs.userId,
      set: { inviteLinks: links.join("\n"), updatedAt: new Date() },
    })

  let rewritten
  try {
    rewritten = await rewriteCharacterCards(cards, links)
  } catch (err) {
    const msg = err instanceof Error ? err.message : "改写失败"
    return { ok: false as const, error: msg }
  }

  const failed = rewritten.filter((item) => !item.post).length
  const ready = rewritten
    .map((item, i) => ({ item, i }))
    .filter(({ item }) => item.post)

  if (ready.length === 0) {
    return { ok: false as const, error: "这批内容不适合直接发到频道，或 AI 没有改写成功。请换一版原文再试。" }
  }

  await db.insert(cardPosts).values(
    ready.map(({ item, i }) => ({
      userId,
      name: item.name,
      rawText: cards[i],
      inviteLinks: links.join("\n"),
      content: item.post,
      botId: chat.botId,
      chatId: chat.chatId,
      chatTitle: chat.title,
      scheduledAt: new Date(start.getTime() + i * interval * 60 * 60 * 1000),
      status: "ready" as const,
    })),
  )

  revalidatePath("/cards")
  revalidatePath("/calendar")
  return {
    ok: true as const,
    queued: ready.length,
    skipped: failed,
  }
}

export async function updateCardPost(id: number, content: string) {
  await ensureTables()
  const userId = getUserId()
  const text = content.trim()
  if (!text) return { ok: false as const, error: "帖子不能为空" }
  await db
    .update(cardPosts)
    .set({ content: text, error: null, status: "ready" })
    .where(and(eq(cardPosts.id, id), eq(cardPosts.userId, userId), eq(cardPosts.status, "ready")))
  revalidatePath("/cards")
  return { ok: true as const }
}

export async function deleteCardPost(id: number) {
  await ensureTables()
  const userId = getUserId()
  await db.delete(cardPosts).where(and(eq(cardPosts.id, id), eq(cardPosts.userId, userId)))
  revalidatePath("/cards")
  return { ok: true as const }
}

export async function rewriteCardPost(id: number) {
  await ensureTables()
  const userId = getUserId()
  const [row] = await db
    .select()
    .from(cardPosts)
    .where(and(eq(cardPosts.id, id), eq(cardPosts.userId, userId)))
    .limit(1)
  if (!row) return { ok: false as const, error: "找不到这条排期" }
  if (row.status === "sent" || row.status === "sending") return { ok: false as const, error: "这条已经在发或发过了" }

  const links = parseInviteLinks(row.inviteLinks)
  try {
    const [next] = await rewriteCharacterCards([row.rawText], links)
    if (!next?.post) return { ok: false as const, error: "这张卡不适合发布，或改写失败" }
    await db
      .update(cardPosts)
      .set({ name: next.name, content: next.post, status: "ready", error: null })
      .where(eq(cardPosts.id, id))
    revalidatePath("/cards")
    return { ok: true as const, content: next.post, name: next.name }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "改写失败"
    return { ok: false as const, error: msg }
  }
}

async function deliverCard(row: typeof cardPosts.$inferSelect) {
  const [bot] = await db
    .select()
    .from(bots)
    .where(and(eq(bots.id, row.botId), eq(bots.userId, row.userId)))
    .limit(1)
  if (!bot) {
    await db.update(cardPosts).set({ status: "failed", error: "找不到对应机器人" }).where(eq(cardPosts.id, row.id))
    return { ok: false as const, error: "找不到对应机器人" }
  }

  let content = row.content
  if (!content) {
    const links = parseInviteLinks(row.inviteLinks)
    const [next] = await rewriteCharacterCards([row.rawText], links)
    if (!next?.post) {
      await db.update(cardPosts).set({ status: "failed", error: "发布前改写失败" }).where(eq(cardPosts.id, row.id))
      return { ok: false as const, error: "发布前改写失败" }
    }
    content = next.post
    await db.update(cardPosts).set({ content, name: next.name }).where(eq(cardPosts.id, row.id))
  }

  const res = await deliverContent(bot.token, row.chatId, content, null)
  if (!res.ok) {
    await db.update(cardPosts).set({ status: "failed", error: res.error }).where(eq(cardPosts.id, row.id))
    return { ok: false as const, error: res.error }
  }
  await db
    .update(cardPosts)
    .set({ status: "sent", sentAt: new Date(), messageId: res.result.message_id, error: null })
    .where(eq(cardPosts.id, row.id))
  return { ok: true as const }
}

export async function publishCardNow(id: number) {
  await ensureTables()
  const userId = getUserId()
  const [row] = await db
    .select()
    .from(cardPosts)
    .where(and(eq(cardPosts.id, id), eq(cardPosts.userId, userId)))
    .limit(1)
  if (!row) return { ok: false as const, error: "找不到这条排期" }
  if (row.status === "sent") return { ok: false as const, error: "已经发过了" }
  const claimed = await db
    .update(cardPosts)
    .set({ status: "sending", error: null })
    .where(and(eq(cardPosts.id, id), eq(cardPosts.userId, userId), inArray(cardPosts.status, ["ready", "failed"])))
    .returning()
  if (claimed.length === 0) return { ok: false as const, error: "这条正在发送" }
  const res = await deliverCard(claimed[0])
  revalidatePath("/cards")
  return res
}

export async function publishDueCards() {
  await ensureTables()
  const due = await db
    .select()
    .from(cardPosts)
    .where(and(eq(cardPosts.status, "ready"), lte(cardPosts.scheduledAt, new Date())))
    .orderBy(asc(cardPosts.scheduledAt))
    .limit(20)

  let sent = 0
  for (const row of due) {
    const claimed = await db
      .update(cardPosts)
      .set({ status: "sending" })
      .where(and(eq(cardPosts.id, row.id), eq(cardPosts.status, "ready")))
      .returning()
    if (claimed.length === 0) continue
    try {
      const res = await deliverCard(claimed[0])
      if (res.ok) sent++
    } catch (err) {
      const msg = err instanceof Error ? err.message : "发送失败"
      await db.update(cardPosts).set({ status: "failed", error: msg }).where(eq(cardPosts.id, row.id))
    }
  }
  return { processed: due.length, sent }
}
