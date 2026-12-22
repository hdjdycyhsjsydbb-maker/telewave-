import { handleUpload, type HandleUploadBody } from "@vercel/blob/client"
import { NextResponse } from "next/server"
import { isAuthed } from "@/lib/gate"

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/webm"]

export async function POST(request: Request): Promise<NextResponse> {
  if (!(await isAuthed())) return NextResponse.json({ error: "未登录" }, { status: 401 })
  const body = (await request.json()) as HandleUploadBody
  try {
    const json = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith("cards/")) throw new Error("只能上传到角色卡目录")
        return {
          allowedContentTypes: TYPES,
          maximumSizeInBytes: 20 * 1024 * 1024,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ scope: "cards" }),
        }
      },
      onUploadCompleted: async () => undefined,
    })
    return NextResponse.json(json)
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "上传失败" }, { status: 400 })
  }
}
