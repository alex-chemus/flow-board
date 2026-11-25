import { POSTGRES_INTEGER_MAX } from "@/lib/constants/postgres";

export function parseEntityId(value: string): number | null {
  if (!/^[1-9]\d{0,9}$/.test(value)) {
    return null;
  }
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id > POSTGRES_INTEGER_MAX) {
    return null;
  }
  return id;
}
