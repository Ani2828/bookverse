# BOOKVERSE — Local module integration notes

The supplied modules are now copied into this project and connected to the main app.
The product landing page is the public home screen. `/library` opens the durable local bookshelf; `/dashboard` is a six-section workspace (Home, My Library, Study, Bookmarks, Account, Settings) that reads and writes the same IndexedDB library; My Library embeds the same bookshelf and collections.
The reader uses IndexedDB for local book files, bookmarks, annotations and reading sessions.
Reader settings are stored in localStorage. Library sync is optional and user-triggered from Account after applying the Supabase migration.

## Current integration status
- The bookshelf route uploads multiple PDFs, generates covers, searches books, filters favorites,
  organizes collections, and resumes recent books with saved reading progress.
- Opening a stored PDF runs the existing PDF extraction/OCR pipeline and passes its extracted text
  to the reader and study assistant.
- The reader now uses the supplied layout/theme/sound/focus settings, timer, bookmarks,
  page-relative annotation layer, five highlight colors, pencil, underline, strike, notes, eraser,
  and Markdown export.
- Page turns use the installed `react-pageflip` / StPageFlip engine on captured PDF page canvases;
  the main PDF rendering, text selection and annotation layers remain in the reader.
- `POST /api/ai/study` powers the companion and Study workspace. A live Gemini smoke request using synthetic text returned a response; no PDF text was sent for this check.
- `/privacy` and `/terms` explain local storage, optional cloud sync, and AI data use. The active AI route checks same-origin JSON requests, rejects oversized bodies, and caps generated output; the unused legacy AI route was removed.
- The app has a web manifest and responsive mobile layout. A debug-signed Android APK is built at `artifacts/BOOKVERSE-debug.apk`; it loads the production web app and needs internet access.
- Manual browser review covered opening the supplied PDF, turning pages, the bookshelf, the dashboard Study screen,
  the 20-page study range, responsive navigation, and the narrow-screen reader drawer. It did not exercise native installation flow.

## What is built
- Durable local library (IndexedDB): books + PDF files, collections, bookmarks, annotations, reading sessions
- Auto cover (page-1 thumbnail, procedural fallback), title/author/page count from PDF metadata
- Bookshelf UI: upload (multi-file), search, favorites, collections, Continue Reading, progress bar, stats,
  and 3D hardcover styling with a visible spine and page block
- Shared dashboard/bookshelf themes: day/sepia/night; reader settings: single/double layout,
  cream/ivory/white paper, brightness, margin,
  page-turn sound (synthesised), ambient sound, focus mode, reduced motion
- Appearance and reader settings can be opened from the bookshelf header, dashboard Settings section,
  and reader toolbar. Dashboard Settings uses a responsive full-width layout.
- The AI companion uses a non-squeezing drawer on narrow screens; the reader fits PDF pages within
  the available height and locks background scrolling while open.
- `src/app/manifest.ts` describes BOOKVERSE as an installable web app. Local IndexedDB books remain
  local; installing the web app does not sync them to another device.
- Reading timer (saved as sessions), annotation types (page-normalised 0..1 coords), Markdown export

## Current limitations
The Android APK loads the hosted web app and does not include an offline copy. The debug APK is for direct installation; publishing to Google Play needs a signed release package and Play Console setup. Extending the page-flip engine to directly host interactive PDF page layers remains planned.

Optional email/Google sign-in and manual cloud sync are wired into Dashboard → Account. Sync uploads PDFs and library records only when the signed-in user presses its button. The migration in `supabase/migrations/202612050001_bookverse_sync.sql` has been applied to the configured Supabase project. Sync merges records and currently does not propagate deletions. Privacy and Terms pages are available at `/privacy` and `/terms`.

## Account sign-in setup

Email/password and Google OAuth use server routes and HttpOnly session cookies. Email confirmation and Google OAuth use Supabase PKCE: the short-lived verifier stays in an HttpOnly, same-site cookie, and only the one-time authorization code is exchanged by the server. Phone OTP is intentionally not shown because hosted Supabase requires an SMS provider even for test numbers. Do not put provider secrets or a Supabase service-role key in the app's public environment variables.

The configured Supabase Auth URL settings should include:

- Site URL: `https://bookverse-alpha-henna.vercel.app`
- Redirect URLs: `https://bookverse-alpha-henna.vercel.app/auth/callback` and `http://localhost:3000/auth/callback`

To enable Google sign-in, create a **Web application** OAuth client in Google Cloud Console. Add `https://adhobflhmyzttsreslji.supabase.co/auth/v1/callback` as its authorized redirect URI. In Supabase → Authentication → Sign In / Providers → Google, enable Google and enter the client ID and client secret. Keep the secret in Supabase only. The app's `/api/account/oauth` route handles the return to BOOKVERSE.

To enable phone OTP, a real SMS provider must be configured in Supabase Auth. Fixed test numbers avoid sending SMS, but Supabase still requires an SMS provider and those fixed codes are unsuitable for public sign-in. Phone login stays hidden until a provider is available. Provider secrets are intentionally not committed to this repository or `.env.example`.

