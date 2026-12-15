import Link from "next/link";

import { NotFoundRecovery } from "@/components/update/not-found-recovery";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/ui/page";
import { t } from "@/lib/i18n";

/**
 * Shown for any page that doesn't exist (and for notFound()). A tab still
 * running an older build can land here while a new version goes live, so
 * NotFoundRecovery first checks for a newer build and reloads into it.
 */
export default function NotFound() {
  return (
    <PageShell width="narrow">
      <h1 className="text-2xl font-semibold">{t("notFound.title")}</h1>
      <p className="mt-2 text-muted-foreground">{t("notFound.body")}</p>
      <NotFoundRecovery />
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Button asChild size="lg">
          <Link href="/">{t("notFound.home")}</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/learn">{t("notFound.learn")}</Link>
        </Button>
      </div>
    </PageShell>
  );
}
