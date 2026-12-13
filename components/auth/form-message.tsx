export function FormMessage({
  type,
  children,
}: {
  type: "error" | "success" | "info";
  children: React.ReactNode;
}) {
  const styles = {
    error: "border-destructive/40 bg-destructive/10 text-destructive",
    success: "border-emerald-600/40 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300",
    info: "border-border bg-muted text-foreground",
  }[type];

  return (
    <div
      className={`rounded-lg border p-4 text-base [overflow-wrap:anywhere] ${styles}`}
      role={type === "error" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}
