import "server-only"
import { put } from "@vercel/blob"
import { zenGenerateImage } from "@/lib/zencreator"

const MINOR = /未成年|幼女|幼男|萝莉|正太|小学生|初中生|underage|\bloli\b|\bshota\b|\bchild\b/i

export function cardMediaPath(pathname: string) {
  return pathname.startsWith("cards/") && !pathname.includes("..")
}

export async function generateCardCover(prompt: string) {
  const source = prompt.trim()
  if (!source) throw new Error("先写提示词，再生成图片。")
  if (MINOR.test(source)) throw new Error("这条提示词不适合生成图片。")

  const image = await zenGenerateImage(source, {
    ratio: "16:9",
    model: "GENERAL_NSFW",
  })
  const blob = await put(`cards/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`, Buffer.from(image.bytes), {
    access: "private",
    contentType: image.contentType || "image/png",
    addRandomSuffix: true,
  })
  return { path: blob.pathname, kind: "image" as const }
}
