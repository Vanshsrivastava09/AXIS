import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const base = compat.extends("next/core-web-vitals", "next/typescript");

const config = [
  {
    ignores: [
      "**/.next/**",
      "**/node_modules/**",
      "**/dist/**",
      "**/build/**",
      "**/out/**",
      "**/.turbo/**",
      "**/.output/**",
      "**/coverage/**",
      "**/npm-debug.log",
      "**/yarn-error.log",
      "next-env.d.ts",
    ],
  },
  ...base,
  {
    rules: {
      "react/no-unescaped-entities": "off",
    },
  },
];

export default config;


