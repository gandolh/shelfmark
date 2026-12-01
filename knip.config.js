import preset from "./vendor/house-style/knip.json" with { type: "json" };

export default {
  ...preset,
  ignoreBinaries: ["pdftotext"],
  workspaces: {
    ".": { entry: ["docs/images/*.mjs"] },
    server: {
      entry: ["src/features/lookup/cip/cli.ts", "src/features/recommendations/similar/embed-child.ts", "scripts/*.ts"],
    },
    web: { entry: ["src/ocr/fixtures/record.ts"] },
  },
};
