import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  Bookmark,
  BookOpen,
  Brain,
  Highlighter,
  LockKeyhole,
  Sparkles,
  Upload,
} from "lucide-react";

const features = [
  {
    icon: BookOpen,
    number: "01",
    title: "A shelf that feels like yours",
    description: "Keep your PDFs together, find them fast, and return to the exact page where you left off.",
    tone: "amber",
  },
  {
    icon: Highlighter,
    number: "02",
    title: "Think in the margins",
    description: "Highlight a line, sketch an idea, or leave a note. Your marks stay attached to the page.",
    tone: "blue",
  },
  {
    icon: Brain,
    number: "03",
    title: "Turn reading into recall",
    description: "Ask about your book, then make flashcards, quizzes, notes, or key terms from a longer passage.",
    tone: "rose",
  },
];

const steps = [
  { icon: Upload, label: "Bring a PDF", detail: "Choose a book already on your device." },
  { icon: BookOpen, label: "Read your way", detail: "Flip pages, keep your place, and mark what matters." },
  { icon: Sparkles, label: "Make it stick", detail: "Ask the companion or build a study set when you need one." },
];

function BookPreview() {
  return (
    <div className="landing-visual" aria-label="Illustration of a book open to a page with a highlighted passage and a study note" role="img">
      <div className="landing-visual-orbit landing-visual-orbit-one" />
      <div className="landing-visual-orbit landing-visual-orbit-two" />
      <div className="landing-floating-label landing-label-top"><span className="landing-label-dot" /> YOUR READING ROOM <span>01 / 04</span></div>
      <div className="landing-book">
        <div className="landing-book-page landing-book-left">
          <p className="landing-book-kicker">CHAPTER 04 · THE LEARNING MIND</p>
          <h2>Make room<br />for the <em>aha.</em></h2>
          <div className="landing-page-rule" />
          <p className="landing-page-copy">A good idea changes how the next page looks. Keep the thought close, and it will be there when you need it.</p>
          <div className="landing-page-note"><span>✳</span> your notes live here</div>
          <span className="landing-page-number">28</span>
        </div>
        <div className="landing-book-spine" />
        <div className="landing-book-page landing-book-right">
          <div className="landing-lines" aria-hidden="true"><i /><i /><i /><i /></div>
          <p className="landing-book-kicker">A SMALL NOTE TO SELF</p>
          <p className="landing-highlight-line">Understanding grows when you explain an idea in your own words.</p>
          <div className="landing-margin-note"><span className="landing-note-pin"><Bookmark size={13} fill="currentColor" /></span><span>Ask the companion<br /><b>Why does this matter?</b></span></div>
          <span className="landing-page-number">29</span>
        </div>
      </div>
      <div className="landing-floating-card landing-card-ai">
        <span className="landing-card-icon"><Sparkles size={15} /></span>
        <span><b>Your AI companion</b><small>Grounded in your pages</small></span>
        <span className="landing-card-arrow"><ArrowRight size={15} /></span>
      </div>
      <div className="landing-floating-card landing-card-progress">
        <span className="landing-progress-mark"><BookOpen size={17} /></span>
        <span><b>Right where you left off</b><small>Page 29 · 18 min read</small></span>
      </div>
      <p className="landing-visual-caption">A quieter place to think, page by page.</p>
    </div>
  );
}

