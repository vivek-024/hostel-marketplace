import { runMigrations } from "./client";

async function main() {
  const applied = await runMigrations();
  if (applied.length === 0) {
    console.log("Database migrations are already up to date.");
  } else {
    console.log(`Applied migrations: ${applied.join(", ")}`);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
