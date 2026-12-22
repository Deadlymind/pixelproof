import type { Metadata } from "next";

export const metadata: Metadata = { title: { absolute: "Page not found · PixelProof" }, robots: { index: false } };

export default function NotFound() {
  return (
    <section className="lost">
      <div className="lost-side" aria-hidden="true">
        <p className="figure">404</p>
      </div>
      <div className="lost-side" aria-hidden="true">
        <p className="figure" data-by="person">
          404
        </p>
      </div>
      <div className="lost-text">
        <h1>Page not found</h1>
        <p>We compared this address with every page we have. All of it differs.</p>
        <p>
          <a className="button main" href="/">
            Home
          </a>
          <a className="button" href="/editor/">
            Open editor
          </a>
        </p>
      </div>
    </section>
  );
}
