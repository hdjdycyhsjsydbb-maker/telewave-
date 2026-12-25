"use client"

import { useRef } from "react"

export function PostDetail({
  title,
  time,
  content,
  onDelete,
  children,
}: {
  title: string
  time: string
  content: string
  onDelete?: () => void
  children: React.ReactNode
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  return (
    <>
      <button
        type="button"
        className="w-full rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => dialogRef.current?.showModal()}
      >
        {children}
        <span className="mt-1 block text-xs text-muted-foreground">点击即可查看详情</span>
      </button>
      <dialog
        ref={dialogRef}
        className="w-[min(40rem,calc(100%-2rem))] rounded-lg border border-border bg-card p-0 text-card-foreground backdrop:bg-foreground/40"
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current?.close()
        }}
      >
        <div className="flex flex-col gap-3 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-base font-semibold text-foreground">{title}</p>
              <p className="mt-1 text-sm text-muted-foreground">发布时间：{time}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {onDelete ? (
                <button
                  type="button"
                  className="rounded-md px-2 py-1 text-sm text-destructive hover:bg-secondary"
                  onClick={() => {
                    dialogRef.current?.close()
                    onDelete()
                  }}
                >
                  删除
                </button>
              ) : null}
              <button
                type="button"
                className="rounded-md px-2 py-1 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
                onClick={() => dialogRef.current?.close()}
              >
                关闭
              </button>
            </div>
          </div>
          <p className="max-h-[60vh] overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-foreground">{content}</p>
        </div>
      </dialog>
    </>
  )
}
