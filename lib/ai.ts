import { createOpenAICompatible } from "@ai-sdk/openai-compatible"

// AtlasCloud is an OpenAI-compatible endpoint. Models are referenced like
// "xai/grok-4.5" (text) and "google/gemini-2.5-flash-image" (image).
export const atlas = createOpenAICompatible({
  name: "atlascloud",
  baseURL: "https://api.atlascloud.ai/v1",
  apiKey: process.env.ATLASCLOUD_API_KEY ?? "",
})

// Default text model used across the app.
export const TEXT_MODEL = "xai/grok-4.5"
// Image model. Uses the standard /images/generations endpoint on AtlasCloud.
// NOTE: the Gemini image models 500 on AtlasCloud; gpt-image-2 works reliably.
export const IMAGE_MODEL = "openai/gpt-image-2"

export function hasAtlasKey() {
  return Boolean(process.env.ATLASCLOUD_API_KEY)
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
