import { cachedRead, db, ensureSchema } from '../../db'

export const runtime = 'edge'

export async function GET(_request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params
  if (!/^[a-z0-9]{8}$/.test(code)) return Response.json({ error: 'bad_code' }, { status: 400 })

  const payload = await cachedRead('sift.saiff.cyou', `share:${code}`, async () => {
    const database = db()
    await ensureSchema(database)

    const snippet = await database
      .prepare('SELECT id, title, text, chars_in, chars_out, share_code, created_at FROM snippets WHERE share_code = ?')
      .bind(code)
      .first<{ id: string; title: string; text: string; chars_in: number; chars_out: number; share_code: string; created_at: number }>()

    if (!snippet) return null

    const transforms = await database
      .prepare('SELECT transform FROM snippet_transforms WHERE snippet_id = ? ORDER BY position')
      .bind(snippet.id)
      .all<{ transform: string }>()

    return { snippet, transforms: (transforms.results ?? []).map((row) => row.transform) }
  })

  if (!payload) return Response.json({ error: 'not_found' }, { status: 404 })
  return Response.json(payload)
}