## Hook-up (in your src/app/page.tsx or a client wrapper)
```tsx
"use client";
import { Bookshelf } from "@/components/bookshelf/Bookshelf";
// onOpenBook gives you the stored PDF as a Blob/File -> pass it to your existing BookReader / pdfProcessor
<Bookshelf onOpenBook={(book, file) => { setCurrent({ book, file }); }} />
```
In the reader:
```tsx
const { settings, update, prefersReducedMotion } = useReaderSettings();
<div style={readerThemeVars(settings)} className="bg-[var(--desk)] text-[var(--ink)]"> ... </div>
useAmbientSound(settings.ambient, settings.soundVolume);
const seconds = useReadingTimer(book.id);
// on every page flip:
if (settings.flipSound && !prefersReducedMotion) playPageFlip(settings.soundVolume);
// save progress: library.saveProgress(book.id, page)   (useLibrary)
```
Use `<ReaderSettingsPanel settings={settings} onChange={update} />` inside a popover.

## Test checklist
1. Upload 2 PDFs -> covers + page counts appear, refresh page -> still there
2. Favorite, search, create collection, delete book
3. Open book -> Continue Reading row shows it; progress bar moves after saveProgress
4. Settings persist after reload; sound plays only after a click

---
# Stage 4 — Annotations (added)

Files: `hooks/useAnnotations.ts`, `hooks/useSelectionMarker.ts`,
`components/annotations/AnnotationLayer.tsx`, `components/annotations/AnnotationToolbar.tsx`

All coordinates are stored as 0..1 of the page, so marks stay aligned across single/double mode and any screen size.
Autosave: every add/update/delete is written to IndexedDB immediately and restored on reopen.

## Hook-up (per rendered PDF page)
```tsx
const [tool, setTool] = useState<AnnotationTool>("select");
const [color, setColor] = useState<HighlightColor>("yellow");
const ann = useAnnotations(book.id);

// text tools: selection -> mark
useSelectionMarker(tool === "highlight" || tool === "underline" || tool === "strike", (m) =>
  ann.add({ page: m.page, kind: tool as "highlight" | "underline" | "strike", color, rects: m.rects, text: m.text }));

// each page wrapper (the element that holds your PDF.js canvas + text layer):
<div data-bv-page={pageNumber} style={{ position: "relative" }}>
  {/* your canvas + text layer */}
  <AnnotationLayer page={pageNumber} annotations={ann.items} tool={tool}
     onAdd={ann.add} onUpdate={ann.update} onRemove={ann.remove} />
</div>

<AnnotationToolbar tool={tool} color={color} onTool={setTool} onColor={setColor}
  onExport={() => downloadTextFile("notes.md", annotationsToMarkdown(book, ann.items))} />
```
Important: your PDF.js text layer must sit BELOW the AnnotationLayer in the DOM order but the layer is
pointer-events:none for select/highlight/underline/strike, so text selection is unaffected.

## Extra test checklist
5. Highlight each of the 5 colours, underline, strike -> reload -> all restored on the right page
6. Resize window / switch single<->double -> marks stay on the same words
7. Pencil draws; eraser removes marks, strokes and notes; note edit/blur-empty deletes
8. Export downloads Markdown grouped by page

---
# Stage 5 — Gemini companion (added)

Files: `lib/gemini/prompts.ts`, `lib/gemini/retrieve.ts`, `app/api/ai/study/route.ts`,
`hooks/useAiCompanion.ts`, `components/ai-assistant/AiCompanionPanel.tsx`

- Route `POST /api/ai/study` powers current AI features. The obsolete earlier `/api/ai` endpoint has been removed.
- Key stays server-side (`GEMINI_API_KEY`), model from `GEMINI_MODEL` (default `gemini-2.5-flash` if unset).
- Server validates action/size limits; answers are grounded in the supplied page text, say so when info is missing,
  and may only cite `[Page N]` labels that were actually sent.
- Actions: Define, Explain simply, Give an example, Explain in depth, Formula step-by-step (need a selection);
  Summarize, Generate notes, Key definitions, MCQs, Flashcards (use the page context); free-form question box.
- Whole-book questions: pass `bookChunks` (all your extracted `{page, text}` chunks); `pickRelevantChunks`
  picks the best 6 by keyword relevance. Without `bookChunks` it answers from the current page only.

## Hook-up
```tsx
<AiCompanionPanel
  bookTitle={book.title}
  currentPage={page}
  selectedText={selectedText}                       // from your existing selection handler
  pageChunks={[{ page, text: currentPageText }]}    // text you already extract with PDF.js
  bookChunks={allChunks}                            // optional: [{page, text}, ...] from your chunking
  onSaveAsNote={(t) => ann.add({ page, kind: "note", color: "yellow", point: { x: 0.1, y: 0.1 }, note: t.slice(0, 500) })}
/>
```
## Verification
Type-check passes. Browser review covers the local shelf, supplied PDF navigation, responsive reader
and Study screen. The Gemini API smoke request used synthetic text successfully; the production UI's
user-triggered AI action was not exercised during this deployment.
If the model name errors, set `GEMINI_MODEL` in `.env.local` to one your key supports.
Scanned PDFs need OCR text first; without text the AI will say the context is empty.

---
# Stage 6 — Study workspace

The dashboard Study section can generate flashcards, a multiple-choice quiz, revision notes, or key
terms from up to a 20-page range in a selected local book. Flashcards reveal answers on tap, quiz choices
give immediate correctness feedback, and the last 12 study sets are saved locally in this browser.
Generation uses the existing server-side Gemini study route; extracted text from the selected pages is
sent only after the user chooses a study action. Scanned pages without extracted text need OCR first.
