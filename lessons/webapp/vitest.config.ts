import { defineConfig } from "vitest/config";

/** Used only by stub-webapp evaluate() — not by repo-root `npm test`. */
export default defineConfig({
  test: {
    include: ["lessons/webapp/**/*.test.ts"],
  },
});
