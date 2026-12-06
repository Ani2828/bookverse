# BOOKVERSE

BOOKVERSE is a local-first PDF bookshelf and study workspace built with Next.js. Books, reading progress, bookmarks, annotations, and saved study sets stay in this browser unless you choose an AI study action.

## Run locally

```powershell
npm install
npm run dev
```

Create the production build with `npm run build`, then run it locally with `npm run start`.

Open [http://localhost:3000](http://localhost:3000). The bookshelf and reader work locally in the browser. To enable AI study actions, set `GEMINI_API_KEY` in `.env.local`; `GEMINI_MODEL` is optional and defaults to `gemini-2.5-flash`.

When you choose an AI action, BOOKVERSE sends extracted text from the selected pages to the configured Gemini service. The PDF file itself remains in the browser's IndexedDB.

## What is included

- Local PDF library with searchable books, collections, favorites, covers, reading progress, and bookmarks
- PDF reader with selectable text, annotations, themes, ambient audio, focus mode, and page turns
- Dashboard with library, bookmarks, settings, and a Study workspace for flashcards, quizzes, revision notes, and key terms
- Web app manifest for adding BOOKVERSE to a phone or desktop home screen

Optional email sign-in is available when Supabase is configured. Add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` to `.env.local`, then restart the app. Sign-in is never required. After applying `supabase/migrations/202612050001_bookverse_sync.sql`, a signed-in user can manually sync the local library from Account; PDFs and reading data are uploaded only when that button is pressed. Sync merges records and does not propagate deletions yet.

The web app is PWA-installable and is deployed at [bookverse-alpha-henna.vercel.app](https://bookverse-alpha-henna.vercel.app).

## Android APK

A debug-signed Android APK is available at `artifacts/BOOKVERSE-debug.apk`. It opens the deployed BOOKVERSE site inside an Android app shell, so an internet connection is required. The app uses the same live site and does not bundle a separate offline copy.

To rebuild it, install Android Studio with an Android SDK and Java 21, run `npm install`, then run `npx cap sync android` and `npm run android:debug`. The debug APK is for direct installation and testing; Play Store publishing requires a separately signed release build.

See [INTEGRATION.md](INTEGRATION.md) for architecture, current integration status, and the remaining external setup.
