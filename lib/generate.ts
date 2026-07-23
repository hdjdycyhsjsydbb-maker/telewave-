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
  // Real posts from the channel, used as a style reference (optional).
  samples?: string[]
}

/** Build a reusable "style reference" block from real channel posts. */
function styleBlock(samples: string[] | undefined, max: number): string {
  if (!samples || samples.length === 0) return ""
  const lines = samples
    .filter((s) => s && s.trim())
    .slice(0, max)
    .map((s, i) => `${i + 1}. ${s.replace(/\s+/g, " ").slice(0, 240)}`)
  if (lines.length === 0) return ""
  return `\n\n这是该频道已有的真实帖子（请严格模仿它们的选题方向、结构、用词、emoji 习惯和排版节奏，做到"像同一个人写的"）：\n${lines.join("\n")}`
}

/** Build an "avoid these" block from recently-used topics so new batches don't
 * repeat angles/subjects already covered. */
function avoidBlock(avoid: string[] | undefined, max: number): string {
  if (!avoid || avoid.length === 0) return ""
  const lines = avoid
    .filter((s) => s && s.trim())
    .slice(0, max)
    .map((s, i) => `${i + 1}. ${s.replace(/\s+/g, " ").slice(0, 120)}`)
  if (lines.length === 0) return ""
  return `\n\n【最近已经发过/规划过的选题，务必避开这些，换全新的话题和角度，不要语义重复、不要换汤不换药】：\n${lines.join("\n")}`
}

/** Plan a batch of post topics based on the agent persona. `avoid` lists recent
 * topics the new batch must not repeat. */
export async function planTopics(agent: AgentContext, count: number, avoid: string[] = []): Promise<string[]> {
  const { text } = await generateText({
    model: atlas(TEXT_MODEL),
    prompt: `你是一个社媒内容运营 AI。根据下面的账号设定，规划 ${count} 条互不重复、具体可执行的发帖选题。

账号名称：${agent.name}
账号设定 / 人设：${agent.persona}
语气风格：${agent.tone}
${agent.topics ? `重点主题：${agent.topics}` : ""}
输出语言：${agent.language}${styleBlock(agent.samples, 15)}${avoidBlock(avoid, 40)}

要求：
- 每个选题是一句话，具体、有信息量、能直接据此写一条帖子
- 贴合人设与主题，并延续上面真实帖子的风格与选题方向，覆盖不同角度，避免雷同
- 必须与"最近已经发过/规划过的选题"明显不同：换新话题、新切入点、新场景，避免相似度过高
- 本批 ${count} 条之间也要互不重复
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

/** Generate the post caption for a topic. When promoLink is provided, weave a
 * short, natural call-to-action with that exact link at the end. */
export async function generateCaption(
  agent: AgentContext,
  topic: string,
  promoLink?: string | null,
): Promise<string> {
  const promoLine = promoLink
    ? `\n- 在结尾自然地加一句简短的引导语（行动号召），并附上这个推广链接（原样输出，不要改写、不要用 markdown 包裹）：${promoLink}`
    : ""
  const { text } = await generateText({
    model: atlas(TEXT_MODEL),
    prompt: `根据账号设定，为下面的选题写一条可直接发布的社媒帖子文案。

账号名称：${agent.name}
账号设定 / 人设：${agent.persona}
语气风格：${agent.tone}
输出语言：${agent.language}
选题：${topic}${styleBlock(agent.samples, 8)}

要求：
- 直接输出正文，不要标题、不要"文案："之类的前缀
- 适合 Telegram 频道阅读，可用换行和少量 emoji
- 若上面提供了真实帖子，请贴合它们的排版、句式、开头方式和 emoji 使用习惯
- 结尾可加 1-3 个相关话题标签${promoLine}
- 控制在 280 字以内`,
  })
  return text.trim()
}

/** Turn a (possibly Chinese) topic into 1..max concise English image prompts,
 * one per distinct illustration. Image models produce noticeably better results
 * from English prompts. The AI decides how many images suit the topic. */
async function buildImagePrompts(agent: AgentContext, topic: string, max: number): Promise<string[]> {
  const cap = Math.max(1, Math.min(max, 3))
  const fallback = [`Clean modern social media illustration about "${topic}", eye-catching, professional, no text overlay.`]
  try {
    const { text } = await generateText({
      model: atlas(TEXT_MODEL),
      prompt: `Write between 1 and ${cap} concise English image-generation prompts for a social media post. Decide how many images (1-${cap}) best suit the topic — use several only if they add distinct value (e.g. steps, comparisons, multiple products).
Account persona: ${agent.persona}
Post topic: ${topic}
Each prompt: one line, <60 words, describe subject, style, composition, lighting; clean, modern, eye-catching; no text or letters in the image; the images should feel like a coherent set.
Output ONLY a JSON array of strings, e.g. ["prompt 1","prompt 2"]. No explanation.`,
    })
    const arr = extractJson<string[]>(text)
    if (Array.isArray(arr)) {
      const cleaned = arr
        .filter((s) => typeof s === "string" && s.trim())
        .map((s) => s.trim().replace(/^["']|["']$/g, ""))
        .slice(0, cap)
      if (cleaned.length > 0) return cleaned
    }
  } catch {
    // fall through to a safe default
  }
  return fallback
}

/** Upload one generated image's bytes to the private Blob store, return pathname. */
async function uploadImage(bytes: Uint8Array, contentType: string): Promise<string> {
  const ext = contentType.includes("jpeg") || contentType.includes("jpg") ? "jpg" : "png"
  const blob = await put(
    `agent-posts/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`,
    Buffer.from(bytes),
    { access: "private", contentType },
  )
  // Store the pathname (not the URL) — private blob URLs are not directly usable.
  return blob.pathname
}

/**
 * Generate 1..max images for a topic via ZenCreator and upload each to the
 * (private) Blob store. Returns the blob pathnames of any images that
 * succeeded plus the last error encountered (so the caller can surface a
 * partial/total failure to the user instead of silently shipping text-only).
 */
export async function generatePostImages(
  agent: AgentContext,
  topic: string,
  max = 3,
): Promise<{ images: string[]; error: string | null }> {
  const prompts = await buildImagePrompts(agent, topic, max)
  const results: string[] = []
  let lastError: string | null = null
  for (const prompt of prompts) {
    try {
      const { bytes, contentType } = await zenGenerateImage(prompt, {
        ratio: "16:9",
        negativePrompt: "text, watermark, logo, letters, low quality, blurry, distorted",
      })
      results.push(await uploadImage(bytes, contentType))
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err)
    }
  }
  return { images: results, error: results.length === 0 ? lastError : null }
}
