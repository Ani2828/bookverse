# BOOKVERSE

BOOKVERSE is a local-first PDF bookshelf and study workspace built with Next.js. Books, reading progress, bookmarks, annotations, and saved study sets stay in this browser unless you manually sync them. When you choose an AI action, only extracted text and your question are sent for that request.

## Run locally

```powershell
npm install
npm run dev
```

Create the production build with `npm run build`, then run it locally with `npm run start`.

Open [http://localhost:3000](http://localhost:3000). The bookshelf and reader work locally in the browser. To enable AI study actions, set `GEMINI_API_KEY` in `.env.local`; `GEMINI_MODEL` is optional and defaults to `gemini-2.5-flash`.

When you choose an AI action, BOOKVERSE sends extracted text from the selected pages to the configured Gemini service. The PDF file itself remains in the browser's IndexedDB unless you manually sync it from Account. Review the [Privacy notice](https://bookverse-alpha-henna.vercel.app/privacy) before sharing the app; Gemini's free API tier may use prompts and responses to improve Google products, so don't submit sensitive material.

## What is included

- Local PDF library with searchable books, collections, favorites, covers, reading progress, and bookmarks
- PDF reader with selectable text, annotations, themes, ambient audio, focus mode, and page turns
- Dashboard with library, bookmarks, settings, and a Study workspace for flashcards, quizzes, revision notes, and key terms
- Web app manifest for adding BOOKVERSE to a phone or desktop home screen

Optional email/password and Google sign-in are available when Supabase is configured and the Google provider is enabled. Add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` to `.env.local`, then restart the app. Sign-in is never required. After applying `supabase/migrations/202612050001_bookverse_sync.sql`, a signed-in user can manually sync the local library from Account; PDFs and reading data are uploaded only when that button is pressed. Sync merges records and does not propagate deletions yet. Phone login is not available because it needs an SMS provider.

The web app opens on a product welcome page; the bookshelf is at `/library` and the study dashboard is at `/dashboard`. It is PWA-installable and deployed at [bookverse-alpha-henna.vercel.app](https://bookverse-alpha-henna.vercel.app). Read the in-app [Privacy notice](https://bookverse-alpha-henna.vercel.app/privacy) and [Terms of use](https://bookverse-alpha-henna.vercel.app/terms) before sharing it publicly.

## Deployments

The GitHub repository is connected to Vercel, with `main` set as the production branch. Merging changes into `main` triggers a production deployment. Production service keys belong in Vercel's Production environment variables; never commit them to GitHub.

## Android APK

A debug-signed Android APK is available at `artifacts/BOOKVERSE-debug.apk`. It opens the deployed BOOKVERSE site inside an Android app shell, so an internet connection is required. The app uses the same live site and does not bundle a separate offline copy.

To rebuild it, install Android Studio with an Android SDK and Java 21, run `npm install`, then run `npx cap sync android` and `npm run android:debug`. The debug APK is for direct installation and testing; Play Store publishing requires a separately signed release build.

See [INTEGRATION.md](INTEGRATION.md) for architecture, current integration status, and the remaining external setup.
