export type ImportedFolder = {
  folder: string
  name: string
  info: string
  body: string
  cardUrl: string
  cover: File | null
}

function filePath(file: File) {
  return (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
}

function htmlToText(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html")
  doc.querySelectorAll("script,style,noscript").forEach((node) => node.remove())
  return (doc.body?.innerText || "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 12000)
}

function readJson(raw: string) {
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return null
  }
}

function collectText(value: unknown, out: string[], depth = 0) {
  if (depth > 4 || out.join("\n").length > 8000) return
  if (typeof value === "string") {
    const text = value.trim()
    if (text && !text.startsWith("data:") && text.length < 4000) out.push(text)
    return
  }
  if (Array.isArray(value)) {
    value.slice(0, 40).forEach((item) => collectText(item, out, depth + 1))
    return
  }
  if (value && typeof value === "object") {
    Object.entries(value as Record<string, unknown>).forEach(([key, item]) => {
      if (/base64|image|avatar|cover/i.test(key)) return
      collectText(item, out, depth + 1)
    })
  }
}

function nameFrom(info: unknown, folder: string) {
  if (info && typeof info === "object") {
    const row = info as Record<string, unknown>
    for (const key of ["name", "title", "角色名", "名称"]) {
      if (typeof row[key] === "string" && row[key].trim()) return row[key].trim()
    }
  }
  return folder.split("/").pop() || "未命名角色"
}

function urlFrom(info: unknown, html: string) {
  const texts: string[] = []
  collectText(info, texts)
  texts.push(html)
  const match = texts.join("\n").match(/https?:\/\/[^\s"'<>]+/)
  return match?.[0] ?? ""
}

export async function readCardFolders(files: FileList | File[]) {
  const groups = new Map<string, File[]>()
  for (const file of Array.from(files)) {
    const parts = filePath(file).split("/").filter(Boolean)
    const folder = parts.length > 1 ? parts.slice(0, -1).join("/") : "未分组"
    groups.set(folder, [...(groups.get(folder) ?? []), file])
  }

  const cards: ImportedFolder[] = []
  for (const [folder, list] of groups) {
    const htmlFile = list.find((file) => /角色卡\.html?$/i.test(file.name))
    const infoFile = list.find((file) => /信息\.json$/i.test(file.name))
    const cover = list.find((file) => /^cover\.(jpe?g|png|webp)$/i.test(file.name)) ?? null
    if (!htmlFile && !infoFile) continue
    const html = htmlFile ? await htmlFile.text() : ""
    const infoRaw = infoFile ? await infoFile.text() : ""
    const info = readJson(infoRaw)
    const lines: string[] = []
    collectText(info, lines)
    cards.push({
      folder,
      name: nameFrom(info, folder),
      info: lines.join("\n").slice(0, 8000) || infoRaw.slice(0, 8000),
      body: htmlToText(html),
      cardUrl: urlFrom(info, html),
      cover,
    })
  }
  return cards.sort((a, b) => a.folder.localeCompare(b.folder, "zh"))
}
