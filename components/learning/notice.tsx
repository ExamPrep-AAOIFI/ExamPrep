import { cn } from "@/lib/utils";

/** A short message box for the learning screens (info or warning tone). */
export function Notice({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: "info" | "warning";
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "warning" ? "alert" : "status"}
      className={cn(
        "rounded-xl border px-5 py-4 leading-relaxed",
        tone === "warning"
          ? "border-warning bg-warning-soft text-warning-strong"
          : "border-info bg-info-soft text-info-strong",
        className,
      )}
    >
      {title ? <p className="font-semibold">{title}</p> : null}
      <div className={cn(title && "mt-1")}>{children}</div>
    </div>
  );
}
