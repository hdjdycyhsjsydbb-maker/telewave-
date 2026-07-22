import { generateText, generateImage } from "ai"
import { put } from "@vercel/blob"
import { atlas, TEXT_MODEL, IMAGE_MODEL, extractJson } from "@/lib/ai"

export type ContentMode = "text" | "text_image" | "text_video" | "image_video"

export type AgentContext = {
  name: string
  persona: string
  tone: string
  topics: string | null
  language: string
}

/** Plan a batch of post topics based on the agent persona. */
export async function planTopics(agent: AgentContext, count: number): Promise<string[]> {
  const { text } = await generateText({
    model: atlas(TEXT_MODEL),
    prompt: `你是一个社媒内容运营 AI。根据下面的账号设定，规划 ${count} 条互不重复、具体可执行的发帖选题。

账号名称：${agent.name}
账号设定 / 人设：${agent.persona}
语气风格：${agent.tone}
${agent.topics ? `重点主题：${agent.topics}` : ""}
输出语言：${agent.language}

要求：
- 每个选题是一句话，具体、有信息量、能直接据此写一条帖子
- 贴合人设与主题，覆盖不同角度，避免雷同
- 只返回 JSON 数组，如 ["选题1","选题2"]，不要额外说明`,
  })
  const arr = extractJson<string[]>(text)
  if (Array.isArray(arr)) return arr.filter((s) => typeof s === "string" && s.trim()).slice(0, count)
  // Fallback: split lines.
  return text
    .split("\n")
    .map((l) => l.replace(/^[-*\d.\s]+/, "").trim())
    .filter(Boolean)
    .slice(0, count)
}

/** Generate the post caption for a topic. */
export async function generateCaption(agent: AgentContext, topic: string): Promise<string> {
  const { text } = await generateText({
    model: atlas(TEXT_MODEL),
    prompt: `根据账号设定，为下面的选题写一条可直接发布的社媒帖子文案。

账号名称：${agent.name}
账号设定 / 人设：${agent.persona}
语气风格：${agent.tone}
输出语言：${agent.language}
选题：${topic}

要求：
- 直接输出正文，不要标题、不要"文案："之类的前缀
- 适合 Telegram 频道阅读，可用换行和少量 emoji
- 结尾可加 1-3 个相关话题标签
- 控制在 280 字以内`,
  })
  return text.trim()
}

/**
 * Generate an image for a topic and upload it to the (private) Blob store.
 * Returns the blob pathname, which is served in-app via /api/media and sent to
 * Telegram as raw bytes (Telegram cannot authenticate against a private store).
 *
 * Uses gpt-image-2 via AtlasCloud's standard /images/generations endpoint
 * (verified working; the Gemini image models 500 on AtlasCloud).
 */
export async function generatePostImage(agent: AgentContext, topic: string): Promise<string> {
  const { image } = await generateImage({
    model: atlas.imageModel(IMAGE_MODEL),
    prompt: `High-quality social media illustration for a post.
Account persona: ${agent.persona}
Topic: ${topic}
Style: clean, modern, eye-catching, no text overlay, suitable as a Telegram channel post image.`,
  })

  const buffer = Buffer.from(image.base64, "base64")
  const blob = await put(
    `agent-posts/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`,
    buffer,
    { access: "private", contentType: image.mediaType ?? "image/png" },
  )
  // Store the pathname (not the URL) — private blob URLs are not directly usable.
  return blob.pathname
}
