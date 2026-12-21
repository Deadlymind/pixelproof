export const guide = {
  kind: "Visual comparison",
  input: "PNG, JPG, WebP",
  output: "PNG, JSON",
  steps: [
    "Open the earlier screenshot as image A and the revision as image B.",
    "Drag the divider, then switch to Difference or Mask to isolate changes.",
    "Adjust tolerance to ignore minor changes and export the current view.",
  ],
  question: "How do different image sizes compare?",
  answer:
    "Both images align at the top left on white by default. You can centre them or switch to black. Large images scale to a maximum long edge of 3,200 pixels.",
} as const;
