// ZenCreator public API client for text-to-image generation.
// Async flow: start a generation, poll until done, fetch the output URL.
// Docs: https://api.zencreator.pro/api/public/docs

const BASE = "https://api.zencreator.pro/api/public/v1"

type GenerationStatus = "queued" | "processing" | "succeeded" | "partial" | "failed"

type GenerationResponse = {
  id: string
  status: GenerationStatus
  error?: string | null
}

type ResultOutput = {
  url?: string
  download_url?: string
  type?: string
}

type ResultResponse = {
  outputs?: ResultOutput[]
}

function authHeaders() {
  const key = process.env.ZENCREATOR_API_KEY
  if (!key) throw new Error("缺少 ZENCREATOR_API_KEY，请在项目环境变量中配置")
  return { Authorization: `Bearer ${key}` }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Generate an image from a text prompt via ZenCreator (GENERAL_SFW model).
 * Returns the raw image bytes so the caller can persist them however it likes.
 */
export async function zenGenerateImage(
  prompt: string,
  opts: { ratio?: string; negativePrompt?: string; model?: string } = {},
): Promise<{ bytes: Uint8Array; contentType: string }> {
  // 1) Start the generation.
  const startRes = await fetch(`${BASE}/generations`, {
    method: "POST",
    headers: { ...authHeaders(), "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({
      tool: "by_prompt",
      input: {
        positive_prompt: prompt,
        negative_prompt: opts.negativePrompt ?? "",
        model: opts.model ?? "GENERAL_SFW",
        ratio: opts.ratio ?? "16:9",
        mode: "quality",
        batch_size: 1,
      },
    }),
  })

  if (!startRes.ok) {
    const detail = await safeError(startRes)
    throw new Error(`ZenCreator 发起生成失败 (${startRes.status}): ${detail}`)
  }

  const started = (await startRes.json()) as GenerationResponse
  const id = started.id
  if (!id) throw new Error("ZenCreator 未返回生成任务 ID")

  // 2) Poll until finished (or timeout ~2.5 min).
  const maxAttempts = 30
  let status: GenerationStatus = started.status ?? "queued"
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (status === "succeeded" || status === "partial") break
    if (status === "failed") break
    await sleep(5000)
    const pollRes = await fetch(`${BASE}/generations/${id}`, {
      headers: authHeaders(),
      cache: "no-store",
    })
    if (!pollRes.ok) continue
    const poll = (await pollRes.json()) as GenerationResponse
    status = poll.status
    if (status === "failed") {
      throw new Error(`ZenCreator 生成失败: ${poll.error ?? "未知错误"}`)
    }
  }

  if (status !== "succeeded" && status !== "partial") {
    throw new Error("ZenCreator 生成超时，请稍后重试")
  }

  // 3) Fetch the output URL.
  const resultRes = await fetch(`${BASE}/generations/${id}/result`, {
    headers: authHeaders(),
    cache: "no-store",
  })
  if (!resultRes.ok) {
    const detail = await safeError(resultRes)
    throw new Error(`ZenCreator 获取结果失败 (${resultRes.status}): ${detail}`)
  }
  const result = (await resultRes.json()) as ResultResponse
  const output = result.outputs?.find((o) => o.download_url || o.url)
  const url = output?.download_url || output?.url
  if (!url) throw new Error("ZenCreator 结果中未找到图片 URL")

  // 4) Download the image bytes.
  const imgRes = await fetch(url, { cache: "no-store" })
  if (!imgRes.ok) throw new Error(`下载 ZenCreator 图片失败 (${imgRes.status})`)
  const contentType = imgRes.headers.get("content-type") || "image/png"
  const bytes = new Uint8Array(await imgRes.arrayBuffer())
  return { bytes, contentType }
}

async function safeError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: { message?: string } }
    return data.error?.message ?? JSON.stringify(data)
  } catch {
    return res.statusText
  }
}
