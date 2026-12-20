import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config([
  { ignores: ["dist", ".wrangler"] },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [js.configs.recommended, tseslint.configs.recommended, reactHooks.configs.flat.recommended],
    plugins: { "react-refresh": reactRefresh },
    rules: {
      // Every scene module deliberately exports its `<Name>Scene` component
      // alongside a fixed `<NAME>_SIZE` layout constant (the era registry
      // reads both) — that's the whole app, so the fast-refresh tradeoff this
      // rule warns about is an accepted, permanent part of the design here.
      "react-refresh/only-export-components": "off",
    },
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
    },
  },
]);
