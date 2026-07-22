import { experimental_generateImage as generateImage } from "ai"
import { put } from "@vercel/blob"
import { atlas, IMAGE_MODEL } from "@/lib/ai"

// TEMP debug route: verify the real image path end-to-end (generate + Blob upload).
export async function GET() {
  try {
    const { image } = await generateImage({
      model: atlas.imageModel(IMAGE_MODEL),
      prompt: "clean modern flat-vector illustration of a friendly robot mascot, no text",
    })
    const buffer = Buffer.from(image.base64, "base64")
    const blob = await put(`debug/${Date.now()}.png`, buffer, {
      access: "public",
      contentType: image.mediaType ?? "image/png",
    })
    return Response.json({ ok: true, url: blob.url, mediaType: image.mediaType })
  } catch (err) {
    return Response.json({ ok: false, error: err instanceof Error ? err.message : String(err) })
  }
}
