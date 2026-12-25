import "server-only"
import { get } from "@vercel/blob"
import { sendMessage, sendPhotoBytes, sendVideoBytes, sendMediaGroupBytes, type TelegramResult } from "@/lib/telegram"
import type { CardButton } from "@/lib/card-format"

/** Parse a stored imageUrls JSON string into a clean pathname array. */
export function parseImageUrls(imageUrls: string | null, fallback?: string | null): string[] {
  let paths: string[] = []
  if (imageUrls) {
    try {
      const parsed = JSON.parse(imageUrls)
      if (Array.isArray(parsed)) paths = parsed.filter((p) => typeof p === "string" && p)
    } catch {
      paths = []
    }
  }
  if (paths.length === 0 && fallback) paths = [fallback]
  return paths
}

/**
 * Deliver a message to Telegram, automatically choosing text / single photo /
 * album based on how many images are attached. Images are private Blob
 * pathnames whose bytes are streamed and uploaded to Telegram directly.
 */
function buttonMarkup(buttons?: CardButton[]) {
  if (!buttons?.length) return undefined
  const rows: CardButton[][] = []
  for (let i = 0; i < buttons.length; i += 3) rows.push(buttons.slice(i, i + 3))
  return {
    disable_web_page_preview: true,
    reply_markup: {
      inline_keyboard: rows.map((row) => row.map((button) => ({ text: button.text, url: button.url }))),
    },
  }
}

export async function deliverContent(
  token: string,
  chatId: string | number,
  content: string,
  imageUrls: string | null,
  fallbackImage?: string | null,
  buttons?: CardButton[],
): Promise<TelegramResult<{ message_id: number }>> {
  const pathnames = parseImageUrls(imageUrls, fallbackImage)

  // Fetch bytes for each image from the private Blob store.
  const photos: { bytes: Uint8Array; filename: string }[] = []
  for (const p of pathnames) {
    const blob = await get(p, { access: "private" })
    if (blob) {
      const bytes = new Uint8Array(await new Response(blob.stream).arrayBuffer())
      photos.push({ bytes, filename: p.split("/").pop() || "image.png" })
    }
  }

  if (photos.length > 1) {
    return sendMediaGroupBytes(token, chatId, photos, content || undefined)
  }
  if (photos.length === 1) {
    return sendPhotoBytes(token, chatId, photos[0].bytes, photos[0].filename, content || undefined)
  }
  if (pathnames.length > 0) {
    // Images were expected but none could be read from Blob.
    return { ok: false, error: "配图读取失败" }
  }
  return sendMessage(token, chatId, content, buttonMarkup(buttons))
}

export async function deliverCardPost(
  token: string,
  chatId: string | number,
  content: string,
  mediaPath: string | null,
  mediaKind: string | null,
  buttons?: CardButton[],
): Promise<TelegramResult<{ message_id: number }>> {
  if (!mediaPath || !mediaPath.startsWith("cards/")) {
    return sendMessage(token, chatId, content, buttonMarkup(buttons))
  }
  const blob = await get(mediaPath, { access: "private" })
  if (!blob) return { ok: false, error: "配图读取失败" }
  const bytes = new Uint8Array(await new Response(blob.stream).arrayBuffer())
  const filename = mediaPath.split("/").pop() || (mediaKind === "video" ? "clip.mp4" : "cover.png")
  const markup = buttonMarkup(buttons)?.reply_markup
  const caption = content.length <= 1024 ? content : undefined
  const sent =
    mediaKind === "video"
      ? await sendVideoBytes(token, chatId, bytes, filename, caption, caption ? markup : undefined)
      : await sendPhotoBytes(token, chatId, bytes, filename, caption, caption ? markup : undefined)
  if (!sent.ok || caption) return sent
  const follow = await sendMessage(token, chatId, content, buttonMarkup(buttons))
  return follow.ok ? sent : follow
}
