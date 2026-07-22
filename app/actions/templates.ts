"use server"

import { and, desc, eq, sql } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db } from "@/lib/db"
import { templates } from "@/lib/db/schema"
import { OWNER_ID } from "@/lib/gate"

async function getUserId() {
  return OWNER_ID
}

export async function getTemplates() {
  const userId = await getUserId()
  return db.select().from(templates).where(eq(templates.userId, userId)).orderBy(desc(templates.createdAt))
}

export async function createTemplate(input: { title: string; content: string; category: string }) {
  const userId = await getUserId()
  const title = input.title?.trim()
  const content = input.content?.trim()
  if (!title) return { ok: false as const, error: "标题不能为空" }
  if (!content) return { ok: false as const, error: "内容不能为空" }

  await db.insert(templates).values({
    userId,
    title,
    content,
    category: input.category?.trim() || "其他",
  })
  revalidatePath("/pool")
  return { ok: true as const }
}

export async function markTemplateUsed(id: number) {
  const userId = await getUserId()
  await db
    .update(templates)
    .set({ usedCount: sql`${templates.usedCount} + 1`, lastUsedAt: new Date() })
    .where(and(eq(templates.id, id), eq(templates.userId, userId)))
  revalidatePath("/pool")
  return { ok: true as const }
}

export async function deleteTemplate(id: number) {
  const userId = await getUserId()
  await db.delete(templates).where(and(eq(templates.id, id), eq(templates.userId, userId)))
  revalidatePath("/pool")
  return { ok: true as const }
}
