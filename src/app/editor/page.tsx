import { Studio } from "@/studio/Studio";
import { pageMetadata, site } from "../site";

export const metadata = pageMetadata("/editor/", "Compare screenshots", site.description);

/** Runs before anything is shown: whoever left work here, or comes with a pair, does not see the example first. */
const early = `try{if(localStorage.getItem("pixelproof.work")||/[?&](sample|inbox)=/.test(location.search))document.documentElement.dataset.work=""}catch{}`;

export default function Page() {
  return (
    <>
      <script>{early}</script>
      <Studio />
    </>
  );
}
