import { generateText } from "ai"
import { atlas, TEXT_MODEL, extractJson, hasAtlasKey } from "@/lib/ai"
import { formatCardPost } from "@/lib/card-format"

export type RewrittenCard = { name: string; post: string }

type Draft = {
  name?: unknown
  title?: unknown
  author?: unknown
  note?: unknown
  tags?: unknown
}

function textOf(value: unknown) {
  return typeof value === "string" ? value.trim() : ""
}

export function splitCardDrafts(raw: string) {
  return raw
    .split(/\n\s*---\s*\n/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .slice(0, 12)
}

export async function rewriteCharacterCards(cards: string[], bornAts: Date[]): Promise<RewrittenCard[]> {
  if (!hasAtlasKey()) throw new Error("AI 未配置：缺少 ATLASCLOUD_API_KEY")
  if (cards.length === 0) return []

  const packed = cards.map((card, i) => `【卡片 ${i + 1}】\n${card}`).join("\n\n")

  const { text } = await generateText({
    model: atlas(TEXT_MODEL),
    prompt: `你在整理 Telegram 频道的角色卡帖。只提取，不改写成广告，也不要缩短。

要整理的角色卡：
${packed}

每张卡返回这些字段：
- title：第一行标题。写成这个角色会做什么、和用户是什么关系。不要写「角色卡推荐」。不要加 #。
- author：作者名。原文没有就用角色名。
- note：作者注全文。保留原文里的身份、关系、习惯和语气，可以多段。不要省略，不要概括，不要编原文没有的情节，不要加邀请语。
- tags：3 到 4 个短标签，例如身份、特征、关系。不要加 #，不要重复 title。
- name：角色名，用来在后台识别。

硬性要求：
- 不要因为长短而删内容。
- 不要输出链接、按钮或「诞生于」。这些由系统另加。
- 如果原文涉及未成年人，这张卡的 title、author、note、tags 全部留空。
- 只返回 JSON 数组，长度等于卡片数，顺序一致。不要解释。`,
  })

  const parsed = extractJson<unknown[]>(text)
  const rows = Array.isArray(parsed) ? parsed : []

  return cards.map((card, i) => {
    const row = rows[i] as Draft | undefined
    const title = textOf(row?.title)
    const author = textOf(row?.author)
    const note = textOf(row?.note)
    const tags = Array.isArray(row?.tags) ? row.tags.map(textOf).filter(Boolean) : []
    const name = textOf(row?.name) || author || title || `角色卡 ${i + 1}`
    if (!title || !note) return { name, post: "" }
    return {
      name,
      post: formatCardPost({
        title,
        author: author || name,
        note,
        tags,
        bornAt: bornAts[i] ?? new Date(),
      }),
    }
  })
}
