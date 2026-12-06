import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of use | BOOKVERSE",
  description: "Terms for using the BOOKVERSE reading and study app.",
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#f0eadc] px-4 py-10 text-stone-900 sm:px-8">
      <article className="mx-auto max-w-3xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-stone-300 pb-5">
          <div><p className="font-serif text-2xl font-bold">BOOKVERSE</p><h1 className="mt-1 font-serif text-3xl font-bold">Terms of use</h1></div>
          <Link href="/library" className="rounded-full border border-stone-400 px-4 py-2 text-sm hover:bg-white/60">Back to bookshelf</Link>
        </header>
        <p className="text-sm text-stone-600">Effective December 6, 2026</p>
        <p className="mt-4 leading-7">BOOKVERSE is an early release reading and study tool. By using it, you agree to these basic terms.</p>

        <section className="mt-8 space-y-3">
          <h2 className="font-serif text-xl font-semibold">Use and your content</h2>
          <p className="leading-7">Use the app lawfully. You are responsible for the PDFs and other material you choose to add. Only upload, sync, or send content that you have permission to use and process with the selected services.</p>
          <p className="leading-7">Your files remain yours. BOOKVERSE does not claim ownership of your books, notes, or study material.</p>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="font-serif text-xl font-semibold">AI study output</h2>
          <p className="leading-7">AI explanations, summaries, flashcards, quizzes, and answers may be incomplete or incorrect. Check important facts against the source book. AI output is for learning support and is not professional advice.</p>
          <p className="leading-7">AI requests send extracted text to Google Gemini. The free API tier may use submitted content to improve Google products; read the <Link href="/privacy" className="underline">Privacy notice</Link> before using these features.</p>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="font-serif text-xl font-semibold">Storage, accounts, and availability</h2>
          <p className="leading-7">The local library is stored in your browser. You are responsible for keeping another copy of important files. Optional cloud sync is manual and currently merges records without syncing deletions. Do not rely on it as your only backup.</p>
          <p className="leading-7">BOOKVERSE is provided as-is during early release. Features, limits, and availability may change, and we cannot guarantee uninterrupted access or recovery of local browser data.</p>
        </section>

        <footer className="mt-10 border-t border-stone-300 pt-5 text-sm text-stone-600"><Link href="/privacy" className="underline">Privacy</Link><span className="mx-2">·</span><Link href="/" className="underline">BOOKVERSE</Link></footer>
      </article>
    </main>
  );
}
