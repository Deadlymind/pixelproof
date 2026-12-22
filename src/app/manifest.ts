import { appManifest } from "@/kit/manifest";
import { site } from "./site";

export const dynamic = "force-static";
export default () =>
  appManifest(site.id, {
    description: site.description,
    themeColor: "#ffffff",
    backgroundColor: "#eceef1",
    shortcuts: [
      { name: "Compare two screenshots", url: "/editor/" },
      { name: "Play spot the difference", url: "/" },
    ],
  });
