import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Play, Sparkles, LayoutDashboard, LogIn, BookOpen } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";

async function ShowcaseContent() {
  await connection();
  const [user, publicProjects] = await Promise.all([
    getCurrentUser(),
    prisma.project.findMany({
      where: { visibility: "PUBLIC" },
      orderBy: { updatedAt: "desc" },
      include: {
        author: { select: { name: true } },
        assets: {
          where: { type: "BACKGROUND" },
          take: 1,
          orderBy: { createdAt: "asc" },
          select: { url: true },
        },
        _count: { select: { nodes: true } },
      },
    }),
  ]);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-900/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <Sparkles className="h-5 w-5 text-indigo-400" />
            <span>VN Studio</span>
          </Link>

          <nav className="flex items-center gap-3">
            {user ? (
              <Link
                href="/dashboard"
                className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
              >
                <LayoutDashboard className="h-3.5 w-3.5" /> Creator Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  <LogIn className="h-3.5 w-3.5" /> Sign In
                </Link>
                <Link
                  href="/login"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  Start Creating
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <section className="border-b border-zinc-800/80 bg-gradient-to-b from-indigo-950/25 to-zinc-950 px-6 py-14 text-center">
        <div className="mx-auto max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Interactive Visual Novels, Built & Played in the Browser
          </h1>
          <p className="mt-3 text-sm text-zinc-400">
            Explore community stories with branching paths, dynamic flags, and full audio—or launch the studio to build your own.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-200">
            <BookOpen className="h-4 w-4 text-indigo-400" />
            Published Stories ({publicProjects.length})
          </h2>
        </div>

        {publicProjects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 p-12 text-center">
            <p className="text-sm text-zinc-400">
              No public visual novels have been published yet.
            </p>
            <Link
              href={user ? "/dashboard" : "/login"}
              className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
            >
              Create & Publish the First Story
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {publicProjects.map((vn) => {
              const coverUrl = vn.assets[0]?.url;
              return (
                <article
                  key={vn.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 transition hover:border-indigo-500/60"
                >
                  <div className="relative h-40 w-full bg-zinc-950">
                    {coverUrl ? (
                      <img
                        src={coverUrl}
                        alt={vn.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-indigo-950/60 via-zinc-900 to-zinc-950 text-xs text-zinc-500">
                        No Cover Background
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <h3 className="font-semibold text-zinc-100">{vn.title}</h3>
                      <p className="mt-0.5 text-[11px] text-indigo-400">
                        by {vn.author.name || "Community Creator"}
                      </p>
                      <p className="mt-2 line-clamp-2 text-xs text-zinc-400">
                        {vn.description || "An interactive browser visual novel."}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-zinc-800 pt-3">
                      <span className="text-[11px] text-zinc-500">
                        {vn._count.nodes} scenes
                      </span>
                      <Link
                        href={`/play/${vn.slug}`}
                        className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                      >
                        <Play className="h-3.5 w-3.5" /> Play Now
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-sm text-zinc-400">
          Loading VN Studio...
        </div>
      }
    >
      <ShowcaseContent />
    </Suspense>
  );
}
