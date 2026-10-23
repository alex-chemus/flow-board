import { hash, verify, Options } from "@node-rs/argon2";

const HASH_OPTIONS: Options = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

export async function hasPassword(password: string) {
  return await hash(password, HASH_OPTIONS);
}

export async function verifyPassword(password: string, hash: string) {
  try {
    return await verify(hash, password, HASH_OPTIONS);
  } catch {
    return false;
  }
}
