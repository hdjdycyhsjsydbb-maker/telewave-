"use client"

import { useActionState } from "react"
import { useFormStatus } from "react-dom"
import { Send, Lock } from "lucide-react"
import { loginAction } from "@/app/actions/gate"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" className="w-full" size="lg" disabled={pending}>
      {pending ? "进入中…" : "进入工作台"}
    </Button>
  )
}

export function LoginForm() {
  const [state, formAction] = useActionState(loginAction, null as { error?: string } | null)

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <Send className="size-7" />
          </div>
          <h1 className="text-2xl font-semibold text-foreground">TeleWave 运营台</h1>
          <p className="mt-2 text-pretty text-sm text-muted-foreground">
            这是私人工作台，只有知道访问密码的人能进入
          </p>
        </div>

        <form action={formAction} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex flex-col gap-2">
            <label htmlFor="password" className="text-sm font-medium text-foreground">
              访问密码
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                name="password"
                type="password"
                autoFocus
                required
                placeholder="请输入访问密码"
                className="pl-9"
              />
            </div>
          </div>

          {state?.error ? (
            <p className="text-sm text-destructive" role="alert">
              {state.error}
            </p>
          ) : null}

          <SubmitButton />

          <p className="text-center text-xs text-muted-foreground">
            登录后 7 天内免密码，退出可在侧边栏底部操作
          </p>
        </form>
      </div>
    </div>
  )
}
