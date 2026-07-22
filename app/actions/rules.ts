"use server"

import { and, desc, eq } from "drizzle-orm"
import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { rules, events } from "@/lib/db/schema"

async function getUserId() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error("Unauthorized")
  return session.user.id
}

export async function getRules() {
  const userId = await getUserId()
  return db.select().from(rules).where(eq(rules.userId, userId)).orderBy(desc(rules.createdAt))
}

export async function getRecentEvents(limit = 20) {
  const userId = await getUserId()
  return db.select().from(events).where(eq(events.userId, userId)).orderBy(desc(events.createdAt)).limit(limit)
}

export async function addWelcomeRule(formData: FormData) {
  const userId = await getUserId()
  const botId = Number(formData.get("botId"))
  const chatId = formData.get("chatId") ? Number(formData.get("chatId")) : null
  const reply = String(formData.get("reply") || "").trim()

  if (!botId) return { ok: false as const, error: "请选择机器人" }
  if (!reply) return { ok: false as const, error: "请填写欢迎语内容" }

  await db.insert(rules).values({ userId, botId, chatId, kind: "welcome", reply, enabled: true })
  revalidatePath("/automation")
  return { ok: true as const }
}

export async function addKeywordRule(formData: FormData) {
  const userId = await getUserId()
  const botId = Number(formData.get("botId"))
  const chatId = formData.get("chatId") ? Number(formData.get("chatId")) : null
  const keyword = String(formData.get("keyword") || "").trim()
  const matchType = String(formData.get("matchType") || "contains")
  const reply = String(formData.get("reply") || "").trim()

  if (!botId) return { ok: false as const, error: "请选择机器人" }
  if (!keyword) return { ok: false as const, error: "请填写触发关键词" }
  if (!reply) return { ok: false as const, error: "请填写自动回复内容" }

  await db.insert(rules).values({ userId, botId, chatId, kind: "keyword", keyword, matchType, reply, enabled: true })
  revalidatePath("/automation")
  return { ok: true as const }
}

export async function toggleRule(ruleId: number, enabled: boolean) {
  const userId = await getUserId()
  await db.update(rules).set({ enabled }).where(and(eq(rules.id, ruleId), eq(rules.userId, userId)))
  revalidatePath("/automation")
  return { ok: true as const }
}

export async function deleteRule(ruleId: number) {
  const userId = await getUserId()
  await db.delete(rules).where(and(eq(rules.id, ruleId), eq(rules.userId, userId)))
  revalidatePath("/automation")
  return { ok: true as const }
}
