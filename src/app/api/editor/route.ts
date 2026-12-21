import { NextRequest, NextResponse } from 'next/server'
import { editorSessionResponse, hasEditorSession, isEditorRequest } from '@/lib/api-auth'
import { checkRateLimit, requestAddress } from '@/lib/rate-limit'

export async function GET(req: NextRequest) {
  return NextResponse.json({ editing: hasEditorSession(req) }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(req: NextRequest) {
  if (!isEditorRequest(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  if (!(await checkRateLimit('editor', requestAddress(req), 10))) {
    return NextResponse.json({ error: 'Too many attempts. Try again in a minute.' }, { status: 429 })
  }

  // Only a JSON string is accepted. A null value is reserved for logout.
  const password: unknown = await req.json().catch(() => null)
  if (typeof password !== 'string' || password.length > 256) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  return editorSessionResponse(password)
}

export async function DELETE(req: NextRequest) {
  if (!isEditorRequest(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  return editorSessionResponse(null)
}
