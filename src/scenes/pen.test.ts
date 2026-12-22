import { expect, it } from "vitest";
import { directionOf } from "./pen";

it("reads Arabic from the right, and figures and names from the left", () => {
  expect(directionOf("الضباب")).toBe("rtl");
  expect(directionOf("المد 02:04")).toBe("rtl");
  expect(directionOf("2.4 km")).toBe("ltr");
  expect(directionOf("Marigold")).toBe("ltr");
  expect(directionOf("霧")).toBe("ltr");
});
