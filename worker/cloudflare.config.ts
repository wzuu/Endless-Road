import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "endless-road-leaderboard",
    entrypoint: "./index.mjs",
    compatibilityDate: "2026-12-22",
    workersDev: true,
    domains: ["endlessroad-rank.3kkk.cn"],
    env: { DB: bindings.d1({ name: "endless-road-leaderboard" }) },
    observability: { enabled: true, traces: { enabled: true, headSamplingRate: 0.1 } },
  },
});
