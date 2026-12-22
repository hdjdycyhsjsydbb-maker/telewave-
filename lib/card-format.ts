export type CardButton = { text: string; url: string }

export const TAVERN_URL = "https://afengyue.com/5TkPU"

const DEFAULT_LABELS = ["打开卡片", "启动风月AI"]

function normalizeLink(raw: string) {
  const value = raw.trim()
  if (!value) return ""
  if (/^https?:\/\//i.test(value)) return value
  if (/^t\.me\//i.test(value)) return `https://${value}`
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(value)) return `https://${value}`
  if (value.startsWith("@") && value.length > 1) return `https://t.me/${value.slice(1)}`
  return ""
}

export function parseCardButtons(raw: string): CardButton[] {
  const seen = new Set<string>()
  const buttons: CardButton[] = []
  for (const line of raw.split(/\n+/)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const pipe = trimmed.indexOf("|")
    const label = pipe === -1 ? "" : trimmed.slice(0, pipe).trim()
    const url = normalizeLink(pipe === -1 ? trimmed : trimmed.slice(pipe + 1))
    if (!url || seen.has(url)) continue
    seen.add(url)
    const text = (label || DEFAULT_LABELS[buttons.length] || "打开链接").slice(0, 64)
    buttons.push({ text, url })
  }
  return buttons
}

export function serializeCardButtons(buttons: CardButton[]) {
  return buttons.map((button) => `${button.text} | ${button.url}`).join("\n")
}

function oneLine(value: string) {
  return value.replace(/^#+/, "").replace(/\s+/g, " ").trim()
}

function alignParams(params: { label: string; value: string }[]) {
  const rows = params
    .map((param) => ({ label: oneLine(param.label), value: oneLine(param.value) }))
    .filter((param) => param.label && param.value)
  const width = Math.max(4, ...rows.map((param) => Array.from(param.label).length))
  return rows
    .map((param) => {
      const pad = "　".repeat(Math.max(0, width - Array.from(param.label).length))
      return `${param.label}${pad}　${param.value}`
    })
    .join("\n")
}

export function cardJumpButtons(cardUrl: string): CardButton[] {
  const open = normalizeLink(cardUrl)
  const buttons: CardButton[] = []
  if (open && open !== TAVERN_URL) buttons.push({ text: "打开卡片", url: open })
  buttons.push({ text: "启动风月AI", url: TAVERN_URL })
  return buttons
}

function isLinkContinuation(line: string) {
  const value = line.trim()
  if (!value || /[\u4e00-\u9fff]/.test(value)) return false
  return /^[A-Za-z0-9_%=&.?\-/]+$/.test(value)
}

export function lastCardUrl(text: string) {
  const compact = text.replace(/\r/g, "").replace(/\n(?=[A-Za-z0-9_%=&.?\-/])/g, "")
  const matches = compact.match(/https?:\/\/[^\s<>"']+/gi) ?? []
  return matches.at(-1) ?? ""
}

export function splitCardsByClosingLink(raw: string) {
  const text = raw.replace(/\r/g, "").trim()
  if (!text) return []
  if (/\n\s*---\s*\n/.test(text)) {
    return text
      .split(/\n\s*---\s*\n/)
      .map((part) => part.trim())
      .filter(Boolean)
      .slice(0, 30)
  }
  const lines = text.split("\n")
  const cards: string[] = []
  let buffer: string[] = []
  for (let i = 0; i < lines.length; i++) {
    buffer.push(lines[i])
    if (!/https?:\/\//i.test(lines[i])) continue
    while (i + 1 < lines.length && isLinkContinuation(lines[i + 1])) {
      i += 1
      buffer.push(lines[i])
    }
    const card = buffer.join("\n").trim()
    if (card) cards.push(card)
    buffer = []
  }
  const rest = buffer.join("\n").trim()
  if (rest) cards.push(rest)
  return cards.slice(0, 30)
}

export function formatCardPost(input: {
  name: string
  heat: string
  detail: string
  params: { label: string; value: string }[]
  tags: string[]
}) {
  const name = oneLine(input.name)
  const heat = oneLine(input.heat).replace(/热度$/, "").trim()
  const detail = input.detail.replace(/\r/g, "").trim()
  const params = alignParams(input.params)
  const tags = input.tags.map((tag) => oneLine(tag).replace(/^#/, "")).filter(Boolean)
  const blocks = [`#${name}`]
  if (heat) blocks.push("", "热度", heat)
  if (detail) blocks.push("", "详情", detail)
  if (params) blocks.push("", "参数", params)
  if (tags.length > 0) blocks.push("", tags.map((tag) => `#${tag}`).join(" "))
  return blocks.join("\n")
}
