# BOOKVERSE
### A local-first PDF bookshelf and AI-powered study workspace

[![CI](https://github.com/Ani2828/bookverse/actions/workflows/ci.yml/badge.svg)](https://github.com/Ani2828/bookverse/actions/workflows/ci.yml)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-blue?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**Live demo:** https://bookverse-alpha-henna.vercel.app  
**Repository:** https://github.com/Ani2828/bookverse

BOOKVERSE is a web-based reading and learning workspace that brings a personal PDF library, reading tools, and AI-assisted study activities together. It is designed around a **local-first approach**: books and study data stay in the user's browser by default, while cloud sync and AI features are optional and user-initiated.

## Why I built it

Reading material, annotations, and revision notes are often scattered across different apps. BOOKVERSE aims to make studying from PDFs more organized by combining reading, personal knowledge capture, and revision tools in one place.

## Key features

- **Personal PDF library** — organize books, collections, favorites, covers, and reading progress.
- **Integrated PDF reader** — read and navigate documents, save bookmarks, and create annotations.
- **Focused reading experience** — themes, ambient audio, and focus mode.
- **Study workspace** — create flashcards, quizzes, revision notes, and key terms.
- **AI study assistance** — request help with selected document text and a question using Gemini.
- **Optional account and sync** — Supabase email/password and Google sign-in, with manual library sync.
- **Installable web app** — PWA support for adding BOOKVERSE to a device's home screen.

## Tech stack

| Area | Technologies |
| --- | --- |
| Frontend | Next.js, React, TypeScript |
| Styling and interaction | Tailwind CSS, Framer Motion |
| PDF and document processing | PDF.js, Tesseract.js |
| AI | Google Gemini API |
| Authentication and optional cloud sync | Supabase |
| Mobile packaging | Capacitor |
| Quality checks | ESLint, GitHub Actions |

## How it works

1. The user adds PDFs to their library in the browser.
2. Reading progress, bookmarks, annotations, and study material are stored locally in the browser.
3. When the user explicitly requests an AI action, relevant extracted text and the question are sent to the configured Gemini service.
4. If the user configures Supabase and signs in, they can manually start cloud sync from Account.

**Privacy by design:** PDFs remain in browser storage unless the user chooses to sync them. AI requests send extracted text for the selected action. Review the [Privacy notice](https://bookverse-alpha-henna.vercel.app/privacy) before using the live app. Gemini's free API tier may use prompts and responses to improve Google products; do not submit sensitive or confidential material.

## Run locally

### Prerequisites
- Node.js 22 or later
- npm

### Setup

```bash
git clone https://github.com/Ani2828/bookverse.git
cd bookverse
npm install
```

Create a `.env.local` file in the project root if you want to enable optional integrations:

```env
# Required only for AI study actions
GEMINI_API_KEY=your_gemini_api_key
# Optional; defaults to gemini-2.5-flash
GEMINI_MODEL=gemini-2.5-flash

# Optional: Supabase authentication and manual cloud sync
SUPABASE_URL=your_supabase_project_url
SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

Start the development server:

```bash
npm run dev
```

Open http://localhost:3000.

### Production checks

```bash
npm run lint
npm run build
npm run start
```

The repository includes a GitHub Actions workflow that runs dependency installation, ESLint, and a production build on pushes to `main` and pull requests targeting `main`.

## Live application

- [Open BOOKVERSE](https://bookverse-alpha-henna.vercel.app)
- [PDF Library](https://bookverse-alpha-henna.vercel.app/library)
- [Study Dashboard](https://bookverse-alpha-henna.vercel.app/dashboard)
- [Privacy notice](https://bookverse-alpha-henna.vercel.app/privacy)
- [Terms of use](https://bookverse-alpha-henna.vercel.app/terms)

## Current limitations

- Cloud sync is manual and merges records; deletion propagation is not implemented yet.
- Phone-number login is not available because an SMS provider has not been configured.
- The Android debug APK is a web-app shell that loads the deployed site and therefore requires an internet connection. It is for testing, not a Play Store release.
- AI-generated explanations can be inaccurate and should be reviewed.

## Android testing build

A debug APK is available at `artifacts/BOOKVERSE-debug.apk`. To build it locally, install Android Studio with an Android SDK and Java 21, then run:

```bash
npx cap sync android
npm run android:debug
```

A Play Store release requires a separately signed release build.

## Project documentation

- [Integration notes](INTEGRATION.md)
- [Security policy](SECURITY.md)

## Security

Never commit API keys, passwords, service-role keys, or other credentials. Use local environment variables for development and your hosting provider's environment-variable settings for production. See [SECURITY.md](SECURITY.md) for reporting guidance.

---

*Built to make reading, organizing, and revising from PDFs feel like one connected workflow.*
