import "server-only"
import { cookies } from "next/headers"

// 访问密码（直接写在代码里）
export const ACCESS_PASSWORD = "139679Lwm"

// 单一所有者：所有数据归属这个固定 ID
export const OWNER_ID = "owner"

const COOKIE_NAME = "tw_access"
// 登录后写入 cookie 的令牌值（与密码解耦，避免明文存 cookie）
const SESSION_TOKEN = "tw-" + Buffer.from(ACCESS_PASSWORD).toString("base64")
// 免密天数
const MAX_AGE = 60 * 60 * 24 * 7

export async function isAuthed() {
  const store = await cookies()
  return store.get(COOKIE_NAME)?.value === SESSION_TOKEN
}

export async function signIn(password: string) {
  if (password !== ACCESS_PASSWORD) return false
  const store = await cookies()
  store.set(COOKIE_NAME, SESSION_TOKEN, {
    httpOnly: true,
    sameSite: "none",
    secure: true,
    maxAge: MAX_AGE,
    path: "/",
  })
  return true
}

export async function signOut() {
  const store = await cookies()
  store.delete(COOKIE_NAME)
}
