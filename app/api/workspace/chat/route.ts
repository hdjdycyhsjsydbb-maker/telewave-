import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai"
import { and, desc, eq } from "drizzle-orm"
import { db } from "@/lib/db"
import {
  workspaceProjects,
  workspaceConversations,
  workspaceMessages,
  workspaceDocuments,
} from "@/lib/db/schema"
import { isAuthed, OWNER_ID } from "@/lib/gate"
import { atlas, TEXT_MODEL } from "@/lib/ai"

export const maxDuration = 60

// Pull the plain text out of a UI message's parts.
function textOf(message: UIMessage): string {
  return message.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("")
    .trim()
}

export async function POST(req: Request) {
  if (!(await isAuthed())) {
    return new Response("Unauthorized", { status: 401 })
  }

  const {
    messages,
    conversationId,
    attachedContext,
  }: { messages: UIMessage[]; conversationId: number; attachedContext?: string } = await req.json()

  // Verify the conversation belongs to the owner, and load its project prompt.
  const rows = await db
    .select({
      convoId: workspaceConversations.id,
      projectId: workspaceConversations.projectId,
      title: workspaceConversations.title,
      instructions: workspaceProjects.instructions,
      projectName: workspaceProjects.name,
    })
    .from(workspaceConversations)
    .innerJoin(workspaceProjects, eq(workspaceConversations.projectId, workspaceProjects.id))
    .where(and(eq(workspaceConversations.id, conversationId), eq(workspaceConversations.userId, OWNER_ID)))
    .limit(1)

  const convo = rows[0]
  if (!convo) {
    return new Response("Conversation not found", { status: 404 })
  }

  // Project knowledge base: all documents imported into this project are used
  // as background context for every conversation inside it (like Grok's files).
  const docs = await db
    .select({ title: workspaceDocuments.title, content: workspaceDocuments.content })
    .from(workspaceDocuments)
    .where(
      and(
        eq(workspaceDocuments.userId, OWNER_ID),
        eq(workspaceDocuments.projectId, convo.projectId),
      ),
    )
    .orderBy(desc(workspaceDocuments.createdAt))

  let projectKnowledge = ""
  if (docs.length > 0) {
    let budget = 120_000
    const chunks: string[] = []
    for (const d of docs) {
      if (budget <= 0) break
      const piece = `## ${d.title}\n${d.content}`.slice(0, budget)
      chunks.push(piece)
      budget -= piece.length
    }
    projectKnowledge = chunks.join("\n\n")
  }

  // Attached document context is transient: injected into this turn's system
  // prompt only, never persisted to the message history.
  const trimmedContext = (attachedContext ?? "").trim().slice(0, 120_000)

  const system = [
    "你是用户工作区里的 AI 助手，帮助用户进行头脑风暴、构思选题、打磨文案和讨论策略。回答使用中文，简洁、有条理、可执行。",
    convo.projectName ? `当前项目：「${convo.projectName}」。` : "",
    convo.instructions ? `项目专属要求：${convo.instructions}` : "",
    projectKnowledge
      ? `以下是本项目的知识库文档，回答时请将其作为背景知识，并在相关时引用其中信息：\n\n${projectKnowledge}`
      : "",
    trimmedContext
      ? `用户在本轮额外上传了以下参考文档，请优先结合其内容回答：\n\n${trimmedContext}`
      : "",
  ]
    .filter(Boolean)
    .join("\n")

  // Persist the latest user message before streaming.
  const lastUser = [...messages].reverse().find((m) => m.role === "user")
  const lastUserText = lastUser ? textOf(lastUser) : ""
  if (lastUserText) {
    await db.insert(workspaceMessages).values({
      userId: OWNER_ID,
      conversationId,
      role: "user",
      content: lastUserText,
    })
    // Auto-title the conversation from the first user message.
    if (convo.title === "新对话") {
      await db
        .update(workspaceConversations)
        .set({ title: lastUserText.slice(0, 30) })
        .where(eq(workspaceConversations.id, conversationId))
    }
  }

  const result = streamText({
    model: atlas(TEXT_MODEL),
    system,
    messages: await convertToModelMessages(messages),
    async onFinish({ text }) {
      const clean = text.trim()
      if (clean) {
        await db.insert(workspaceMessages).values({
          userId: OWNER_ID,
          conversationId,
          role: "assistant",
          content: clean,
        })
      }
      await db
        .update(workspaceConversations)
        .set({ updatedAt: new Date() })
        .where(eq(workspaceConversations.id, conversationId))
    },
  })

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  })
}
