import { pageMetadata, site } from "../site";

export const metadata = pageMetadata("/privacy/", "Privacy", site.description);

export default function Page() {
  return (
    <section className="page">
      <h1>Privacy</h1>
    </section>
  );
}
