import { db, ensureSchema } from '../../db'

export const runtime = 'edge'

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const owner = request.headers.get('x-owner') ?? ''
  if (owner.length < 8) return Response.json({ error: 'missing_owner' }, { status: 400 })

  const { id } = await context.params
  const database = db()
  await ensureSchema(database)

  const snippet = await database
    .prepare('SELECT id, title, text, chars_in, chars_out, share_code, created_at FROM snippets WHERE id = ? AND owner = ?')
    .bind(id, owner)
    .first<{ id: string; title: string; text: string; chars_in: number; chars_out: number; share_code: string; created_at: number }>()

  if (!snippet) return Response.json({ error: 'not_found' }, { status: 404 })

  const transforms = await database
    .prepare('SELECT transform FROM snippet_transforms WHERE snippet_id = ? ORDER BY position')
    .bind(id)
    .all<{ transform: string }>()

  return Response.json({ snippet, transforms: (transforms.results ?? []).map((row) => row.transform) })
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const owner = request.headers.get('x-owner') ?? ''
  if (owner.length < 8) return Response.json({ error: 'missing_owner' }, { status: 400 })

  const { id } = await context.params
  const database = db()
  await ensureSchema(database)

  const owned = await database.prepare('SELECT id FROM snippets WHERE id = ? AND owner = ?').bind(id, owner).first<{ id: string }>()
  if (!owned) return Response.json({ error: 'not_found' }, { status: 404 })

  await database.batch([
    database.prepare('DELETE FROM snippet_transforms WHERE snippet_id = ?').bind(id),
    database.prepare('DELETE FROM snippets WHERE id = ? AND owner = ?').bind(id, owner)
  ])

  return Response.json({ deleted: true, id })
}
