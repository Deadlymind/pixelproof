// The invented screens as files, drawn once while the site is built.
import { drawings } from "@/scenes/svg";

export const dynamic = "force-static";
export const dynamicParams = false;

export const generateStaticParams = () => Object.keys(drawings).map((file) => ({ file }));

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  return new Response(drawings[(await params).file](), { headers: { "content-type": "image/svg+xml" } });
}
