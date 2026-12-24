import { cachedRead, db, ensureSchema } from '../../api/db'
import { CopyButton } from '../../../src/CopyButton'
import { dict } from '../../../src/i18n'
import { TRANSFORMS } from '../../../src/sift'
import type { Lang } from '../../../src/types'

export const runtime = 'edge'
export const dynamic = 'force-dynamic'

type Row = {
  id: string
  title: string
  text: string
  chars_in: number
  chars_out: number
  share_code: string
  created_at: number
}

export default async function SharedSnippet({
  params,
  searchParams
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<{ lang?: string }>
}) {
  const { code } = await params
  const sp = await searchParams
  const lang: Lang = sp?.lang === 'ar' ? 'ar' : 'en'
  const t = dict[lang]

  const shell = (children: React.ReactNode) => (
    <main dir={lang === 'ar' ? 'rtl' : 'ltr'} className="mx-auto w-full max-w-[820px] px-4 py-7 sm:py-10">
      <div className="flex items-center justify-between gap-3">
        <a href="/" className="head text-[20px]">
          Sift
        </a>
        <a className="btn" href={`/s/${code}${lang === 'ar' ? '' : '?lang=ar'}`}>
          {lang === 'ar' ? 'EN' : 'ع'}
        </a>
      </div>
      {children}
    </main>
  )

  if (!/^[a-z0-9]{8}$/.test(code)) {
    return shell(
      <p className="mt-8 text-[13px]" style={{ color: 'var(--muted)' }}>
        {t.notFound}
      </p>
    )
  }

  const payload = await cachedRead('sift.saiff.cyou', `s:${code}`, async () => {
    const database = db()
    await ensureSchema(database)

    const snippet = await database
      .prepare('SELECT id, title, text, chars_in, chars_out, share_code, created_at FROM snippets WHERE share_code = ?')
      .bind(code)
      .first<Row>()

    if (!snippet) return null

    const rows = await database
      .prepare('SELECT transform FROM snippet_transforms WHERE snippet_id = ? ORDER BY position')
      .bind(snippet.id)
      .all<{ transform: string }>()

    return { snippet, applied: (rows.results ?? []).map((row) => row.transform) }
  })

  const snippet = payload?.snippet ?? null

  if (!snippet) {
    return shell(
      <p className="mt-8 text-[13px]" style={{ color: 'var(--muted)' }}>
        {t.notFound}
      </p>
    )
  }

  const applied = payload?.applied ?? []

  return shell(
    <>
      <h1 className="head mt-6 text-[22px]" dir="auto">
        {snippet.title}
      </h1>
      <p className="fig mt-1 text-[11px]" style={{ color: 'var(--muted)' }}>
        {snippet.chars_in} → {snippet.chars_out} {t.chars} · {new Date(snippet.created_at).toISOString().slice(0, 10)}
      </p>
      <div className="mt-4">
        <CopyButton text={snippet.text} label={t.copy} copiedLabel={t.copied} />
      </div>
      <pre
        className="out mix mt-3"
        dir="auto"
        style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}
      >
        {snippet.text}
      </pre>
      {applied.length ? (
        <>
          <p className="label mt-5">{t.applied}</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {applied.map((id) => {
              const transform = TRANSFORMS.find((item) => item.id === id)
              if (!transform) return null
              return (
                <li
                  key={id}
                  className="border px-2 py-1 text-[11px]"
                  style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}
                >
                  {lang === 'ar' ? transform.ar : transform.en}
                </li>
              )
            })}
          </ul>
        </>
      ) : null}
    </>
  )
}
