import "server-only"
import { createHash, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"

// 单一所有者：所有数据归属这个固定 ID
export const OWNER_ID = "owner"

const COOKIE_NAME = "tw_access"
const MAX_AGE = 60 * 60 * 24 * 7

function accessPassword() {
  const raw = (process.env.ACCESS_PASSWORD ?? "").trim()
  const first = raw[0]
  const last = raw[raw.length - 1]
  if ((first === "\"" || first === "'") && first === last) return raw.slice(1, -1).trim()
  return raw
}

function sessionToken(password: string) {
  return createHash("sha256").update(`telewave-access:${password}`).digest("base64url")
}

function sameSecret(input: string, expected: string) {
  const left = Buffer.from(input)
  const right = Buffer.from(expected)
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

export function passwordConfigured() {
  return accessPassword().length > 0
}

export async function isAuthed() {
  const password = accessPassword()
  if (!password) return false
  const store = await cookies()
  return store.get(COOKIE_NAME)?.value === sessionToken(password)
}

export async function signIn(password: string) {
  const expected = accessPassword()
  if (!expected || !sameSecret(password, expected)) return false
  const store = await cookies()
  store.set(COOKIE_NAME, sessionToken(expected), {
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
