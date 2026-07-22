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
