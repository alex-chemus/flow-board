import Link from "next/link";
import { getCurrentUserProfile } from "@/lib/dal";
import { logout } from "@/app/actions/auth";

/**
 * Display-only auth status for the shared layout (login/register links, or a logout
 * control). This is NOT an authorization check — per Next.js's authentication guide,
 * auth checks belong close to the data/action they protect (the sessionCheck anchor in
 * lib/dal.ts), not in a shared layout.
 */
export default async function AuthStatus() {
  const profile = await getCurrentUserProfile();

  if (!profile) {
    return (
      <nav className="flex gap-4 text-sm">
        <Link href="/login" data-testid="header-login" className="underline">
          Войти
        </Link>
        <Link
          href="/register"
          data-testid="header-register"
          className="underline"
        >
          Регистрация
        </Link>
      </nav>
    );
  }

  return (
    <form action={logout} className="flex items-center gap-3 text-sm">
      <span data-testid="header-username" className="text-zinc-500">
        {profile.username}
      </span>
      <button type="submit" data-testid="header-logout" className="underline">
        Выйти
      </button>
    </form>
  );
}
