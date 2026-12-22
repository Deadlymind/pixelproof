/**
 * The typeface of the page as a style rule with the letters inside, so that a
 * file of its own looks the same. Empty when it cannot be had: the file then
 * falls back to a typeface of the device.
 */
export async function typeface(family: string): Promise<string> {
  const bare = (name: string) => name.split(",")[0].replace(/["']/g, "").trim();
  const wanted = bare(getComputedStyle(document.body).fontFamily);
  try {
    for (const sheet of document.styleSheets) {
      for (const rule of sheet.cssRules) {
        if (!(rule instanceof CSSFontFaceRule) || bare(rule.style.getPropertyValue("font-family")) !== wanted) continue;
        // The page loads each alphabet as a file of its own. This is the one that starts with the basic Latin letters.
        if (!/U\+0{1,6}-/i.test(rule.style.getPropertyValue("unicode-range"))) continue;
        const address = /url\(["']?([^"')]+)/.exec(rule.style.getPropertyValue("src"))?.[1];
        const answer = address ? await fetch(new URL(address, sheet.href ?? location.href)) : null;
        if (!answer?.ok) continue;
        const letters = new Uint8Array(await answer.arrayBuffer());
        let text = "";
        for (let at = 0; at < letters.length; at += 8192) text += String.fromCharCode(...letters.subarray(at, at + 8192));
        return `@font-face{font-family:"${family}";font-weight:300 800;src:url(data:font/woff2;base64,${btoa(text)}) format("woff2")}`;
      }
    }
  } catch {
    // A style sheet that may not be read, or no connection.
  }
  return "";
}
