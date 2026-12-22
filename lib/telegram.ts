const API_BASE = "https://api.telegram.org"

export type TelegramResult<T> = { ok: true; result: T } | { ok: false; error: string }

async function call<T>(token: string, method: string, params?: Record<string, unknown>): Promise<TelegramResult<T>> {
  try {
    const res = await fetch(`${API_BASE}/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: params ? JSON.stringify(params) : undefined,
      cache: "no-store",
    })
    const data = (await res.json()) as { ok: boolean; result?: T; description?: string }
    if (!data.ok) return { ok: false, error: data.description || "Telegram API 调用失败" }
    return { ok: true, result: data.result as T }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "网络错误" }
  }
}

/** Send a photo by uploading raw bytes (multipart). Use when the image is not
 * publicly reachable by a URL (e.g. stored in a private Blob store). */
export async function sendPhotoBytes(
  token: string,
  chatId: string | number,
  bytes: Uint8Array,
  filename: string,
  caption?: string,
  replyMarkup?: { inline_keyboard: { text: string; url: string }[][] },
): Promise<TelegramResult<{ message_id: number }>> {
  try {
    const form = new FormData()
    form.append("chat_id", String(chatId))
    if (caption) form.append("caption", caption.slice(0, 1024))
    if (replyMarkup) form.append("reply_markup", JSON.stringify(replyMarkup))
    form.append("photo", new Blob([bytes as BlobPart]), filename)
    const res = await fetch(`${API_BASE}/bot${token}/sendPhoto`, {
      method: "POST",
      body: form,
      cache: "no-store",
    })
    const data = (await res.json()) as { ok: boolean; result?: { message_id: number }; description?: string }
    if (!data.ok) return { ok: false, error: data.description || "Telegram 发送图片失败" }
    return { ok: true, result: data.result as { message_id: number } }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "网络错误" }
  }
}

export async function sendVideoBytes(
  token: string,
  chatId: string | number,
  bytes: Uint8Array,
  filename: string,
  caption?: string,
  replyMarkup?: { inline_keyboard: { text: string; url: string }[][] },
): Promise<TelegramResult<{ message_id: number }>> {
  try {
    const form = new FormData()
    form.append("chat_id", String(chatId))
    if (caption) form.append("caption", caption.slice(0, 1024))
    if (replyMarkup) form.append("reply_markup", JSON.stringify(replyMarkup))
    form.append("video", new Blob([bytes as BlobPart]), filename)
    const res = await fetch(`${API_BASE}/bot${token}/sendVideo`, {
      method: "POST",
      body: form,
      cache: "no-store",
    })
    const data = (await res.json()) as { ok: boolean; result?: { message_id: number }; description?: string }
    if (!data.ok) return { ok: false, error: data.description || "Telegram 发送视频失败" }
    return { ok: true, result: data.result as { message_id: number } }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "网络错误" }
  }
}

/** Send 2-10 photos as a single album (media group) by uploading raw bytes.
 * The caption is attached to the first photo, matching Telegram's album UX.
 * Returns the first message's id. */
export async function sendMediaGroupBytes(
  token: string,
  chatId: string | number,
  photos: { bytes: Uint8Array; filename: string }[],
  caption?: string,
): Promise<TelegramResult<{ message_id: number }>> {
  try {
    const form = new FormData()
    form.append("chat_id", String(chatId))
    const media = photos.slice(0, 10).map((p, i) => ({
      type: "photo",
      media: `attach://photo${i}`,
      ...(i === 0 && caption ? { caption } : {}),
    }))
    form.append("media", JSON.stringify(media))
    photos.slice(0, 10).forEach((p, i) => {
      form.append(`photo${i}`, new Blob([p.bytes as BlobPart]), p.filename)
    })
    const res = await fetch(`${API_BASE}/bot${token}/sendMediaGroup`, {
      method: "POST",
      body: form,
      cache: "no-store",
    })
    const data = (await res.json()) as {
      ok: boolean
      result?: { message_id: number }[]
      description?: string
    }
    if (!data.ok || !data.result || data.result.length === 0) {
      return { ok: false, error: data.description || "Telegram 发送相册失败" }
    }
    return { ok: true, result: { message_id: data.result[0].message_id } }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "网络错误" }
  }
}

