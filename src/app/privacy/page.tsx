import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy | BOOKVERSE",
  description: "How BOOKVERSE stores your books and handles optional account sync and AI requests.",
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#f0eadc] px-4 py-10 text-stone-900 sm:px-8">
      <article className="mx-auto max-w-3xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-stone-300 pb-5">
          <div><p className="font-serif text-2xl font-bold">BOOKVERSE</p><h1 className="mt-1 font-serif text-3xl font-bold">Privacy</h1></div>
          <Link href="/library" className="rounded-full border border-stone-400 px-4 py-2 text-sm hover:bg-white/60">Back to bookshelf</Link>
        </header>
        <p className="text-sm text-stone-600">Effective December 6, 2026</p>
        <p className="mt-4 leading-7">BOOKVERSE is designed to keep your reading library on your device unless you choose to use cloud sync or an AI feature. This notice describes the current app behavior.</p>

        <section className="mt-8 space-y-3">
          <h2 className="font-serif text-xl font-semibold">Books and reading data</h2>
          <p className="leading-7">Uploaded PDFs, book details, reading progress, bookmarks, notes, and study sets are stored in this browser on this device. They are not uploaded just because you open a book or sign in. Clearing browser site data may remove your local library.</p>
          <p className="leading-7">If you sign in and press <strong>Sync this device now</strong>, the app uploads your library data and PDFs to your private Supabase account. Sync is optional and manual. The current sync merges records; deleting a local book does not delete its cloud copy. Avoid syncing data you may need to remove immediately.</p>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="font-serif text-xl font-semibold">AI features</h2>
          <p className="leading-7">When you ask the reading companion or generate study materials, BOOKVERSE sends extracted text from the selected page range, any selected text, and your question through the app server to Google Gemini. The PDF file itself is not sent for an AI request. These features are optional; no text is sent unless you start an AI action.</p>
          <p className="leading-7">Google states that content submitted through the Gemini Developer API free tier may be used to improve Google products. Do not send confidential, sensitive, or personal information through AI features. Review <a className="underline" href="https://ai.google.dev/gemini-api/docs/pricing">Google&apos;s Gemini API data-use and pricing details</a> for the current plan terms.</p>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="font-serif text-xl font-semibold">Accounts and service providers</h2>
          <p className="leading-7">Optional email/password and Google sign-in are handled by Supabase Auth. Supabase also stores cloud-sync data only when you request a sync. Vercel hosts the app and processes technical information needed to serve it. These providers handle information under their own policies: <a className="underline" href="https://supabase.com/privacy">Supabase</a>, <a className="underline" href="https://vercel.com/legal/privacy-policy">Vercel</a>, and <a className="underline" href="https://policies.google.com/privacy">Google</a>.</p>
          <p className="leading-7">BOOKVERSE does not currently include advertising or analytics scripts. Authentication uses essential, HttpOnly cookies to keep your session secure; a temporary cookie is used during Google sign-in.</p>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="font-serif text-xl font-semibold">Your choices and current limits</h2>
          <p className="leading-7">You can use the bookshelf and reader without an account, skip AI features, and remove books from this device in the app. Local changes do not automatically update cloud copies, and the current app does not include a self-service control for deleting an entire cloud account. Cloud sync is optional; use it only if these limits work for you.</p>
        </section>

        <footer className="mt-10 border-t border-stone-300 pt-5 text-sm text-stone-600"><Link href="/terms" className="underline">Terms of use</Link><span className="mx-2">·</span><Link href="/" className="underline">BOOKVERSE</Link></footer>
      </article>
    </main>
  );
}
