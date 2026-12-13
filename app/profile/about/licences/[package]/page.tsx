import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ProfileSubPage } from "@/components/profile/sub-page";
import { getLicensedPackage, getLicensedPackages } from "@/lib/licences/load";
import { profileRoutes } from "@/lib/profile/routes";

type Props = { params: Promise<{ package: string }> };

export function generateStaticParams() {
  const all = getLicensedPackages().map((p) => ({ package: p.slug }));
  // Cache Components refuses an empty list (the list is missing in a build
  // without the prebuild step); the placeholder shows "not found".
  return all.length ? all : [{ package: "none" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getLicensedPackage((await params).package);
  return { title: p ? `${p.name} licence` : "Licence" };
}

export default async function LicencePage({ params }: Props) {
  const p = getLicensedPackage((await params).package);
  if (!p) notFound();

  return (
    <ProfileSubPage
      title={p.name}
      description={`Version ${p.version} · ${p.licence}`}
      back={{ href: profileRoutes.licences, label: "Open-source licences" }}
    >
      <a
        href={p.link}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-medium text-primary underline-offset-4 hover:underline [overflow-wrap:anywhere]"
      >
        <ExternalLink aria-hidden className="size-4 shrink-0" />
        Source and licence
      </a>
      {p.text ? (
        <pre className="surface mt-4 overflow-x-auto p-4 font-mono text-[0.8125rem] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere] md:p-5">
          {p.text}
        </pre>
      ) : (
        <p className="surface mt-4 p-4 text-[0.9375rem] leading-relaxed md:p-5">
          This package doesn&apos;t include a separate licence file. Its licence
          is {p.licence}; see the link above for the full terms.
        </p>
      )}
    </ProfileSubPage>
  );
}
