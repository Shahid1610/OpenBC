import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    rules: {
      // The React Compiler-coherent rules shipped in eslint-plugin-react-hooks@7
      // flag common, legitimate React patterns used throughout this codebase
      // (e.g. fetching inside effects with function declarations declared after
      // the effect, ref writes, and Date.now() in event handlers). These are
      // treated as errors here but are not actionable in the current app
      // architecture, so they are relaxed to warnings to surface them without
      // blocking `npm run lint`.
      "react-hooks/immutability": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/set-state-in-render": "warn",
      "react-hooks/no-deriving-state-in-effects": "warn",
    },
  },
]);

export default eslintConfig;
