import { TRANSFORM_IDS } from '../../../src/sift'
import { code, db, ensureSchema } from '../db'

export const runtime = 'edge'

type Body = {
  title?: string
  text?: string
  chars_in?: number
  chars_out?: number
  transforms?: string[]
}

function text(value: unknown, max: number) {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

function count(value: unknown, max: number) {
  const n = Math.round(Number(value) || 0)
  return Math.min(max, Math.max(0, n))
}

export async function GET(request: Request) {
  const owner = request.headers.get('x-owner') ?? ''
  if (owner.length < 8) return Response.json({ error: 'missing_owner' }, { status: 400 })

  const database = db()
  await ensureSchema(database)
  const rows = await database
    .prepare(
      `SELECT s.id, s.title, s.share_code, s.chars_in, s.chars_out, s.created_at,
              (SELECT count(*) FROM snippet_transforms t WHERE t.snippet_id = s.id) AS transform_count
         FROM snippets s
        WHERE s.owner = ?
        ORDER BY s.created_at DESC
        LIMIT 60`
    )
    .bind(owner)
    .all<{
      id: string
      title: string
      share_code: string
      chars_in: number
      chars_out: number
      created_at: number
      transform_count: number
    }>()

  return Response.json({ snippets: rows.results ?? [] })
}

export async function POST(request: Request) {
  const owner = request.headers.get('x-owner') ?? ''
  if (owner.length < 8) return Response.json({ error: 'missing_owner' }, { status: 400 })

  let body: Body = {}
  try {
    body = (await request.json()) as Body
  } catch {
    return Response.json({ error: 'bad_json' }, { status: 400 })
  }

  const output = text(body.text, 20000)
  if (!output.trim()) return Response.json({ error: 'empty_text' }, { status: 400 })

  const applied = Array.isArray(body.transforms)
    ? body.transforms.filter((id): id is string => typeof id === 'string' && (TRANSFORM_IDS as string[]).includes(id)).slice(0, 20)
    : []

  const database = db()
  await ensureSchema(database)

  const id = crypto.randomUUID()
  const shareCode = code()
  const now = Date.now()

  const statements = [
    database
      .prepare(
        'INSERT INTO snippets (id, owner, share_code, title, text, chars_in, chars_out, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind(
        id,
        owner,
        shareCode,
        text(body.title, 120) || 'Sifted text',
        output,
        count(body.chars_in, 1000000),
        count(body.chars_out, 1000000),
        now
      ),
    ...applied.map((transform, position) =>
      database
        .prepare('INSERT INTO snippet_transforms (id, snippet_id, position, transform) VALUES (?, ?, ?, ?)')
        .bind(crypto.randomUUID(), id, position, transform)
    )
  ]

  await database.batch(statements)

  return Response.json({
    id,
    share_code: shareCode,
    title: text(body.title, 120) || 'Sifted text',
    chars_out: count(body.chars_out, 1000000),
    transform_count: applied.length,
    created_at: now
  })
}
