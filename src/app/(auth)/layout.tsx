
import type { ReactNode } from "react";

type AuthLayoutProps = {
  children: ReactNode;
};

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-10 text-center">
          <span className="text-xl font-bold tracking-tight text-foreground">
            Decision OS
          </span>
          <p className="mt-2 text-sm text-muted-foreground">
            Think clearly. Decide confidently.
          </p>
        </div>

        {children}
      </div>
    </main>
  );
}
