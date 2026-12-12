import { defineConfig } from "vitest/config";

/** Harness tests + implemented graph lessons. stub-webapp tests stay red until the student implements; /evaluate runs them. */
export default defineConfig({
  test: {
    include: [
      "src/**/*.test.ts",
      "lessons/bfs/**/*.test.ts",
      "lessons/dfs/**/*.test.ts",
      "lessons/dijkstra/**/*.test.ts",
    ],
  },
});
