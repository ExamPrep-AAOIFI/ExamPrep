/** The fallback while an admin page checks the role and loads. */
export function AdminLoading() {
  return (
    <p className="text-base text-muted-foreground" role="status">
      Loading…
    </p>
  );
}
