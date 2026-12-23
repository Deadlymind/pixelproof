import { DesignNote } from "@/design/DesignSwitch";
import { Figure } from "@/ui/Figure";
import { pageMetadata } from "../site";
import { Saved } from "./Saved";

const lead = "Your pictures are opened, compared and exported in this browser. There is no server that could receive them, and there is no account.";
export const metadata = pageMetadata("/privacy/", "Privacy", lead);

export default function Page() {
  return (
    <div className="halved">
      <div className="halved-name" data-field="after">
        <div>
          <h1>Privacy</h1>
          <Figure text="0" />
          <p>That is how many of your pictures are uploaded.</p>
        </div>
      </div>
      <div className="halved-text">
        <section>
          <h2>Files stay on your device</h2>
          <p>{lead}</p>
        </section>
        <section>
          <h2>What this browser keeps</h2>
          <ul>
            <li>
              <strong>The last work</strong> <span>The pictures you opened, with their zones and settings, so that they are there when you come back. They are replaced by the next ones. If you work in two tabs, both versions are kept.</span>
            </li>
            <li>
              <strong>Your choices</strong> <span>The language, and light or dark.</span>
            </li>
            <li>
              <strong>The app itself</strong> <span>Its own files, so that the editor opens without a connection.</span>
            </li>
          </ul>
          <Saved />
        </section>
        <section>
          <h2>What happens on the way</h2>
          <p>The pages come from a web server. Like any other, it sees the address of your device when a page loads. PixelProof has no analytics, no tracking cookies and no adverts.</p>
          <DesignNote />
        </section>
        <section>
          <h2>When you pass something on</h2>
          <p>“Send to…” opens another Loadout app in a new tab and hands the picture over inside your browser. A report contains your pictures: look through it for personal details before you share it.</p>
        </section>
      </div>
    </div>
  );
}
