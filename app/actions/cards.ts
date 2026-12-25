"use server"

import { and, asc, desc, eq, inArray, lte } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db, pool } from "@/lib/db"
import { bots, cardPosts, channelPrefs, chats } from "@/lib/db/schema"
import { OWNER_ID } from "@/lib/gate"
import { deliverCardPost } from "@/lib/deliver-media"
import { cardMediaPath, generateCardCover } from "@/lib/card-media"
import { optimizeImportedCards, optimizePastedCards, type RewrittenCard } from "@/lib/card-copy"
import { parseCardButtons } from "@/lib/card-format"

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
    ALTER TABLE card_posts ADD COLUMN IF NOT EXISTS "mediaPath" text;
    ALTER TABLE card_posts ADD COLUMN IF NOT EXISTS "mediaKind" text;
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

function aiError(err: unknown) {
  const msg = err instanceof Error ? err.message : "优化失败"
  if (/api key is not valid|invalid_api_key|unauthorized|401/i.test(msg)) {
    return "密钥无效。请到控制台新建一把密钥，复制只显示一次的全文来替换。不要把密钥发到聊天里。"
  }
  return msg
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

export async function previewImportedCards(
  imported: { name: string; info: string; body: string; cardUrl: string }[],
) {
  const cards = imported.filter((card) => card.body.trim() || card.info.trim()).slice(0, 40)
  if (cards.length === 0) return { ok: false as const, error: "没有读到角色卡。每个文件夹里要有角色卡.html 和信息.json。" }
  try {
    const rewritten = await optimizeImportedCards(cards)
    if (!rewritten.some(Boolean)) return { ok: false as const, error: "这些文件夹没有整理出可发布的角色卡。" }
    return { ok: true as const, cards: rewritten, skipped: rewritten.filter((card) => !card).length }
  } catch (err) {
    return { ok: false as const, error: aiError(err) }
  }
}

export async function previewCharacterCards(raw: string) {
  const source = raw.trim()
  if (!source) return { ok: false as const, error: "先贴至少一张角色卡。" }
  try {
    const cards = await optimizePastedCards(source)
    if (cards.length === 0) return { ok: false as const, error: "没有整理出可发布的角色卡。请确认原文里有名称、详情和打开链接。" }
    return { ok: true as const, cards }
  } catch (err) {
    return { ok: false as const, error: aiError(err) }
  }
}

function shanghaiSlot(year: number, month: number, day: number, hour: number, minute: number) {
  return new Date(Date.UTC(year, month - 1, day, hour - 8, minute, 0, 0))
}

function mix(value: number) {
  let x = value | 0
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return (x ^ (x >>> 16)) >>> 0
}

function daySlots(year: number, month: number, day: number, taken: number[]) {
  const seed = mix(year * 10000 + month * 100 + day)
  const count = 2 + (seed % 2)
  const slots: Date[] = []
  let previous = 9 * 60
  for (let i = 0; i < count; i += 1) {
    const room = 22 * 60 + 15 - previous
    const share = Math.floor(room / (count - i))
    const jitter = mix(seed + i * 97) % Math.max(20, Math.floor(share * 0.45))
    let minutes = previous + 150 + jitter
    if (minutes % 30 === 0) minutes += 6 + (mix(seed + i) % 17)
    minutes = Math.min(22 * 60 + 15, Math.max(10 * 60 + 8, minutes))
    let when = shanghaiSlot(year, month, day, Math.floor(minutes / 60), minutes % 60)
    const crowded = taken.some((time) => Math.abs(time - when.getTime()) < 80 * 60 * 1000)
    if (crowded) when = new Date(when.getTime() + (17 + (mix(seed + i) % 23)) * 60 * 1000)
    if (when.getTime() <= Date.now() + 30 * 60 * 1000) continue
    if (taken.some((time) => Math.abs(time - when.getTime()) < 70 * 60 * 1000)) continue
    slots.push(when)
    taken.push(when.getTime())
    previous = minutes
  }
  return slots
}

function planCardTimes(count: number, taken: Date[]) {
  const blocked = taken.map((date) => date.getTime())
  const latest = blocked.reduce((max, time) => Math.max(max, time), Date.now())
  const start = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(latest))
  const parts = Object.fromEntries(start.map((part) => [part.type, part.value]))
  const year = Number(parts.year)
  const month = Number(parts.month)
  const day = Number(parts.day)
  const slots: Date[] = []
  for (let offset = 0; slots.length < count && offset < 400; offset += 1) {
    const cursor = new Date(Date.UTC(year, month - 1, day + offset))
    for (const when of daySlots(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, cursor.getUTCDate(), blocked)) {
      if (when.getTime() <= latest + 70 * 60 * 1000) continue
      slots.push(when)
      if (slots.length >= count) break
    }
  }
  return slots
}

