import { generateText } from "ai"
import { atlas, TEXT_MODEL, extractJson, hasAtlasKey } from "@/lib/ai"

export type RewrittenCard = { name: string; post: string }

const HOOKS = ["反差", "关系", "一句台词", "具体场景", "一个秘密"]

function normalizeLink(raw: string) {
  const value = raw.trim()
  if (!value) return ""
  if (/^https?:\/\//i.test(value)) return value
  if (/^t\.me\//i.test(value)) return `https://${value}`
  if (value.startsWith("@") && value.length > 1) return `https://t.me/${value.slice(1)}`
  return ""
}

export function parseInviteLinks(raw: string) {
  const seen = new Set<string>()
  const links: string[] = []
  for (const line of raw.split(/\n+/)) {
    const link = normalizeLink(line)
    if (!link || seen.has(link)) continue
    seen.add(link)
    links.push(link)
  }
  return links
}

export function splitCardDrafts(raw: string) {
  return raw
    .split(/\n\s*---\s*\n/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .slice(0, 12)
}

function ensureLinks(post: string, links: string[]) {
  let text = post.replace(/\r/g, "").trim()
  if (text.length > 1500) {
    const cut = text.lastIndexOf("\n", 1450)
    text = text.slice(0, cut > 700 ? cut : 1450).trim()
  }
  for (const link of links) {
    if (!text.includes(link)) text += `\n${link}`
  }
  return text.slice(0, 3900)
}

export async function rewriteCharacterCards(cards: string[], links: string[]): Promise<RewrittenCard[]> {
  if (!hasAtlasKey()) throw new Error("AI 未配置：缺少 ATLASCLOUD_API_KEY")
  if (cards.length === 0) return []

  const packed = cards
    .map((card, i) => {
      const hook = HOOKS[i % HOOKS.length]
      return `【卡片 ${i + 1}，第一行钩子类型必须是「${hook}」】\n${card.slice(0, 4000)}`
    })
    .join("\n\n")

  const linkBlock = links.map((link, i) => `${i + 1}. ${link}`).join("\n")

  const { text } = await generateText({
    model: atlas(TEXT_MODEL),
    prompt: `你是做 Telegram 频道增长的编辑，专门把 AI 角色卡改成能带来点击的频道帖。读者在频道列表里只能看到前一两行，划走只要半秒。

邀请链接（必须原样出现，一个字都不能改）：
${linkBlock}

要改写的角色卡：
${packed}

每条帖子按这个结构写，纯文本，不要 Markdown，不要标题标签：

第一行：钩子。28 个汉字以内。点名角色，给出一个具体欲望、冲突或关系，不要写「角色卡推荐」。同一批每条的钩子类型按上面指定的来，禁止每条都用「她看起来很…其实…」。
空行
角色名 · 一句话身份（从原文提取，不要编年龄或身份）
空行
两到三段短句：这个人是谁、和用户是什么关系、聊起来是什么感觉。只用原文里有的细节，写成聊过这张卡的人，不要写成产品说明。
空行
「从原文抽出的一句最有角色感的台词」
没有台词就按说话风格写一句，不能写成广告口号。
空行
会让人停下来的点
· 具体点，不要「温柔」「有趣」这种空词
· 具体点
· 具体点
空行
适合：一句话，说给谁
空行
从这张卡开始聊
（每个邀请链接单独一行，原样粘贴，只出现这一次，不要放在第一行）
空行
3 到 5 个话题标签，放在最后。必须有 #角色卡，其余从这张卡的题材来，不要堆 10 个。

硬性要求：
- 每条 450 到 850 个汉字。短了像广告，长了没人看完。
- 不要照搬系统提示词、JSON、人设全文、示例对话全文。
- 不要发明原文没有的剧情。
- 禁止：家人们、绝绝子、快来体验、不容错过、仅限今天、点击链接加入、假的在线人数。
- 如果原文涉及成人内容，只保留气氛和关系张力，不写器官和性行为细节。
- 如果原文涉及未成年人，不要改写，post 里只写「这张卡不适合发布」。
- 表情最多 4 个，用来断句，不要每行都加。
- 只返回 JSON 数组，长度等于卡片数，顺序一致。每项是 {"name":"角色名","post":"完整帖子"}。不要解释。`,
  })

  const parsed = extractJson<unknown[]>(text)
  const rows = Array.isArray(parsed) ? parsed : []

  return cards.map((card, i) => {
    const row = rows[i] as { name?: unknown; post?: unknown } | undefined
    const name = typeof row?.name === "string" && row.name.trim() ? row.name.trim().slice(0, 40) : `角色卡 ${i + 1}`
    const post = typeof row?.post === "string" ? row.post.trim() : ""
    if (!post || post.includes("这张卡不适合发布")) {
      return { name, post: "" }
    }
    return { name, post: ensureLinks(post, links) }
  })
}
