import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "no-console": ["warn", { allow: ["warn", "error"] }],
      eqeqeq: ["error", "always"],
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  {
    // Código de cliente não pode importar módulos só-de-servidor.
    files: ["src/ui/**/*.{ts,tsx}"],
    ignores: ["src/ui/shell/app-shell.tsx"],
    rules: {
      "no-restricted-imports": ["error", { patterns: ["@/lib/supabase/server", "@/lib/auth/*"] }],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "next-env.d.ts",
    "src/lib/supabase/database.types.ts",
  ]),
]);

export default eslintConfig;
