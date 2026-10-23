import { drizzle } from "drizzle-orm/node-postgres";
import "dotenv/config";

const connectionString = process.env.DATABASE_URL!;

export const db = drizzle(connectionString);
