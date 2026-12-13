import { diffHunks } from "@/lib/admin/diff";
import { cn } from "@/lib/utils";

/** Before/after of one file: changed lines with a little context, in hunks. */
export function DiffView({ path, before, after }: { path: string; before: string; after: string }) {
  const hunks = diffHunks(before, after);
  const added = hunks.flatMap((h) => h.lines).filter((l) => l.kind === "add").length;
  const removed = hunks.flatMap((h) => h.lines).filter((l) => l.kind === "del").length;
  return (
    <figure className="surface overflow-hidden">
      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-3 text-sm">
        <code className="font-medium text-heading [overflow-wrap:anywhere]">{path}</code>
        <span className="text-muted-foreground">
          <span className="text-valid-strong">+{added}</span> <span className="text-invalid-strong">−{removed}</span>
        </span>
      </figcaption>
      {hunks.length === 0 ? (
        <p className="px-4 py-3 text-muted-foreground">No changes.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse font-mono text-[0.8125rem] leading-relaxed">
            <caption className="sr-only">Changes in {path}: removed lines marked minus, added lines marked plus.</caption>
            {hunks.map((hunk, h) => (
              <tbody key={h} className="border-b border-border/70 last:border-0">
                {hunk.lines.map((line, i) => (
                  <tr
                    key={i}
                    className={cn(
                      line.kind === "add" && "bg-valid-soft text-valid-strong",
                      line.kind === "del" && "bg-invalid-soft text-invalid-strong",
                    )}
                  >
                    <td className="w-10 px-2 text-right align-top text-muted-foreground tabular-nums select-none">
                      {line.old ?? ""}
                    </td>
                    <td className="w-10 px-2 text-right align-top text-muted-foreground tabular-nums select-none">
                      {line.new ?? ""}
                    </td>
                    <td className="w-5 align-top select-none" aria-hidden={line.kind === "same"}>
                      {line.kind === "add" ? "+" : line.kind === "del" ? "−" : ""}
                      {line.kind !== "same" ? (
                        <span className="sr-only">{line.kind === "add" ? " added" : " removed"}</span>
                      ) : null}
                    </td>
                    <td className="pr-4 align-top break-words whitespace-pre-wrap">{line.text || " "}</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      )}
    </figure>
  );
}
