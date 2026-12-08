"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { canManageStaff, useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

const PUBLIC_PATHS = new Set(["/login", "/register", "/invite"]);

export function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, clinic, ready, signOut } = useAuth();
  const isPublic = PUBLIC_PATHS.has(pathname);

  useEffect(() => {
    if (!ready || isPublic) {
      return;
    }
    if (!user) {
      router.replace("/login");
      return;
    }
    if (!clinic && pathname !== "/clinics") {
      router.replace("/clinics");
    }
  }, [clinic, isPublic, pathname, ready, router, user]);

  if (!ready) {
    return <div className="p-6 text-sm text-muted-foreground">Loading...</div>;
  }

  if (isPublic) {
    return <div className="flex min-h-screen items-center justify-center p-6">{children}</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
          <div className="flex items-center gap-4">
            <Link href="/board" className="font-semibold">
              Clinic Board
            </Link>
            {clinic ? (
              <nav className="flex items-center gap-3 text-sm">
                <Link className="hover:underline" href="/board">
                  Today
                </Link>
                <Link className="hover:underline" href="/appointments">
                  Appointments
                </Link>
                {canManageStaff(clinic.role) ? (
                  <Link className="hover:underline" href="/staff">
                    Staff
                  </Link>
                ) : null}
              </nav>
            ) : null}
          </div>
          <div className="flex items-center gap-3 text-sm">
            {clinic ? (
              <Link className="text-muted-foreground hover:underline" href="/clinics">
                Switch clinic
              </Link>
            ) : null}
            {user ? (
              <Button variant="outline" size="sm" onClick={() => void signOut()}>
                Sign out
              </Button>
            ) : null}
          </div>
        </div>
      </header>
      <Separator />
      <main className="mx-auto max-w-6xl px-6 py-6">{children}</main>
    </div>
  );
}
