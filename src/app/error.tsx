"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="lost">
      <div className="lost-text">
        <h1>We couldn’t display this workspace.</h1>
        <p>Try again, or reopen it with a smaller file.</p>
        <p>
          <button className="button main" type="button" onClick={reset}>
            Try again
          </button>
          <a className="button" href="/">
            Home
          </a>
        </p>
      </div>
    </section>
  );
}
