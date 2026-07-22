import { sendDuePosts } from "@/app/actions/posts"

// Triggered by Vercel Cron (see vercel.json). Also callable manually for testing.
export async function GET(req: Request) {
  // If a CRON_SECRET is configured, require it (Vercel sends it as a Bearer token).
  const secret = process.env.CRON_SECRET
  if (secret) {
    const auth = req.headers.get("authorization")
    if (auth !== `Bearer ${secret}`) {
      return new Response("Unauthorized", { status: 401 })
    }
  }

  const result = await sendDuePosts()
  return Response.json({ ok: true, ...result, at: new Date().toISOString() })
}
