"use server"

import { generateText } from "ai"
import { atlas, TEXT_MODEL, hasAtlasKey, extractJson } from "@/lib/ai"

export type GeneratedVariant = { tone: string; text: string }

export async function generateVariants(input: {
  topic: string
  tone: string
  length: string
  entityName: string
}): Promise<{ ok: true; variants: GeneratedVariant[] } | { ok: false; error: string }> {
  const topic = input.topic?.trim()
  if (!topic) return { ok: false, error: "请先填写主题或要点" }
  if (!hasAtlasKey()) return { ok: false, error: "AI 未配置：请先设置 ATLASCLOUD_API_KEY 环境变量。" }

  const lengthHint =
    input.length === "短推文"
      ? "每条控制在 1-2 句、80 字以内，短促有力"
      : input.length === "长文"
        ? "每条 150-300 字，可分多段展开论述"
        : "每条 60-120 字，2-4 行"

  try {
    const { text } = await generateText({
      model: atlas(TEXT_MODEL),
      temperature: 0.8,
      prompt: `你是一名资深的 Telegram 频道运营，擅长写高打开率、高转发的中文频道文案。

请为频道「${input.entityName}」围绕以下主题创作 3 条风格各异的候选文案：

主题 / 要点：${topic}
主打语气：${input.tone}
篇幅要求：${lengthHint}

要求：
1. 三条文案要有明显区别：其中一条贴合「${input.tone}」，另外两条尝试不同的钩子或角度。
2. 适配 Telegram 阅读习惯：善用换行分段、适度使用 emoji（不要堆砌），可用「👇」引导。
3. 语言自然、口语化，避免营销腔和空话，不要出现「大家好」这类套话开头。
4. 不要加话题标签堆砌，最多 1-2 个关键词标签。

只返回一个 JSON 数组，不要任何额外说明或 markdown 代码块，格式严格如下：
[
  {"tone": "风格标签（简短中文，如：悬念钩子）", "text": "完整文案内容"},
  {"tone": "...", "text": "..."},
  {"tone": "...", "text": "..."}
]`,
    })

    const parsed = extractJson<GeneratedVariant[]>(text)
    if (!parsed || !Array.isArray(parsed) || parsed.length === 0) {
      console.log("[v0] generateVariants parse failed. raw:", text.slice(0, 200))
      return { ok: false, error: "生成结果解析失败，请重试" }
    }
    const variants = parsed
      .filter((v) => v && typeof v.text === "string" && v.text.trim())
      .map((v) => ({ tone: String(v.tone || "文案"), text: String(v.text).trim() }))
    if (variants.length === 0) return { ok: false, error: "生成结果为空，请重试" }

    return { ok: true, variants }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.log("[v0] generateVariants error:", msg)
    if (/api key|unauthorized|invalid token|401/i.test(msg)) {
      return { ok: false, error: "AI 鉴权失败：请检查 ATLASCLOUD_API_KEY 是否正确。" }
    }
    return { ok: false, error: "生成失败，请稍后重试" }
  }
}
