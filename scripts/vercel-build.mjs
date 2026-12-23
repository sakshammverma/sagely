// Vercel runs this instead of `npm run build` (see "vercel-build" in package.json).
// Production deploys apply database migrations first; preview deploys never touch the schema.
import { spawnSync } from "node:child_process";

const run = (args) => {
  const { status } = spawnSync(process.execPath, args, { stdio: "inherit" });
  if (status !== 0) process.exit(status ?? 1);
};
if (process.env.VERCEL_ENV === "production") run(["scripts/migrate.mjs"]);
run(["node_modules/next/dist/bin/next", "build"]);
