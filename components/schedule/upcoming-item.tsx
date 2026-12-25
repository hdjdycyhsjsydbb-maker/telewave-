"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { deleteCardPost } from "@/app/actions/cards"
import { deletePost } from "@/app/actions/posts"
import { PostDetail } from "@/components/schedule/post-detail"

export function UpcomingItem({
  source,
  recordId,
  title,
  time,
  content,
}: {
  source: "card" | "post"
  recordId: number
  title: string
  time: string
  content: string
}) {
  const router = useRouter()
  const [gone, setGone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function remove() {
    setError(null)
    const res = source === "card" ? await deleteCardPost(recordId) : await deletePost(recordId)
    if (!res.ok) {
      setError("error" in res ? res.error ?? "删除失败" : "删除失败")
      return
    }
    setGone(true)
    router.refresh()
  }

  if (gone) return null

  return (
    <div className="border-b border-border pb-4 last:border-0 last:pb-0">
      <PostDetail title={title} time={time} content={content} onDelete={remove}>
        <span className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-foreground">{title}</span>
          <span className="shrink-0 text-xs text-muted-foreground">{time}</span>
        </span>
        <span className="mt-2 line-clamp-2 text-pretty text-sm text-muted-foreground">{content}</span>
      </PostDetail>
      <div className="mt-2 flex items-center justify-between gap-3">
        <button type="button" className="text-sm text-destructive hover:underline" onClick={remove}>
          删除
        </button>
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
      </div>
    </div>
  )
}
