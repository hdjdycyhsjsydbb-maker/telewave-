export type CardButton = { text: string; url: string }

const DEFAULT_LABELS = ["启动酒馆 AI", "打开卡片", "举报"]

function normalizeLink(raw: string) {
  const value = raw.trim()
  if (!value) return ""
  if (/^https?:\/\//i.test(value)) return value
  if (/^t\.me\//i.test(value)) return `https://${value}`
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

export function formatBorn(date: Date) {
  const parts = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ""
  return `${get("year")}年${get("month")}月${get("day")}日 ${get("hour")}:${get("minute")}`
}

function oneLine(value: string) {
  return value.replace(/^#+/, "").replace(/\s+/g, " ").trim()
}

export function formatCardPost(input: {
  title: string
  author: string
  note: string
  tags: string[]
  bornAt: Date
}) {
  const title = oneLine(input.title)
  const author = oneLine(input.author)
  const note = input.note.replace(/\r/g, "").trim()
  const tags = input.tags.map((tag) => oneLine(tag)).filter(Boolean)
  const tagLine = tags.map((tag) => `#${tag}`).join(" ")

  return [
    `#${title}`,
    `#${author}`,
    "",
    `作者注: ${note}`,
    "",
    tagLine,
    `诞生于: ${formatBorn(input.bornAt)}`,
  ].join("\n")
}
