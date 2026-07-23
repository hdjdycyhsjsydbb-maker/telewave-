import { unzipSync } from "fflate"

// Extensions we treat as readable text inside archives / direct uploads.
const TEXT_EXT = new Set([
  "md", "markdown", "txt", "text", "csv", "tsv", "json", "yaml", "yml",
  "html", "htm", "xml", "rtf", "log", "srt", "vtt",
])

const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "ico", "avif", "tiff"])

export type ParsedFile = { name: string; text: string }
export type ParseResult = {
  files: ParsedFile[]
  skippedImages: string[]
  skippedOther: string[]
}

const MAX_TEXT_PER_FILE = 200_000 // ~200k chars per file guard

function ext(name: string): string {
  const i = name.lastIndexOf(".")
  return i >= 0 ? name.slice(i + 1).toLowerCase() : ""
}

function isProbablyBinary(bytes: Uint8Array): boolean {
  // Heuristic: a NUL byte in the first 1KB usually means binary.
  const len = Math.min(bytes.length, 1024)
  for (let i = 0; i < len; i++) {
    if (bytes[i] === 0) return true
  }
  return false
}

function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes)
  } catch {
    return ""
  }
}

/**
 * Extract readable text from a single uploaded file (md/txt/zip/...).
 * - Text files: decoded as UTF-8.
 * - Zip archives: every text entry decoded; images and other binaries skipped.
 */
export function parseUpload(filename: string, bytes: Uint8Array): ParseResult {
  const result: ParseResult = { files: [], skippedImages: [], skippedOther: [] }
  const e = ext(filename)

  if (e === "zip") {
    let entries: Record<string, Uint8Array>
    try {
      entries = unzipSync(bytes)
    } catch {
      return result
    }
    // Sort for stable, readable ordering.
    for (const path of Object.keys(entries).sort()) {
      // Skip directories and macOS metadata junk.
      if (path.endsWith("/") || path.includes("__MACOSX") || path.split("/").pop()?.startsWith(".")) {
        continue
      }
      const entryBytes = entries[path]
      const entryExt = ext(path)
      if (IMAGE_EXT.has(entryExt)) {
        result.skippedImages.push(path)
        continue
      }
      if (TEXT_EXT.has(entryExt) || (!entryExt && !isProbablyBinary(entryBytes))) {
        const text = decodeText(entryBytes).slice(0, MAX_TEXT_PER_FILE).trim()
        if (text) result.files.push({ name: path, text })
      } else {
        result.skippedOther.push(path)
      }
    }
    return result
  }

  // Direct single file.
  if (IMAGE_EXT.has(e)) {
    result.skippedImages.push(filename)
    return result
  }
  if (TEXT_EXT.has(e) || (!e && !isProbablyBinary(bytes))) {
    const text = decodeText(bytes).slice(0, MAX_TEXT_PER_FILE).trim()
    if (text) result.files.push({ name: filename, text })
  } else {
    result.skippedOther.push(filename)
  }
  return result
}

/** Combine parsed files into a single context string for the AI. */
export function combineForContext(files: ParsedFile[]): string {
  return files
    .map((f) => `===== 文件：${f.name} =====\n${f.text}`)
    .join("\n\n")
}
