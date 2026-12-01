import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { openAccounts, seedOwner } from "./plugins/auth/accounts.js";
import { loadEnvFile, loadSeedConfig } from "./config.js";
import { databasePath, openDb } from "./db/open.js";

loadEnvFile();

async function ask(question: string, secret = false): Promise<string> {
  if (!process.stdin.isTTY) return "";
  let muted = false;
  const output = new Writable({
    write(chunk: Buffer | string, encoding, done) {
      if (!muted) process.stdout.write(chunk, encoding);
      done();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  try {
    const answer = rl.question(question);
    muted = secret;
    return secret ? await answer : (await answer).trim();
  } finally {
    rl.close();
    if (secret) process.stdout.write("\n");
  }
}

async function main(): Promise<void> {
  const settings = loadSeedConfig();
  const username = settings.username || (await ask("Username: "));
  const password = settings.password || (await ask("Password: ", true));
  if (username === "" || password === "") {
    throw new Error("Set SEED_USERNAME and SEED_PASSWORD in the environment, or run this in a terminal to be asked.");
  }

  const db = openDb(databasePath(settings.dataDir), { readingsTo: settings.readingsTo });
  try {
    const created = await seedOwner(openAccounts(db), { username, password });
    console.log(created ? `Created ${username}.` : `${username} already exists; left as it was.`);
  } finally {
    db.close();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
