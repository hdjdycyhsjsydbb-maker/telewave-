"use client"

import { useRef, useState } from "react"
import { upload } from "@vercel/blob/client"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { generateCardImage } from "@/app/actions/cards"

export type CardMediaValue = { path: string; kind: "image" | "video" } | null

export function CardMediaControl({
  value,
  disabled,
  onChange,
}: {
  value: CardMediaValue
  disabled?: boolean
  onChange: (value: CardMediaValue) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [prompt, setPrompt] = useState("")
  const [busy, setBusy] = useState<"generate" | "upload" | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function generate() {
    setBusy("generate")
    setError(null)
    const res = await generateCardImage(prompt)
    setBusy(null)
    if (!res.ok) {
      setError(res.error)
      return
    }
    onChange({ path: res.path, kind: "image" })
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    const kind = file.type.startsWith("video/") ? "video" : "image"
    if (kind === "image" && !file.type.startsWith("image/")) {
      setError("只接受图片或视频。")
      return
    }
    setBusy("upload")
    setError(null)
    try {
      const blob = await upload(`cards/${Date.now()}-${file.name}`, file, {
        access: "private",
        handleUploadUrl: "/api/cards/upload",
      })
      onChange({ path: blob.pathname, kind })
    } catch (err) {
      setError(err instanceof Error ? err.message : "上传失败")
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {value ? (
        value.kind === "video" ? (
          <video className="max-h-48 w-full rounded-md bg-muted" controls src={`/api/media?pathname=${encodeURIComponent(value.path)}`} />
        ) : (
          <img
            className="max-h-48 w-full rounded-md object-cover"
            alt="这条帖子的配图"
            src={`/api/media?pathname=${encodeURIComponent(value.path)}`}
          />
        )
      ) : (
        <p className="text-xs text-muted-foreground">每条帖子可以带 1 张图或 1 段视频。图片按你写的提示词生成。</p>
      )}
      <Textarea
        value={prompt}
        disabled={disabled || busy !== null}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="写生图提示词"
        aria-label="生图提示词"
        className="min-h-20"
      />
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="secondary" disabled={disabled || busy !== null || !prompt.trim()} onClick={generate}>
          {busy === "generate" ? "正在生成…" : "用提示词生成图片"}
        </Button>
        <Button type="button" size="sm" variant="secondary" disabled={disabled || busy !== null} onClick={() => inputRef.current?.click()}>
          {busy === "upload" ? "正在上传…" : "上传图片或视频"}
        </Button>
        {value ? (
          <Button type="button" size="sm" variant="secondary" disabled={disabled || busy !== null} onClick={() => onChange(null)}>
            移除
          </Button>
        ) : null}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
        className="sr-only"
        aria-label="上传一张图片或一段视频"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ""
          void onFile(file)
        }}
      />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  )
}
