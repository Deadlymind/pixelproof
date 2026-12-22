import { pageMetadata, site } from "../site";

export const metadata = pageMetadata("/guide/", "How it works", site.description);

export default function Page() {
  return (
    <section className="page">
      <h1>How it works</h1>
    </section>
  );
}
