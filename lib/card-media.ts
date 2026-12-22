import "server-only"
import { put } from "@vercel/blob"
import { generateText } from "ai"
import { uncensored, CARD_MODEL, hasUncensoredKey } from "@/lib/ai"
import { zenGenerateImage } from "@/lib/zencreator"

const MINOR = /未成年|幼女|幼男|萝莉|正太|小学生|初中生|underage|\bloli\b|\bshota\b|\bchild\b/i

export function cardMediaPath(pathname: string) {
  return pathname.startsWith("cards/") && !pathname.includes("..")
}

export async function generateCardCover(post: string) {
  const source = post.trim()
  if (!source) throw new Error("先有帖子文案，再生成图片。")
  if (MINOR.test(source)) throw new Error("这条内容不适合生成图片。")
  if (!hasUncensoredKey()) throw new Error("AI 未配置：缺少可用的文本密钥。")

  const { text } = await generateText({
    model: uncensored(CARD_MODEL),
    prompt: `Write one English image prompt for a Telegram cover based on this character-card post.
The picture must be a clothed character poster or scene. No nudity, no sexual acts, no minors, and no text or letters in the image.
Post:
${source.slice(0, 1500)}
Return only the prompt, under 80 words.`,
  })
  const prompt = text.trim().replace(/^["']|["']$/g, "")
  if (!prompt) throw new Error("没有生成出图片提示词。")

  const image = await zenGenerateImage(prompt, {
    ratio: "16:9",
    negativePrompt: "nudity, sexual act, minor, child, text, letters, watermark",
  })
  const blob = await put(`cards/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`, Buffer.from(image.bytes), {
    access: "private",
    contentType: image.contentType || "image/png",
    addRandomSuffix: true,
  })
  return { path: blob.pathname, kind: "image" as const }
}