export async function queuePreparedCards(input: {
  cards: (RewrittenCard & { mediaPath?: string | null; mediaKind?: string | null })[]
  botId: number
  chatId: number
  startAt?: string
  intervalHours?: number
}) {
  await ensureTables()
  const userId = getUserId()
  const cards = input.cards.filter((card) => card.post.trim())
  if (cards.length === 0) return { ok: false as const, error: "先优化出预览，再加入排期。" }

  const [chat] = await db
    .select()
    .from(chats)
    .where(and(eq(chats.userId, userId), eq(chats.botId, input.botId), eq(chats.chatId, input.chatId)))
    .limit(1)
  if (!chat) return { ok: false as const, error: "找不到这个频道，请先到「频道与群组」绑定。" }

  const existing = await db
    .select({ scheduledAt: cardPosts.scheduledAt })
    .from(cardPosts)
    .where(and(eq(cardPosts.userId, userId), inArray(cardPosts.status, ["ready", "sending"])))
  const slots = planCardTimes(cards.length, existing.map((row) => row.scheduledAt))
  if (slots.length < cards.length) return { ok: false as const, error: "排期已满，稍后再上传。" }

  await db.insert(cardPosts).values(
    cards.map((item, i) => ({
      userId,
      name: item.name,
      rawText: item.rawText,
      inviteLinks: item.inviteLinks,
      content: item.post,
      mediaPath: item.mediaPath && cardMediaPath(item.mediaPath) ? item.mediaPath : null,
      mediaKind: item.mediaKind === "video" ? "video" : item.mediaPath ? "image" : null,
      botId: chat.botId,
      chatId: chat.chatId,
      chatTitle: chat.title,
      scheduledAt: slots[i],
      status: "ready" as const,
    })),
  )

  revalidatePath("/cards")
  revalidatePath("/calendar")
  return { ok: true as const, queued: cards.length, times: slots.map((slot) => slot.toISOString()) }
}

export async function generateCardImage(prompt: string) {
  try {
    const media = await generateCardCover(prompt)
    return { ok: true as const, ...media }
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "生成图片失败" }
  }
}

export async function setCardMedia(id: number, path: string | null, kind: string | null) {
  await ensureTables()
  const userId = getUserId()
  const mediaPath = path && cardMediaPath(path) ? path : null
  const mediaKind = mediaPath ? (kind === "video" ? "video" : "image") : null
  await db
    .update(cardPosts)
    .set({ mediaPath, mediaKind })
    .where(and(eq(cardPosts.id, id), eq(cardPosts.userId, userId), eq(cardPosts.status, "ready")))
  revalidatePath("/cards")
  return { ok: true as const, mediaPath, mediaKind }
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

  try {
    const [next] = await optimizePastedCards(row.rawText)
    if (!next?.post) return { ok: false as const, error: "这张卡不适合发布，或改写失败" }
    await db
      .update(cardPosts)
      .set({ name: next.name, content: next.post, inviteLinks: next.inviteLinks, status: "ready", error: null })
      .where(eq(cardPosts.id, id))
    revalidatePath("/cards")
    return { ok: true as const, content: next.post, name: next.name }
  } catch (err) {
    return { ok: false as const, error: aiError(err) }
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
    const [next] = await optimizePastedCards(row.rawText)
    if (!next?.post) {
      await db.update(cardPosts).set({ status: "failed", error: "发布前改写失败" }).where(eq(cardPosts.id, row.id))
      return { ok: false as const, error: "发布前改写失败" }
    }
    content = next.post
    await db
      .update(cardPosts)
      .set({ content, name: next.name, inviteLinks: next.inviteLinks })
      .where(eq(cardPosts.id, row.id))
    row.inviteLinks = next.inviteLinks
  }

  const res = await deliverCardPost(bot.token, row.chatId, content, row.mediaPath, row.mediaKind, parseCardButtons(row.inviteLinks))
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
