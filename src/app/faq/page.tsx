import { Figure } from "@/ui/Figure";
import { pageMetadata, site } from "../site";

export const metadata = pageMetadata("/faq/", "FAQ", site.description);

const questions = [
  {
    ask: "Where are my files processed?",
    answer: "In this browser, on your device. No picture is uploaded, and there is no account. Once you have opened the editor, it also works without a connection.",
  },
  {
    ask: "Why does it find changes that I cannot see?",
    answer: "Usually because the screenshots were saved as JPEG, which changes many colours a little, or because letters were smoothed in another way. Save screenshots as PNG, leave “Ignore soft edges” on, and raise the tolerance until the noise is gone. For JPEG and WebP files the list offers the tolerance that clears it.",
  },
  {
    ask: "What is the difference between “Identical” and “Within tolerance”?",
    answer: "Identical means that every pixel of the two files is the same. If something differs without counting, the result says so and why: colours within the tolerance, soft edges, ignored zones, transparency, or rows that a move left without a counterpart. One click counts them too.",
  },
  {
    ask: "Everything lights up although little has changed. What now?",
    answer: "The page has probably slipped by a pixel, or a banner has pushed it down. PixelProof notices both and offers to line the pictures up. You can also ask for it yourself with “Find the shift” in the settings.",
  },
  {
    ask: "How are images of different sizes compared?",
    answer: "They are laid on each other at the top left, or in the middle if you prefer. What only one of them has always counts as changed, and a checkerboard shows where the other one ends.",
  },
  {
    ask: "Which files can I open, and how large may they be?",
    answer: "PNG, JPEG, WebP, AVIF, GIF, BMP and SVG. Up to 16 million pixels are compared as they are, such as a page 1,280 pixels wide and 12,500 pixels long. Larger pictures are made smaller first, both by the same factor, and the editor tells you. Places and sizes are still those of your files. Of an animation the first picture is compared.",
  },
  {
    ask: "How many pictures can I compare at once?",
    answer: "As many as your device has memory for. Drop two folders or a heap of files: pairs are found by their names, compared a few at a time, and those that changed most come first.",
  },
  {
    ask: "How do I keep my work?",
    answer: "The last pair or set stays in this browser, with its zones and settings, and is there again when you come back. To keep a result for good or to pass it on, download the report or the pictures.",
  },
  {
    ask: "Can it run inside an automated test?",
    answer: "No, it is made for looking. But it reads what test tools leave behind: files that end in “expected” and “actual” find each other, and those that end in “diff” are left out.",
  },
  {
    ask: "What does this browser remember?",
    answer: "Your language, light or dark, the design you chose, and the last work. The privacy page lists all of it and has a button that clears the saved work.",
  },
] as const;

/** The same questions for search engines. */
const data = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: questions.map(({ ask, answer }) => ({ "@type": "Question", name: ask, acceptedAnswer: { "@type": "Answer", text: answer } })),
};

export default function Page() {
  return (
    <div className="halved">
      <div className="halved-name">
        <div>
          <h1>FAQ</h1>
          <Figure text="?" by="person" />
        </div>
      </div>
      <div className="halved-text">
        {questions.map(({ ask, answer }, index) => (
          <details key={ask} className="question" open={index === 0}>
            <summary>{ask}</summary>
            <p>{answer}</p>
          </details>
        ))}
        <a className="button main" href="/editor/">
          Open editor
        </a>
      </div>
      <script type="application/ld+json">{JSON.stringify(data).replaceAll("<", "\\u003c")}</script>
    </div>
  );
}
