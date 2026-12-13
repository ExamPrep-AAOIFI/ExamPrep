import { cn } from "@/lib/utils";

/** Arabic text: right-to-left, in the Arabic font, slightly larger. */
export function Arabic({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      lang="ar"
      dir="rtl"
      className={cn("font-arabic text-[1.15em] leading-normal", className)}
    >
      {children}
    </span>
  );
}

const ARABIC_RUN =
  /([؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿](?:[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿\s]*[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿])?)/;

/** Wraps any Arabic inside a plain string, e.g. "Ṣarf (صرف)". */
export function WithArabic({ text }: { text: string }) {
  const parts = text.split(ARABIC_RUN);
  return parts.map((part, i) =>
    i % 2 === 1 ? <Arabic key={i}>{part}</Arabic> : part,
  );
}
