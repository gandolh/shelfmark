import { createAccounts, createSqliteStore, seedUsers, type Accounts } from "../../../vendor/ward/ward-auth.js";
import type { Db } from "../../db/open.js";

export const OWNER_ROLE = "owner";

export function openAccounts(db: Db): Accounts {
  return createAccounts({ store: createSqliteStore(db) });
}

export async function seedOwner(accounts: Accounts, owner: { username: string; password: string }): Promise<boolean> {
  const result = await seedUsers(accounts, [{ ...owner, role: OWNER_ROLE }]);
  return result.created.length > 0;
}
