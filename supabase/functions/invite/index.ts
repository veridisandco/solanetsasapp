// Gives a listed person their sign-in account and a one-time link to choose their password.
// Called by the Admin page with { email }; the admin passes the link on. Deployed with verify_jwt off:
// the caller is checked below. The secret key comes from Supabase itself, never from here.
import { createClient } from 'npm:@supabase/supabase-js@2.118.0'

const url = Deno.env.get('SUPABASE_URL')!
const key = (all: string, legacy: string) =>
  JSON.parse(Deno.env.get(all) ?? '{}').default ?? Deno.env.get(legacy)!
const publishable = key('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY')
const secret = key('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY')
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST'
}
const answer = (status: number, body: unknown) => Response.json(body, { status, headers })

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return answer(405, { error: 'method' })
  try {
    // Who is asking? Checked by the auth server, then against the list of users.
    const token = (request.headers.get('Authorization') ?? '').replace(/^Bearer /i, '')
    if (!token) return answer(401, { error: 'not_signed_in' })
    const caller = createClient(url, publishable, { ...options, global: { headers: { Authorization: `Bearer ${token}` } } })
    const { data: { user } } = await caller.auth.getUser(token)
    if (!user) return answer(401, { error: 'not_signed_in' })
    // Read with the caller's own rights: an inactive admin gets nothing back.
    const me = await caller.from('users').select('role').eq('auth_user_id', user.id).maybeSingle()
    if (me.error) throw me.error
    if (me.data?.role !== 'admin') return answer(403, { error: 'not_admin' })

    const body = await request.json().catch(() => ({}))
    const email = String(body?.email ?? '').trim().toLowerCase()
    const listed = await caller.from('users').select('is_active').eq('email', email).maybeSingle()
    if (listed.error) throw listed.error
    if (!listed.data?.is_active) return answer(400, { error: 'not_listed' })

    // Nothing to confirm by email: only the person given the link can choose the password.
    const admin = createClient(url, secret, options).auth.admin
    const created = await admin.createUser({ email, email_confirm: true })
    if (created.error && created.error.code !== 'email_exists') throw created.error

    // Sends no email. The code works once, and a newer one replaces it.
    const link = await admin.generateLink({ type: 'recovery', email })
    if (link.error) throw link.error
    return answer(200, { token_hash: link.data.properties.hashed_token })
  } catch (error) {
    console.error(error)
    return answer(500, { error: 'failed' })
  }
})
