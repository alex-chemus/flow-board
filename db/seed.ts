import { randomUUID } from "crypto";
import { inArray } from "drizzle-orm";
import { hasPassword } from "@/lib/password";
import { db } from "./index";
import { DELETED_USER_ID, user } from "./schema";

type SeedUser = {
  id?: number;
  username: string;
  password: string;
};

async function seed() {
  const usersToSeed: SeedUser[] = [
    {
      id: DELETED_USER_ID,
      username: "deleted_user",
      password: await hasPassword(randomUUID()),
    },
    {
      username: "admin",
      password: await hasPassword("admin"),
    },
  ];

  const existingUsers = await db
    .select({ username: user.username })
    .from(user)
    .where(
      inArray(
        user.username,
        usersToSeed.map((seedUser) => seedUser.username),
      ),
    );
  const existingUsernames = new Set(
    existingUsers.map((existingUser) => existingUser.username),
  );

  const newUsers = usersToSeed.filter(
    (seedUser) => !existingUsernames.has(seedUser.username),
  );

  if (newUsers.length === 0) {
    console.log("All default users already exist, skipping seed");
    return;
  }

  for (const newUser of newUsers) {
    console.log(`Seeding user "${newUser.username}"...`);

    if (newUser.id !== undefined) {
      await db.insert(user).overridingSystemValue().values(newUser);
    } else {
      await db.insert(user).values(newUser);
    }
  }

  console.log("Seed completed");
}

seed().catch(console.error);
