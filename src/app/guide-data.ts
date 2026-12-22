export const guide = {
  kind: "Visual comparison",
  input: "PNG, JPG, WebP",
  output: "PNG, JSON",
  steps: [
    "Open the earlier screenshot as image A and the revision as image B.",
    "Drag the divider, then switch to Difference or Mask to isolate changes.",
    "Adjust tolerance to ignore minor changes and export the current view.",
  ],
  question: "How are images of different sizes compared?",
  answer:
    "By default, the images line up at the top left on a white background. You can centre them or choose a black background. Large images are scaled down so the longer side is at most 3,200 pixels.",
} as const;
