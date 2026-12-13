import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { checkSupabaseConnection } from "@/lib/supabase/check-connection";

export const metadata: Metadata = {
  title: "Status · CPSS Prep",
};

export default function StatusPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6 md:px-8">
      <Card className="w-full max-w-md md:max-w-lg md:py-10">
        <CardHeader className="gap-2 md:px-10">
          <CardTitle className="text-2xl font-bold tracking-tight md:text-3xl">
            System status
          </CardTitle>
          <CardDescription className="text-base">
            Checks the connection to the database.
          </CardDescription>
        </CardHeader>
        <CardContent className="md:px-10">
          <Suspense
            fallback={
              <p className="text-base text-muted-foreground" role="status">
                Checking Supabase…
              </p>
            }
          >
            <SupabaseStatus />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}

async function SupabaseStatus() {
  // Run the check on every request, not once at build time.
  await connection();
  const result = await checkSupabaseConnection();

  if (result.ok) {
    return (
      <p className="text-lg font-medium" role="status">
        Supabase connected ✅
      </p>
    );
  }

  return (
    <div
      className="rounded-lg border border-destructive/40 bg-destructive/10 p-4"
      role="alert"
    >
      <p className="text-lg font-medium text-destructive">
        Supabase not connected ❌
      </p>
      <p className="mt-2 text-base [overflow-wrap:anywhere]">{result.message}</p>
    </div>
  );
}
