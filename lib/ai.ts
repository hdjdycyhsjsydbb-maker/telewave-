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

// Character-card cleanup uses the user's UncensoredLLM account.
// https://uncensoredllm.ai/docs — OpenAI-compatible, key from the billing console.
export const uncensored = createOpenAICompatible({
  name: "uncensoredllm",
  baseURL: "https://api.uncensoredllm.ai/v1",
  apiKey: process.env.UNCENSOREDLLM_API_KEY ?? "",
})

export const CARD_MODEL = "gpt-6.1-sol-uncensored"

export function hasUncensoredKey() {
  return Boolean(process.env.UNCENSOREDLLM_API_KEY)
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
