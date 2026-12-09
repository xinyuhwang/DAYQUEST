import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RecapView } from "@/components/recap/RecapView";
import { Card } from "@/components/ui";
import { getDayContext } from "@/lib/missions/server";
import { getRecap } from "@/lib/recap/server";

export const metadata: Metadata = { title: "Monthly recap · DAYQUEST" };

export default function RecapPage({ searchParams }: PageProps<"/recap">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-6 sm:py-10">
      {/* Per-user data: rendered per request. */}
      <Suspense fallback={<Card className="h-96 animate-pulse" aria-busy>{null}</Card>}>
        <Recap searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Recap({ searchParams }: { searchParams: PageProps<"/recap">["searchParams"] }) {
  const { month } = await searchParams;
  if (month !== undefined && (typeof month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))) notFound();
  const ctx = await getDayContext();
  const page = await getRecap(ctx, month);
  if (!page) notFound();
  return <RecapView page={page} today={ctx.today} />;
}
