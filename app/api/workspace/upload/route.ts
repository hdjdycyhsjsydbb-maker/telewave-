import { NextResponse, type NextRequest } from "next/server"
import { isAuthed } from "@/lib/gate"
import { parseUpload, combineForContext, type ParsedFile } from "@/lib/parse-upload"

export const maxDuration = 30

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024 // 15MB per request

// Parse uploaded md/zip files and return their extracted text.
export async function POST(req: NextRequest) {
  if (!(await isAuthed())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const form = await req.formData()
  const uploaded = form.getAll("files").filter((f): f is File => f instanceof File)
  if (uploaded.length === 0) {
    return NextResponse.json({ error: "没有收到文件" }, { status: 400 })
  }

  const allFiles: ParsedFile[] = []
  const skippedImages: string[] = []
  const skippedOther: string[] = []
  let totalBytes = 0

  for (const file of uploaded) {
    totalBytes += file.size
    if (totalBytes > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: "文件太大，单次上传请控制在 15MB 以内。" }, { status: 413 })
    }
    const bytes = new Uint8Array(await file.arrayBuffer())
    const parsed = parseUpload(file.name, bytes)
    allFiles.push(...parsed.files)
    skippedImages.push(...parsed.skippedImages)
    skippedOther.push(...parsed.skippedOther)
  }

  if (allFiles.length === 0) {
    return NextResponse.json(
      {
        error:
          skippedImages.length > 0
            ? "没有提取到文本内容（只包含图片等二进制文件）。"
            : "没有提取到可读文本。请上传 .md / .txt 文件或包含文本的 .zip 压缩包。",
      },
      { status: 422 },
    )
  }

  const combined = combineForContext(allFiles)
  return NextResponse.json({
    files: allFiles.map((f) => ({ name: f.name, chars: f.text.length })),
    combinedText: combined,
    items: allFiles, // full text per file (for import-as-template)
    skippedImages,
    skippedOther,
  })
}
