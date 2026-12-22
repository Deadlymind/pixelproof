import { Game } from "@/game/Game";
import { OnePixel } from "@/home/OnePixel";
import { Wall } from "@/home/Wall";
import { Ways } from "@/home/Ways";
import { YourTurn } from "@/home/YourTurn";
import { site } from "./site";
import "@/home/home.css";

export default function Page() {
  return (
    <>
      <script type="application/ld+json">
        {JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: site.name,
          url: site.address,
          description: site.description,
          applicationCategory: "DeveloperApplication",
          operatingSystem: "Any",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        })}
      </script>
      <Game />
      <Ways />
      <OnePixel />
      <Wall />
      <YourTurn />
    </>
  );
}
