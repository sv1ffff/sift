# Contributing to Sift

Thanks for wanting to improve it.

## Workflow

1. Fork the repository.
2. Branch with a short name: `fix/punct-decimals`, `feat/normalize-hamza`.
3. Keep the change focused, one idea per pull request.
4. Run it locally and try the change on real Arabic and English text, including a line that mixes both.
5. Open a pull request against `main`. `main` is protected: it takes pull requests, not direct pushes, and needs a passing build.

## What fits

- New transforms, or fixes to the existing ones, with the before/after case in the pull request.
- Arabic edge cases: hamza forms, tatweel, digits, punctuation like `، ؛ ؟`.
- Accessibility: keyboard order, labels, focus states.
- Arabic and English copy fixes.

## What does not fit

- Anything that sends the text to a server, a tracker, or an analytics service. Transforms run in the browser.
- Changing the stack (Next.js, React, TypeScript, Cloudflare Pages, D1) or the design system.
- Renaming the project or moving the domain.

## Code

- TypeScript, strict. Every transform is a pure function in `src/sift.ts` and must be safe on an empty string.
- New strings go into the dictionary in `src/i18n.ts`; transform names live next to the transform in `src/sift.ts`.
- Figures and number pairs are wrapped in `dir="ltr"` with `unicode-bidi: isolate` so they hold inside Arabic.
