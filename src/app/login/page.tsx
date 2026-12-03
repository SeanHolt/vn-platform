import { Suspense } from "react";
import { AuthForm } from "@/components/auth/AuthForm";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-4 text-zinc-100">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-bold tracking-tight">VN Studio</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Sign in to build visual novels or play member-only stories
        </p>
      </div>
      <Suspense fallback={<div className="text-sm text-zinc-400">Loading...</div>}>
        <AuthForm />
      </Suspense>
    </main>
  );
}
