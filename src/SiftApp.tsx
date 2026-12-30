'use client'

import { useEffect, useMemo, useState } from 'react'
import { CopyButton } from './CopyButton'
import { dict } from './i18n'
import { TRANSFORMS, runTransforms, stats, type TransformId } from './sift'
import type { Lang, Saved } from './types'

const SAMPLE =
  'مرحبا  بيك  في  Sift!\n' +
  'ده نص فيه    مسافات زيادة، وحروف مخفية، وتطويل: مح\u0640\u0640\u0640مد\n' +
  'الأرقام العربية: \u0661\u0662\u0663\u0664 و \u0665\u0666\n' +
  '<p>وسطر HTML في النص</p>\n' +
  'سطر مكرر\n' +
  'سطر مكرر\n' +
  '\u200Bحرف مخفي في أول السطر'

const uid = () => Math.random().toString(36).slice(2, 10)

function getOwner() {
  const key = 'sift.owner'
  let owner = localStorage.getItem(key)
  if (!owner) {
    owner = `${uid()}${uid()}`
    localStorage.setItem(key, owner)
  }
  return owner
}

export default function SiftApp() {
  const [lang, setLang] = useState<Lang>('en')
  const [dark, setDark] = useState(false)
  const [input, setInput] = useState('')
  const [active, setActive] = useState<TransformId[]>(['invisible', 'tatweel', 'diacritics', 'spaces', 'punct'])
  const [title, setTitle] = useState('')
  const [saved, setSaved] = useState<Saved[]>([])
  const [share, setShare] = useState('')
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [copied, setCopied] = useState(false)
  const owner = useMemo(() => (typeof window === 'undefined' ? '' : getOwner()), [])

  const t = (k: keyof typeof dict.en) => dict[lang][k]

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])

  useEffect(() => {
    let cancelled = false
    if (!owner) return
    void (async () => {
      const res = await fetch('/api/snippets', { headers: { 'x-owner': owner } })
      if (!res.ok || cancelled) return
      const payload = (await res.json()) as { snippets: Saved[] }
      if (!cancelled) setSaved(payload.snippets)
    })()
    return () => {
      cancelled = true
    }
  }, [owner])

  const { output, applied } = useMemo(() => runTransforms(input, active), [input, active])
  const inStats = stats(input)
  const outStats = stats(output)
  const delta = inStats.chars - outStats.chars
  const allOn = active.length === TRANSFORMS.length

  const toggle = (id: TransformId) =>
    setActive((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]))

  const toggleAll = () => setActive(allOn ? [] : TRANSFORMS.map((tr) => tr.id))

  const reload = async (): Promise<Saved[]> => {
    if (!owner) return []
    const res = await fetch('/api/snippets', { headers: { 'x-owner': owner } })
    if (!res.ok) return []
    const payload = (await res.json()) as { snippets: Saved[] }
    setSaved(payload.snippets)
    return payload.snippets
  }

  const save = async () => {
    if (!owner || !output) return
    setStatus('saving')
    setCopied(false)
    let res: Response | null = null
    try {
      res = await fetch('/api/snippets', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-owner': owner },
        body: JSON.stringify({
          title: title || 'Sifted text',
          text: output,
          chars_in: inStats.chars,
          chars_out: outStats.chars,
          transforms: applied
        })
      })
    } catch {
      res = null
    }
    if (!res || !res.ok) {
      setStatus('error')
      return
    }
    const created = (await res.json()) as { share_code: string }
    setShare(`${window.location.origin}/s/${created.share_code}${lang === 'ar' ? '?lang=ar' : ''}`)
    setStatus('saved')
    setTitle('')
    await reload()
  }

  const removeSaved = async (id: string) => {
    if (!owner) return
    const res = await fetch(`/api/snippets/${id}`, { method: 'DELETE', headers: { 'x-owner': owner } })
    if (res.ok) await reload()
  }

  const copyShare = async () => {
    if (!share) return
    try {
      await navigator.clipboard.writeText(share)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 pb-14 pt-5 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--line)' }}>
        <div className="flex items-baseline gap-3">
          <span className="head text-[24px]">Sift</span>
          <span className="text-[11.5px]" style={{ color: 'var(--muted)' }}>
            {t('tagline')}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn"
            onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
            aria-label={lang === 'en' ? 'التبديل للعربية' : 'Switch to English'}
          >
            {lang === 'en' ? 'ع' : 'EN'}
          </button>
          <button type="button" className="btn" onClick={() => setDark(!dark)} aria-label={t('theme')}>
            {dark ? '☀' : '☾'}
          </button>
        </div>
      </header>

      <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_208px_minmax(0,1fr)]">
        <section className="panel">
          <div className="panel-head">
            <span className="label">{t('input')}</span>
            <span className="fig text-[10.5px]" style={{ color: 'var(--muted)' }}>
              {inStats.chars} {t('chars')} · {inStats.words} {t('words')} · {inStats.lines} {t('lines')}
            </span>
          </div>
          <textarea
            className="area mix"
            dir="auto"
            spellCheck={false}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={lang === 'ar' ? 'الصق النص هنا…' : 'Paste the text here…'}
            aria-label={t('input')}
          />
          <div className="flex items-center gap-2 border-t px-2.5 py-2" style={{ borderColor: 'var(--line)' }}>
            <button type="button" className="btn" onClick={() => setInput(SAMPLE)}>
              {t('sample')}
            </button>
            <button type="button" className="btn" onClick={() => setInput('')}>
              {t('clear')}
            </button>
          </div>
        </section>

        <div className="lg:sticky lg:top-4 lg:self-start">
          <div className="panel p-2">
            <div className="flex items-center justify-between gap-2 px-1 pb-2">
              <span className="label">{t('transforms')}</span>
              <button type="button" className="btn" onClick={toggleAll}>
                {allOn ? t('selectNone') : t('selectAll')}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-1">
              {TRANSFORMS.map((transform) => (
                <button
                  key={transform.id}
                  type="button"
                  className="chip"
                  aria-pressed={active.includes(transform.id)}
                  onClick={() => toggle(transform.id)}
                >
                  <span className="chip-mark" aria-hidden="true" />
                  <span className="text-start">{lang === 'ar' ? transform.ar : transform.en}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <section className="panel">
          <div className="panel-head">
            <span className="label">{t('output')}</span>
            <span className="fig text-[10.5px]" style={{ color: 'var(--muted)' }}>
              {outStats.chars} {t('chars')} · {outStats.words} {t('words')}
            </span>
          </div>
          <div
            className="fig flex flex-wrap items-center gap-2 px-2.5 py-2 text-[11px]"
            style={{ borderBottom: '1px solid var(--line)', color: 'var(--muted)' }}
          >
            <span dir="ltr" style={{ unicodeBidi: 'isolate' }}>
              {inStats.chars} → {outStats.chars}
            </span>
            <span style={{ color: delta > 0 ? 'var(--accent)' : delta < 0 ? 'var(--teal)' : 'var(--muted)' }}>
              {delta === 0 ? t('unchanged') : `${delta > 0 ? '−' : '+'}${Math.abs(delta)} ${delta > 0 ? t('removed') : t('added')}`}
            </span>
            {applied.length ? (
              <span className="ms-auto" style={{ color: 'var(--teal)' }}>
                {applied.length} {t('applied')}
              </span>
            ) : null}
          </div>
          <pre className="out mix" dir="auto" aria-label={t('output')}>
            {output}
          </pre>
          <div className="flex flex-wrap items-center gap-2 border-t px-2.5 py-2" style={{ borderColor: 'var(--line)' }}>
            <CopyButton text={output} label={t('copy')} copiedLabel={t('copied')} />
            <input
              className="field mix flex-1"
              dir="auto"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('titlePlaceholder')}
              aria-label={t('title')}
              maxLength={120}
            />
            <button type="button" className="btn btn-solid" onClick={save} disabled={!output || status === 'saving'}>
              {status === 'saving' ? t('saving') : t('save')}
            </button>
            {share ? (
              <button type="button" className="btn" onClick={copyShare}>
                {copied ? t('copied') : t('share')}
              </button>
            ) : null}
          </div>
          {status === 'error' ? (
            <p className="px-2.5 pb-2 text-[11px]" style={{ color: 'var(--accent)' }}>
              {t('errSave')}
            </p>
          ) : null}
        </section>
      </div>

      <p className="mt-3 text-[11px]" style={{ color: 'var(--muted)' }}>
        {t('hint')}
      </p>

      <section className="mt-7">
        <p className="label">{t('savedList')}</p>
        {saved.length === 0 ? (
          <p className="mt-2 text-[12px]" style={{ color: 'var(--muted)' }}>
            {t('empty')}
          </p>
        ) : (
          <ul className="mt-1">
            {saved.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b py-2"
                style={{ borderColor: 'var(--line)' }}
              >
                <div className="min-w-0">
                  <p className="mix truncate text-[12.5px]" dir="auto">
                    {item.title}
                  </p>
                  <p className="fig text-[11px]" style={{ color: 'var(--muted)' }}>
                    <span dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                      {item.chars_in} → {item.chars_out}
                    </span>{' '}
                    {t('chars')} · {item.transform_count} {t('applied')} ·{' '}
                    {new Date(item.created_at).toISOString().slice(0, 10)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a className="btn" href={`/s/${item.share_code}${lang === 'ar' ? '?lang=ar' : ''}`} target="_blank" rel="noreferrer">
                    {t('open')}
                  </a>
                  <button type="button" className="btn" onClick={() => removeSaved(item.id)}>
                    {t('delete')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer
        className="mt-8 flex flex-wrap items-baseline justify-between gap-2 border-t pt-3 text-[11px]"
        style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}
      >
        <span>{t('footer')}</span>
        <span className="fig" dir="ltr">
          MIT · Saif Fikry
        </span>
      
        <div
          dir="ltr"
          className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[9.5px] uppercase tracking-[0.16em] text-[var(--muted)]"
        >
          <a href="https://saiff.cyou" target="_blank" rel="noopener noreferrer" className="hover:opacity-80">
            Developed by Saif Fikry
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="https://instagram.com/ostrevon"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Powered by Ostrevon"
            className="inline-flex items-center gap-1.5 hover:opacity-80"
          >
            <span>Powered by</span>
            <span
              aria-hidden="true"
              className="inline-block h-[11px] w-[70px]"
              style={{
                backgroundColor: 'currentColor',
                WebkitMaskImage: 'url(/ostrevon-wordmark.svg)',
                maskImage: 'url(/ostrevon-wordmark.svg)',
                WebkitMaskRepeat: 'no-repeat',
                maskRepeat: 'no-repeat',
                WebkitMaskPosition: 'center',
                maskPosition: 'center',
                WebkitMaskSize: 'contain',
                maskSize: 'contain'
              }}
            />
          </a>
        </div>
      </footer>
    </div>
  )
}
