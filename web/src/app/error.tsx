"use client";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-screen items-center bg-ink px-6 text-paper sm:px-10">
      <div className="max-w-[52ch]">
        <h1 className="display text-6xl sm:text-7xl">The data didn&apos;t load.</h1>
        <p className="mt-5 text-lg leading-relaxed text-white/80">
          The site couldn&apos;t reach the trendscraper database. Check that PostgreSQL is running on this computer
          (it starts with Windows unless it was stopped), then try again.
        </p>
        <button onClick={reset} className="mt-8 rounded-full bg-tag px-5 py-3 font-semibold text-ink hover:bg-white">
          Try again
        </button>
      </div>
    </main>
  );
}
