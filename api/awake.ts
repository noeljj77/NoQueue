/**
 * Asked once a day by Vercel (see vercel.json). A free Supabase project is
 * paused after a week without use, and a visitor would find the site broken.
 */
export async function GET(): Promise<Response> {
  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) return new Response('not configured', { status: 500 })
  const answer = await fetch(`${url}/rest/v1/rpc/awake`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: '{}',
    signal: AbortSignal.timeout(8000),
  }).catch(() => null)
  return new Response(answer?.ok ? 'awake' : 'no answer', { status: answer?.ok ? 200 : 502 })
}
