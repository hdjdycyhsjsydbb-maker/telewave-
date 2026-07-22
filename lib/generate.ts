import { generateText } from "ai"
import { put } from "@vercel/blob"
import { atlas, TEXT_MODEL, extractJson } from "@/lib/ai"
import { zenGenerateImage } from "@/lib/zencreator"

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

/** Turn a (possibly Chinese) topic into a concise English image prompt.
 * Image models produce noticeably better results from English prompts. */
async function buildImagePrompt(agent: AgentContext, topic: string): Promise<string> {
  try {
    const { text } = await generateText({
      model: atlas(TEXT_MODEL),
      prompt: `Write a single concise English image-generation prompt (one line, <60 words) for a social media post illustration.
Account persona: ${agent.persona}
Post topic: ${topic}
Requirements: describe subject, style, composition, lighting. Clean, modern, eye-catching. No text or letters in the image. Output ONLY the prompt, no quotes or explanation.`,
    })
    const line = text.trim().replace(/^["']|["']$/g, "")
    if (line) return line
  } catch {
    // fall through to a safe default
  }
  return `Clean modern social media illustration about "${topic}", eye-catching, professional, no text overlay.`
}

/**
 * Generate an image for a topic via ZenCreator (GENERAL_SFW model) and upload it
 * to the (private) Blob store. Returns the blob pathname, which is served in-app
 * via /api/media and sent to Telegram as raw bytes (Telegram cannot authenticate
 * against a private store).
 */
export async function generatePostImage(agent: AgentContext, topic: string): Promise<string> {
  const prompt = await buildImagePrompt(agent, topic)
  const { bytes, contentType } = await zenGenerateImage(prompt, {
    ratio: "16:9",
    negativePrompt: "text, watermark, logo, letters, low quality, blurry, distorted",
  })

  const ext = contentType.includes("jpeg") || contentType.includes("jpg") ? "jpg" : "png"
  const blob = await put(
    `agent-posts/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`,
    Buffer.from(bytes),
    { access: "private", contentType },
  )
  // Store the pathname (not the URL) — private blob URLs are not directly usable.
  return blob.pathname
}