export type TelegramBotInfo = {
  id: number
  is_bot: boolean
  first_name: string
  username: string
}

export function getMe(token: string) {
  return call<TelegramBotInfo>(token, "getMe")
}

export type TelegramChat = {
  id: number
  title?: string
  type: "private" | "group" | "supergroup" | "channel"
  username?: string
}

export function getChat(token: string, chatId: string | number) {
  return call<TelegramChat>(token, "getChat", { chat_id: chatId })
}

export function getChatMemberCount(token: string, chatId: string | number) {
  return call<number>(token, "getChatMemberCount", { chat_id: chatId })
}

export function sendMessage(
  token: string,
  chatId: string | number,
  text: string,
  extra?: Record<string, unknown>,
) {
  return call<{ message_id: number }>(token, "sendMessage", { chat_id: chatId, text, ...extra })
}

export function deleteMessage(token: string, chatId: string | number, messageId: number) {
  return call<boolean>(token, "deleteMessage", { chat_id: chatId, message_id: messageId })
}

/** Send a photo by URL, with an optional caption. */
export function sendPhoto(
  token: string,
  chatId: string | number,
  photoUrl: string,
  caption?: string,
  extra?: Record<string, unknown>,
) {
  return call<{ message_id: number }>(token, "sendPhoto", {
    chat_id: chatId,
    photo: photoUrl,
    ...(caption ? { caption } : {}),
    ...extra,
  })
}

/** Send a video by URL, with an optional caption. */
export function sendVideo(
  token: string,
  chatId: string | number,
  videoUrl: string,
  caption?: string,
  extra?: Record<string, unknown>,
) {
  return call<{ message_id: number }>(token, "sendVideo", {
    chat_id: chatId,
    video: videoUrl,
    ...(caption ? { caption } : {}),
    ...extra,
  })
}

/** Permanently ban (kick) a member from a chat. */
export function banChatMember(token: string, chatId: string | number, userId: number) {
  return call<boolean>(token, "banChatMember", { chat_id: chatId, user_id: userId })
}

/** Unban a member so they can rejoin. */
export function unbanChatMember(token: string, chatId: string | number, userId: number) {
  return call<boolean>(token, "unbanChatMember", { chat_id: chatId, user_id: userId, only_if_banned: true })
}

/** Mute a member by removing their send-message permissions. */
export function muteChatMember(token: string, chatId: string | number, userId: number) {
  return call<boolean>(token, "restrictChatMember", {
    chat_id: chatId,
    user_id: userId,
    permissions: { can_send_messages: false },
  })
}

/** Restore a member's default send permissions. */
export function unmuteChatMember(token: string, chatId: string | number, userId: number) {
  return call<boolean>(token, "restrictChatMember", {
    chat_id: chatId,
    user_id: userId,
    permissions: {
      can_send_messages: true,
      can_send_audios: true,
      can_send_documents: true,
      can_send_photos: true,
      can_send_videos: true,
      can_send_other_messages: true,
      can_add_web_page_previews: true,
    },
  })
}

export function setWebhook(token: string, url: string, secretToken: string) {
  return call<boolean>(token, "setWebhook", {
    url,
    secret_token: secretToken,
    allowed_updates: ["message", "chat_member", "my_chat_member"],
  })
}

export function deleteWebhook(token: string) {
  return call<boolean>(token, "deleteWebhook")
}

/** Renders {name}, {username}, {title} placeholders in an automation template. */
export function renderTemplate(
  template: string,
  vars: { name?: string; username?: string; title?: string },
): string {
  return template
    .replace(/\{name\}/g, vars.name || "新成员")
    .replace(/\{username\}/g, vars.username ? `@${vars.username}` : vars.name || "新成员")
    .replace(/\{title\}/g, vars.title || "本群")
}
