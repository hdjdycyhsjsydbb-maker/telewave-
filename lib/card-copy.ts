import { generateText } from "ai"
import { uncensored, CARD_MODEL, extractJson, hasUncensoredKey } from "@/lib/ai"
import { appendBornLine, cardJumpButtons, extractBornAt, formatCardPost, lastCardUrl, serializeCardButtons, splitCardsByClosingLink } from "@/lib/card-format"

export type RewrittenCard = {
  name: string
  post: string
  inviteLinks: string
  rawText: string
}

type Draft = {
  name?: unknown
  heat?: unknown
  detail?: unknown
  params?: unknown
  tags?: unknown
  cardUrl?: unknown
  source?: unknown
}

function textOf(value: unknown) {
  return typeof value === "string" ? value.trim() : ""
}

export function splitCardDrafts(raw: string) {
  return splitCardsByClosingLink(raw)
}

export async function optimizePastedCards(raw: string): Promise<RewrittenCard[]> {
  const source = raw.trim()
  if (!source) return []
  if (!hasUncensoredKey()) throw new Error("AI 未配置：缺少 UNCENSOREDLLM_API_KEY。到控制台复制密钥后填到环境变量。")

  const cards = splitCardsByClosingLink(source)
  const packed = cards.map((card, i) => `【卡片 ${i + 1}】\n${card}`).join("\n\n")

  const { text } = await generateText({
    model: uncensored(CARD_MODEL),
    prompt: `下面已经按「每张卡以打开链接结束」拆成 ${cards.length} 张。请逐张整理字段，顺序和数量都不要变。不要改写成广告，不要缩短详情，也不要扩写原文没有的情节。

${packed}

每张卡返回：
- name：角色卡名称，用原文标题，不要加 #。
- heat：热度，只保留数字和单位，例如 4396.5 万。没有就留空。
- detail：详情正文。保留原文介绍，可以多段。不要加「详情」这两个字，不要把参数、标签、链接写进来。
- params：有标签的参数。每项是 {"label":"平均消耗","value":"1,218"}。只收原文里能对上名字的，例如平均消耗、平均轮数、深度游玩、固定设定、世界书、更新于、首次发布于。没有名字的孤立数字不要猜。
- tags：原文标签，不要加 #。
- cardUrl：这张卡「打开卡片」的链接，必须是原文里的网址，一个字不改。没有就留空。
- source：这张卡对应的原文片段。

硬性要求：
- 启动风月AI 的链接不要写进任何字段，系统会另加。
- 如果某张卡涉及未成年人，这张卡的 name、detail、cardUrl 全部留空。
- 返回 ${cards.length} 张，顺序和原文一致。
- 只返回 JSON 数组。不要解释。`,
  })

  const parsed = extractJson<unknown[]>(text)
  const rows = Array.isArray(parsed) ? parsed : []

  return cards.slice(0, 30).flatMap((sourceCard, i) => {
    const next = cardFromDraft(rows[i] as Draft | undefined, sourceCard)
    return next ? [next] : []
  })
}

function cardFromDraft(row: Draft | undefined, sourceCard: string, fallbackUrl = ""): RewrittenCard | null {
  const name = textOf(row?.name)
  const detail = textOf(row?.detail)
  const cardUrl = textOf(row?.cardUrl) || fallbackUrl || lastCardUrl(sourceCard)
  if (!row || !name || !detail) return null
  const params = Array.isArray(row.params)
    ? row.params.flatMap((param) => {
        if (!param || typeof param !== "object") return []
        const label = textOf((param as { label?: unknown }).label)
        const value = textOf((param as { value?: unknown }).value)
        return label && value ? [{ label, value }] : []
      })
    : []
  const tags = Array.isArray(row.tags) ? row.tags.map(textOf).filter(Boolean) : []
  return {
    name,
    post: appendBornLine(formatCardPost({ name, heat: textOf(row.heat), detail, params, tags }), extractBornAt(sourceCard)),
    inviteLinks: serializeCardButtons(cardJumpButtons(cardUrl)),
    rawText: sourceCard,
  }
}

export async function optimizeImportedCards(
  imported: { name: string; info: string; body: string; cardUrl: string }[],
): Promise<(RewrittenCard | null)[]> {
  if (!hasUncensoredKey()) throw new Error("AI 未配置：缺少 UNCENSOREDLLM_API_KEY。到控制台复制密钥后填到环境变量。")
  const ready: (RewrittenCard | null)[] = []
  for (let start = 0; start < imported.length; start += 4) {
    const chunk = imported.slice(start, start + 4)
    const packed = chunk
      .map(
        (card, i) =>
          `【卡片 ${i + 1}】\n文件夹：${card.name}\n已知链接：${card.cardUrl || "无"}\n信息.json：\n${card.info.slice(0, 4000)}\n角色卡.html：\n${card.body.slice(0, 7000)}`,
      )
      .join("\n\n")
    const { text } = await generateText({
      model: uncensored(CARD_MODEL),
      prompt: `下面是 ${chunk.length} 个角色卡文件夹。信息.json 里有标题、简介、补充和打开链接。角色卡.html 里是正文。请据此改写成频道文案，顺序和数量不要变。

${packed}

每张卡返回：
- name：用信息.json 的标题，不要加 #。
- heat：只有原文写了热度才填，只保留数字和单位。没有就留空。
- detail：根据简介和角色卡正文改写成 2 到 4 段频道介绍。保留角色、场景和原文里的事实，不要编新情节，不要写 CSS、按钮或「生成设定」。
- params：只收补充里能对上名字的，例如固定设定、世界书、更新于、首次发布于、平均消耗。没有就留空数组。
- tags：补充末尾的标签，不要加 #。会话列表、个人评分不要当标签。
- cardUrl：必须用「打开链接」里的网址，一个字不改。不要用封面地址。没有就留空。
- source：这张卡对应的原文摘要。

硬性要求：
- 启动风月AI 的链接不要写进任何字段。
- 如果某张卡涉及未成年人，这张卡的 name、detail、cardUrl 全部留空。
- 返回 ${chunk.length} 张，顺序一致。
- 只返回 JSON 数组。不要解释。`,
    })
    const rows = extractJson<unknown[]>(text)
    chunk.forEach((card, i) => {
      const source = [card.info, card.body].filter(Boolean).join("\n\n")
      ready.push(cardFromDraft((Array.isArray(rows) ? rows[i] : undefined) as Draft | undefined, source, card.cardUrl))
    })
  }
  return ready
}


