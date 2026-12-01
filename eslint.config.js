import { houseStyle } from "./vendor/house-style/eslint.config.js";

export default [
  ...houseStyle({
    root: import.meta.dirname,
    web: "web/src",
    server: "server/src",
    scripts: ["scripts", "server/scripts", "docs/images", "web/src/ocr/fixtures"],
    console: ["server/src/server.ts", "server/src/seed.ts", "server/src/features/lookup/cip/cli.ts"],
    defaultExports: ["web/src/scanner/ScannerDemo.tsx"],
    tailwind: { css: "web/src/styles/index.css", order: true },
    ignores: ["data/**", "**/dev-dist/**"],
    typed: { allowDefaultProject: ["server/scripts/*.ts"] },
    assertFunctionNames: ["expect", "expectTypeOf", "expectStep"],
  }),
];
