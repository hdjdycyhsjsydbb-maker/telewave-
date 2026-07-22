"use server"

import { generateText, Output } from "ai"
import { z } from "zod"

const variantSchema = z.object({
  variants: z
    .array(
      z.object({
        tone: z.string().describe("这条文案采用的语气风格名称，用中文"),
        text: z.string().describe("完整的 Telegram 频道消息文案，可包含 emoji 和换行"),
      }),
    )
    .length(3)
    .describe("三条风格各异的候选文案"),
})

export type GeneratedVariant = { tone: string; text: string }

export async function generateVariants(input: {
  topic: string
  tone: string
  length: string
  entityName: string
}): Promise<{ ok: true; variants: GeneratedVariant[] } | { ok: false; error: string }> {
  const topic = input.topic?.trim()
  if (!topic) return { ok: false, error: "请先填写主题或要点" }

  const lengthHint =
    input.length === "短推文"
      ? "每条控制在 1-2 句、80 字以内，短促有力"
      : input.length === "长文"
        ? "每条 150-300 字，可分多段展开论述"
        : "每条 60-120 字，2-4 行"

  try {
    const { output } = await generateText({
      model: "openai/gpt-4.1-mini",
      output: Output.object({ schema: variantSchema }),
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
5. 每条的 tone 字段用简短中文标签描述该文案的风格（如「悬念钩子」「数据速报」）。`,
    })

    return { ok: true, variants: output.variants }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.log("[v0] generateVariants error:", msg)
    if (/credit card|payment|unlock your free credits|quota|billing/i.test(msg)) {
      return {
        ok: false,
        error: "AI 生成未启用：需在 Vercel 账户为 AI Gateway 绑定信用卡以解锁免费额度，或配置 AI_GATEWAY_API_KEY。",
      }
    }
    return { ok: false, error: "生成失败，请稍后重试" }
  }
}
