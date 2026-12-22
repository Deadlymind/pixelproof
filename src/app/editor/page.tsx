import { pageMetadata, site } from "../site";

export const metadata = pageMetadata("/editor/", "Editor", site.description);

export default function Page() {
  return (
    <section className="page">
      <h1>Editor</h1>
    </section>
  );
}
