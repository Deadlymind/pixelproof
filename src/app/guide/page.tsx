import type { CSSProperties } from "react";
import { MovedPage, Pixels } from "@/guide/Drawings";
import { clock, edges, lighthouse, looks, moved, scale, words } from "@/guide/pictures";
import { viewNames, viewNotes, views } from "@/studio/views";
import { Figure } from "@/ui/Figure";
import { pageMetadata } from "../site";
import "@/guide/guide.css";

const lead = "PixelProof lays two pictures on each other, compares every pixel and gathers what changed into numbered areas. All of it happens on your device.";
export const metadata = pageMetadata("/guide/", "How it works", lead);

const names = [
  { one: "monday/cart.png", two: "friday/cart.png", why: "The same name in two folders. The one with the older files is the earlier one." },
  { one: "cart-before.png", two: "cart-after.png", why: "Also old and new, v1 and v2, baseline and current." },
  { one: "cart-expected.png", two: "cart-actual.png", why: "What test tools leave behind. A file that ends in “diff” is left out." },
  { one: "home-1.4.png", two: "home-1.5.png", why: "Any other two endings, when all files carry one of them." },
];

export default function Page() {
  const { a, b, found, areas } = lighthouse();
  const { all, counted } = edges();
  const text = words();
  const bar = clock();
  const seen = looks();
  return (
    <article className="guide">
      <header className="guide-top">
        <h1>How it works</h1>
        <p>{lead}</p>
      </header>
      <div className="trio">
        <figure data-field="before">
          <Pixels picture={a} />
          <figcaption>Before</figcaption>
        </figure>
        <figure data-field="after">
          <Pixels picture={b} />
          <figcaption>After</figcaption>
        </figure>
        <figure data-field="night">
          <Pixels picture={found} areas={areas} />
          <figcaption>Difference</figcaption>
        </figure>
      </div>

      <section className="guide-tolerance">
        <Figure text="5%" by="person" />
        <div className="guide-text">
          <h2>A little is not a change</h2>
          <p>For every pixel, PixelProof measures how far the two colours are apart, the way people see it: 0 is the same colour, 100 is black against white. Up to the tolerance a difference does not count, but the result says that it is there.</p>
          <p>The usual tolerance is 5. Two greys that are 12 of 255 steps apart are within it, and 13 steps are a change.</p>
        </div>
        <ol className="scale" data-user-content="" style={{ "--usual": "5%" } as CSSProperties}>
          {scale.map(({ one, two, apart }) => (
            <li key={apart} style={{ "--at": `${apart}%` } as CSSProperties}>
              <span aria-hidden="true">
                <i style={{ background: one }} />
                <i style={{ background: two }} />
              </span>
              <b>{Math.round(apart)}</b>
            </li>
          ))}
        </ol>
      </section>

      <section className="guide-edges">
        <div className="guide-text">
          <h2>Soft edges are recognised</h2>
          <p>Letters and curves are smoothed, and every machine smooths them a little differently. A pixel that only smooths an edge does not count, as long as both pictures have that edge. A thin new line counts in full.</p>
        </div>
        <figure>
          <Pixels picture={all} />
          <figcaption>Everything that differs</figcaption>
        </figure>
        <figure>
          <Pixels picture={counted} />
          <figcaption>What counts: only the square</figcaption>
        </figure>
      </section>

      <section className="guide-two">
        <div>
          <Pixels picture={text.picture} areas={text.letters} />
          <Pixels picture={text.picture} areas={text.words} />
          <h2>Close changes are one area</h2>
          <p>Changed pixels that lie close together share one number. Joined up to 1 pixel apart, these words are nine areas. Joined up to 3 pixels, they are three.</p>
        </div>
        <div>
          <Pixels picture={bar.picture} zone={bar.zone} />
          <h2>Zones leave things out</h2>
          <p>A clock, an avatar or an advert is different on every visit. Draw a zone over it, or choose “Ignore this area” in the list. Zones are saved with the pair.</p>
        </div>
      </section>

      <section className="guide-moved">
        <MovedPage {...moved()} />
        <div className="guide-text">
          <h2>What only moved is lined up</h2>
          <p>When all of a page has slipped by a few pixels, PixelProof notices and offers to move it back.</p>
          <p>When rows were added, such as a banner, it lines up everything below them, so that only the banner counts. The result says what was moved, and what is left without a counterpart.</p>
        </div>
      </section>

      <section className="guide-names">
        <div className="guide-text">
          <h2>Names make pairs</h2>
          <p>Open two folders, or one heap of files. PixelProof finds the partner of every picture by its name.</p>
        </div>
        <ul>
          {names.map(({ one, two, why }) => (
            <li key={one}>
              <code translate="no">{one}</code> <code translate="no">{two}</code> <span>{why}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="guide-looks">
        <div className="guide-text">
          <h2>Five ways to look</h2>
          <p>The keys 1 to 5 switch between them. Hold the space bar down to see the earlier picture again.</p>
        </div>
        <ul>
          {views.map((view) => (
            <li key={view}>
              <Pixels picture={seen[view]} />
              <h3>{viewNames[view]}</h3>
              <p>{viewNotes[view]}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="guide-take yours">
        <h2>What you can take with you</h2>
        <dl>
          <div>
            <dt>A picture</dt>
            <dd>The view on the screen as a PNG in full size, or before, after and difference side by side.</dd>
          </div>
          <div>
            <dt>A report</dt>
            <dd>One HTML file with all pictures, sliders and figures in it. It opens anywhere, also without a connection.</dd>
          </div>
          <div>
            <dt>Data</dt>
            <dd>JSON with the place and size of every area, for a script.</dd>
          </div>
          <div>
            <dt>A table</dt>
            <dd>Markdown for a ticket or a pull request.</dd>
          </div>
        </dl>
        <p>
          <a className="button main" href="/editor/">
            Open editor
          </a>
          <span>Press ? in the editor for its keys. Ctrl K, or ⌘ K on a Mac, finds every action.</span>
        </p>
      </section>
    </article>
  );
}
