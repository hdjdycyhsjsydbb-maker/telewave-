"use server"

import { and, desc, eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db } from "@/lib/db"
import { agents, drafts, bots, chats } from "@/lib/db/schema"
import { OWNER_ID } from "@/lib/gate"

async function getUserId() {
  return OWNER_ID
}

export async function getAgent() {
  const userId = await getUserId()
  const rows = await db.select().from(agents).where(eq(agents.userId, userId)).limit(1)
  return rows[0] ?? null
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
  tone: string
  topics: string
  modes: string[]
  postsPerDay: number
  activeFrom: number
  activeTo: number
  chatId: number | null
  autopilot: boolean
  language: string
}

export async function saveAgent(input: AgentInput) {
  const userId = await getUserId()
  if (!input.name.trim() || !input.persona.trim()) {
    return { ok: false as const, error: "请填写名称和人设" }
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
    tone: input.tone,
    topics: input.topics.trim() || null,
    modes: input.modes.join(",") || "text",
    postsPerDay: input.postsPerDay,
    activeFrom: input.activeFrom,
    activeTo: input.activeTo,
    chatId: input.chatId,
    botId,
    chatTitle,
    autopilot: input.autopilot,
    language: input.language,
  }

  const existing = await getAgent()
  if (existing) {
    await db.update(agents).set(values).where(eq(agents.id, existing.id))
  } else {
    await db.insert(agents).values(values)
  }
  revalidatePath("/agent")
  return { ok: true as const }
}

export async function setAutopilot(enabled: boolean) {
  const userId = await getUserId()
  await db.update(agents).set({ autopilot: enabled }).where(eq(agents.userId, userId))
  revalidatePath("/agent")
  return { ok: true as const }
}
