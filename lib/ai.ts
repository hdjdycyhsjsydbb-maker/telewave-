import { createOpenAICompatible } from "@ai-sdk/openai-compatible"

// AtlasCloud is an OpenAI-compatible endpoint. Models are referenced like
// "xai/grok-4.5" (text) and "google/gemini-2.5-flash-image" (image).
export const atlas = createOpenAICompatible({
  name: "atlascloud",
  baseURL: "https://api.atlascloud.ai/v1",
  apiKey: process.env.ATLASCLOUD_API_KEY ?? "",
})

// Default text model used across the app.
// (Image generation is handled separately by ZenCreator — see lib/zencreator.ts.)
export const TEXT_MODEL = "xai/grok-4.5"

export function hasAtlasKey() {
  return Boolean(process.env.ATLASCLOUD_API_KEY)
}

// The console curl stores the working key inside CURL_AUTH_HEADER.
// The separate key field was a different, rejected value.
function uncensoredKey() {
  const header = process.env.CURL_AUTH_HEADER ?? ""
  const embedded = header.match(/sk-ullm-[A-Za-z0-9_-]+/)?.[0]
  if (embedded) return embedded
  const bearer = header.match(/bearer\s+(\S+)/i)?.[1]
  if (bearer) return bearer.replace(/^["']|["']$/g, "")
  return process.env.UNCENSOREDLLM_API_KEY ?? ""
}

function uncensoredFetch(input: RequestInfo | URL, init?: RequestInit) {
  const headers = new Headers(init?.headers)
  const key = uncensoredKey()
  if (key) headers.set("Authorization", `Bearer ${key}`)
  return fetch(input, { ...init, headers })
}

// Character-card cleanup uses the user's UncensoredLLM account.
// https://uncensoredllm.ai/docs — OpenAI-compatible.
export const uncensored = createOpenAICompatible({
  name: "uncensoredllm",
  baseURL: "https://api.uncensoredllm.ai/v1",
  apiKey: "request-time",
  fetch: uncensoredFetch,
})

export const CARD_MODEL = "gpt-6.1-sol-uncensored"

export function hasUncensoredKey() {
  return Boolean(uncensoredKey())
}

/**
 * Extract the first JSON value (object or array) from a model response that may
 * include markdown code fences or extra prose. Returns null if none found.
 */
export function extractJson<T = unknown>(text: string): T | null {
  if (!text) return null
  // Strip ```json ... ``` fences if present.
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const body = fenced ? fenced[1] : text
  // Find the first { or [ and matching last } or ].
  const start = body.search(/[[{]/)
  if (start === -1) return null
  const open = body[start]
  const close = open === "{" ? "}" : "]"
  const end = body.lastIndexOf(close)
  if (end <= start) return null
  const slice = body.slice(start, end + 1)
  try {
    return JSON.parse(slice) as T
  } catch {
    return null
  }
}
