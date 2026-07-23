import { sendDuePosts } from "@/app/actions/posts"
import { runAgentOnce } from "@/app/actions/pipeline"

export const dynamic = "force-dynamic"

/**
 * Publish trigger. Meant to be called on a schedule by an external service
 * (e.g. cron-job.org) since Vercel's Hobby plan does not allow frequent crons.
 *
 * Auth: if CRON_SECRET is set, the caller must supply it either as
 *   - an Authorization: Bearer <secret> header, or
 *   - a ?secret=<secret> query parameter (easier for simple cron services).
 * Both GET and POST are accepted so any scheduler can call it.
 */
async function handle(req: Request) {
  const secret = process.env.CRON_SECRET
  if (secret) {
    const url = new URL(req.url)
    const auth = req.headers.get("authorization")
    const qp = url.searchParams.get("secret")
    const ok = auth === `Bearer ${secret}` || qp === secret
    if (!ok) {
      return new Response("Unauthorized", { status: 401 })
    }
  }

  // 1) Send any manually-scheduled posts that are due.
  const posts = await sendDuePosts()
  // 2) Run one autopilot cycle for the AI employee (plans, generates, publishes).
  const agent = await runAgentOnce()

  return Response.json({ ok: true, posts, agent, at: new Date().toISOString() })
}

export async function GET(req: Request) {
  return handle(req)
}

export async function POST(req: Request) {
  return handle(req)
}
