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

function withPath(file: File, path: string) {
  Object.defineProperty(file, "webkitRelativePath", { value: path })
  return file
}

async function readEntries(reader: FileSystemDirectoryReader) {
  const all: FileSystemEntry[] = []
  let batch: FileSystemEntry[] = []
  do {
    batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject))
    all.push(...batch)
  } while (batch.length > 0)
  return all
}

async function walkEntry(entry: FileSystemEntry, prefix: string, out: File[]) {
  if (entry.isFile) {
    const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject))
    out.push(withPath(file, `${prefix}${file.name}`))
    return
  }
  if (!entry.isDirectory) return
  const children = await readEntries((entry as FileSystemDirectoryEntry).createReader())
  for (const child of children) await walkEntry(child, `${prefix}${entry.name}/`, out)
}

export async function filesFromDrop(items: DataTransferItemList) {
  const entries = Array.from(items)
    .map((item) => item.webkitGetAsEntry?.() ?? null)
    .filter((entry): entry is FileSystemEntry => Boolean(entry))
  if (entries.length === 0) return Array.from(items).flatMap((item) => item.getAsFile() ?? [])
  const files: File[] = []
  for (const entry of entries) await walkEntry(entry, "", files)
  return files
}

function clean(value: string) {
  return value.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim()
}

function htmlToText(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html")
  doc.querySelectorAll("script,style,noscript").forEach((node) => node.remove())
  const story = [
    doc.querySelector("h1")?.textContent,
    doc.querySelector(".hero-sub")?.textContent,
    ...Array.from(doc.querySelectorAll(".story p, .c-name, .c-age, .c-role, .c-meta, .char-main p")).map((node) => node.textContent),
  ]
    .map((part) => clean(part || ""))
    .filter(Boolean)
    .join("\n\n")
  if (story.length > 80) return story.slice(0, 8000)
  return clean(doc.body?.innerText || "").slice(0, 8000)
}

function readJson(raw: string) {
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return null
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

function textField(row: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = row[key]
    if (typeof value === "string" && value.trim() && !value.startsWith("data:")) return value.trim()
  }
  return ""
}

function bornFrom(info: unknown) {
  if (!info || typeof info !== "object") return ""
  const row = info as Record<string, unknown>
  for (const [key, value] of Object.entries(row)) {
    if (!/创建|诞生|create|created|birth|born|首次发布/i.test(key)) continue
    if (typeof value === "string" || typeof value === "number") return String(value)
  }
  return ""
}

function urlFrom(info: unknown) {
  if (!info || typeof info !== "object") return ""
  return textField(info as Record<string, unknown>, ["detail_url", "card_url", "cardUrl", "url", "link"])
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
    const row = info && typeof info === "object" ? (info as Record<string, unknown>) : {}
    const title = textField(row, ["title", "name", "角色名", "名称"]) || nameFrom(info, folder)
    const description = textField(row, ["description"])
    const extra = textField(row, ["detail_description"])
    const cardUrl = urlFrom(info)
    const bornAt = bornFrom(info)
    cards.push({
      folder,
      name: title,
      info: [`标题：${title}`, description ? `简介：${description}` : "", extra ? `补充：${extra}` : "", bornAt ? `诞生时间：${bornAt}` : "", cardUrl ? `打开链接：${cardUrl}` : ""]
        .filter(Boolean)
        .join("\n")
        .slice(0, 8000),
      body: htmlToText(html),
      cardUrl,
      cover,
    })
  }
  return cards.sort((a, b) => a.folder.localeCompare(b.folder, "zh"))
}
