import { pageMetadata, site } from "../site";

export const metadata = pageMetadata("/faq/", "FAQ", site.description);

export default function Page() {
  return (
    <section className="page">
      <h1>FAQ</h1>
    </section>
  );
}