export default function LandingPage() {
  return (
    <main className="landing-page min-h-screen overflow-hidden bg-[#100f0d] text-[#f8f2e8]">
      <div className="landing-backdrop" aria-hidden="true" />
      <header className="landing-header relative z-10 mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <Link href="/" className="landing-brand" aria-label="BOOKVERSE home">
          <span className="landing-brand-mark"><BookOpen size={21} strokeWidth={1.8} /></span>
          <span>BOOK<span>VERSE</span><small>READING WORKSPACE</small></span>
        </Link>
        <nav aria-label="Main navigation" className="landing-nav hidden items-center gap-8 md:flex">
          <Link href="#features">The experience</Link>
          <Link href="#how-it-works">How it works</Link>
          <Link href="/privacy">Privacy</Link>
        </nav>
        <Link href="/library" className="landing-header-cta">Open your shelf <ArrowRight size={15} /></Link>
      </header>

      <section className="landing-hero relative z-[1] mx-auto grid max-w-7xl items-center gap-8 px-5 pb-20 pt-12 sm:px-8 sm:pb-24 sm:pt-16 lg:grid-cols-[.92fr_1.08fr] lg:gap-3 lg:px-12 lg:pb-28 lg:pt-12">
        <div className="landing-hero-copy relative z-[2] max-w-2xl">
          <p className="landing-eyebrow"><span /> READ · ANNOTATE · UNDERSTAND</p>
          <h1>Make your next<br className="hidden sm:block" /> great idea <em>stick.</em></h1>
          <p className="landing-hero-description">A reading room for the books that make you think. Read your PDFs like real books, keep your notes close, and study with an AI companion that knows the pages you are on.</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/library" className="landing-primary-cta">Open your bookshelf <ArrowRight size={17} /></Link>
            <Link href="#how-it-works" className="landing-secondary-cta">Take a look <ArrowDown size={15} /></Link>
          </div>
          <div className="landing-trust-line"><span className="landing-trust-icon"><LockKeyhole size={15} /></span><span><b>Start without an account.</b> Your PDFs stay on this device unless you choose to sync.</span></div>
          <div className="landing-proof-row"><div className="landing-proof-seal"><BookOpen size={15} /></div><p>Made for <b>slow reading</b> and <b>deep learning.</b></p><span className="landing-proof-divider" /><span className="landing-proof-note">WEB · DESKTOP · MOBILE</span></div>
        </div>
        <BookPreview />
      </section>

      <section id="features" className="landing-feature-section relative z-[1] scroll-mt-8 px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="landing-section-heading grid gap-5 md:grid-cols-[1fr_.7fr] md:items-end">
            <div><p className="landing-eyebrow"><span /> YOUR BOOKS, WITH ROOM TO THINK</p><h2>More than a place<br className="hidden sm:block" /> to keep <em>pages.</em></h2></div>
            <p className="max-w-lg text-sm leading-7 text-[#c5bcae] md:justify-self-end">Bring your reading and your study flow together. Every feature stays close to the book, so you can spend less time switching tools and more time understanding.</p>
          </div>
          <div className="mt-10 grid gap-3 md:grid-cols-3">
            {features.map(({ icon: Icon, number, title, description, tone }) => (
              <article key={number} className={`landing-feature-card landing-feature-${tone}`}>
                <div className="flex items-start justify-between"><span className="landing-feature-icon"><Icon size={20} strokeWidth={1.7} /></span><span className="landing-feature-number">{number}</span></div>
                <h3>{title}</h3><p>{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="landing-process-section relative z-[1] scroll-mt-8 px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[.8fr_1.2fr] lg:items-center">
          <div><p className="landing-eyebrow"><span /> A SIMPLE WAY BACK TO FOCUS</p><h2>PDF in.<br />Ideas <em>that stay.</em></h2><p className="mt-5 max-w-md text-sm leading-7 text-[#c5bcae]">Start with a book you already have. No complicated setup, and no account required to begin reading.</p><Link href="/library" className="landing-inline-link">Start with your shelf <ArrowRight size={16} /></Link></div>
          <div className="landing-steps">
            {steps.map(({ icon: Icon, label, detail }, index) => (
              <div key={label} className="landing-step"><span className="landing-step-number">0{index + 1}</span><span className="landing-step-icon"><Icon size={18} /></span><div><h3>{label}</h3><p>{detail}</p></div><ArrowRight className="landing-step-arrow" size={17} /></div>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-privacy-section relative z-[1] px-5 py-12 sm:px-8 lg:px-12 lg:py-16">
        <div className="landing-privacy-card mx-auto flex max-w-7xl flex-col gap-5 rounded-3xl p-6 sm:p-8 md:flex-row md:items-center md:justify-between lg:px-10">
          <div className="flex max-w-2xl items-start gap-4"><span className="landing-privacy-icon"><LockKeyhole size={20} /></span><div><p className="landing-eyebrow">YOUR READING, YOUR CHOICE</p><h2 className="mt-2 font-serif text-2xl font-semibold sm:text-3xl">Private by default. Helpful when you ask.</h2><p className="mt-3 text-sm leading-6 text-[#c5bcae]">Books stay in this browser unless you manually sync. AI only receives the selected text and page excerpts when you ask it a question or create study material.</p></div></div>
          <Link href="/privacy" className="landing-privacy-link">Read the privacy details <ArrowRight size={15} /></Link>
        </div>
      </section>

      <section className="landing-end relative z-[1] mx-auto max-w-7xl px-5 pb-20 pt-14 text-center sm:px-8 lg:px-12 lg:pb-24">
        <div className="landing-end-glow" aria-hidden="true" /><p className="landing-eyebrow justify-center"><span /> YOUR NEXT CHAPTER STARTS HERE</p><h2>Bring a book.<br /><em>Leave with an idea.</em></h2><p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[#c5bcae]">Open your shelf, add a PDF, and make it a place you want to return to.</p><Link href="/library" className="landing-primary-cta mt-8">Step into BOOKVERSE <ArrowRight size={17} /></Link>
      </section>

      <footer className="landing-footer relative z-[1] mx-auto flex max-w-7xl flex-col gap-5 border-t border-white/10 px-5 py-7 text-xs text-[#aaa194] sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
        <Link href="/" className="landing-footer-brand"><BookOpen size={17} /> BOOKVERSE <span>· Made for curious minds.</span></Link>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2"><Link href="/library">Your shelf</Link><Link href="/dashboard">Study workspace</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav>
        <span>© 2026 BOOKVERSE</span>
      </footer>
    </main>
  );
}
