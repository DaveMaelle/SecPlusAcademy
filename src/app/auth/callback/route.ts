import { NextResponse, type NextRequest } from 'next/server'
import { db } from '@/lib/server/supabase'

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code'); const next = request.nextUrl.searchParams.get('next') ?? '/'; const to = request.nextUrl.clone(); to.search = ''
  to.pathname = /^\/(?![/\\])/.test(next) ? next : '/'
  if (!code || (await (await db()).auth.exchangeCodeForSession(code)).error) { to.pathname = '/login'; to.search = '?error=link' }
  return NextResponse.redirect(to)
}
