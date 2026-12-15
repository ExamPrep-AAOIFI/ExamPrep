import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { toCardType, type CheckpointData } from "@/lib/content/cards";
import type { DiagramData } from "@/lib/content/diagram";
import {
  CALLOUT_TYPES,
  remarkLesson,
  type CalloutType,
} from "@/lib/content/remark-lesson";
import { cn } from "@/lib/utils";

import { Callout } from "./callout";
import { LessonCard } from "./card-deck";
import { Checkpoint } from "./checkpoint";
import { Diagram } from "./diagram";

function textOf(children: React.ReactNode): string {
  if (typeof children === "string") return children;
  if (Array.isArray(children)) return children.map(textOf).join("");
  return "";
}

const components: Components = {
  h2({ node, children, ...props }) {
    void node;
    // "Part A: About this standard" → small eyebrow + title.
    const text = textOf(children);
    const part = /^(Part [A-Z0-9]+):\s*(.+)$/.exec(text);
    if (part) {
      return (
        <h2
          {...props}
          className="mt-16 mb-5 scroll-mt-32 text-[calc(1.625rem*var(--lesson-scale))] leading-tight font-semibold tracking-tight first:mt-4 md:text-[calc(1.875rem*var(--lesson-scale))]"
        >
          <span className="mb-2 block font-sans text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            {part[1]}
          </span>
          {part[2]}
        </h2>
      );
    }
    return (
      <h2
        {...props}
        className="mt-14 mb-4 scroll-mt-32 text-[calc(1.5rem*var(--lesson-scale))] leading-tight font-semibold tracking-tight first:mt-4 md:text-[calc(1.75rem*var(--lesson-scale))]"
      >
        {children}
      </h2>
    );
  },
  h3({ node, ...props }) {
    void node;
    return (
      <h3
        {...props}
        className="mt-12 mb-3 scroll-mt-32 text-[calc(1.25rem*var(--lesson-scale))] leading-snug font-semibold tracking-tight md:text-[calc(1.375rem*var(--lesson-scale))]"
      />
    );
  },
  h4({ node, ...props }) {
    void node;
    return (
      <h4
        {...props}
        className="mt-10 mb-2 scroll-mt-32 text-[calc(1.125rem*var(--lesson-scale))] leading-snug font-semibold"
      />
    );
  },
  p({ node, ...props }) {
    void node;
    return <p {...props} className="my-5" />;
  },
  strong({ node, ...props }) {
    void node;
    return <strong {...props} className="font-semibold text-foreground" />;
  },
  a({ node, ...props }) {
    void node;
    return (
      <a
        {...props}
        className="font-medium text-primary underline decoration-primary/40 underline-offset-[3px] hover:decoration-primary"
      />
    );
  },
  ul({ node, ...props }) {
    void node;
    return (
      <ul
        {...props}
        className="my-5 list-disc space-y-2 pl-6 marker:text-primary/70"
      />
    );
  },
  ol({ node, ...props }) {
    void node;
    return (
      <ol
        {...props}
        className="my-5 list-decimal space-y-2 pl-6 marker:font-semibold marker:text-primary/80"
      />
    );
  },
  li({ node, ...props }) {
    void node;
    return <li {...props} className="pl-1" />;
  },
  // Tables scroll sideways inside their own box on narrow screens.
  table({ node, ...props }) {
    void node;
    return (
      <div
        role="region"
        aria-label="Table (scrolls sideways)"
        tabIndex={0}
        className="my-7 overflow-x-auto rounded-lg border border-border/70"
      >
        <table
          {...props}
          className="w-full border-collapse text-left text-[0.9375em] leading-normal"
        />
      </div>
    );
  },
  th({ node, ...props }) {
    void node;
    return (
      <th
        {...props}
        className="min-w-36 bg-muted px-4 py-3 align-bottom font-semibold text-foreground"
      />
    );
  },
  td({ node, ...props }) {
    void node;
    return (
      <td
        {...props}
        className="min-w-36 border-t border-border px-4 py-3 align-top"
      />
    );
  },
  blockquote({ node, ...props }) {
    void node;
    return (
      <blockquote
        {...props}
        className="my-6 border-l-[3px] border-border pl-4 text-muted-foreground italic"
      />
    );
  },
  hr() {
    return <hr className="my-12 border-border" />;
  },
  // One <section> per lesson card (see remark-lesson.ts).
  section({ node, children, ...props }) {
    void node;
    const p = props as Record<string, unknown>;
    const type = p["data-card"] as string | undefined;
    if (type === undefined) return <section {...props}>{children}</section>;
    return (
      <LessonCard type={toCardType(type)} index={Number(p["data-index"])}>
        {children}
      </LessonCard>
    );
  },
  div({ node, children, ...props }) {
    void node;
    const p = props as Record<string, unknown>;
    const diagram = p["data-diagram"] as string | undefined;
    if (diagram !== undefined) {
      let data: DiagramData | null = null;
      try {
        data = diagram === "invalid" ? null : (JSON.parse(diagram) as DiagramData);
      } catch {
        data = null;
      }
      return <Diagram data={data} />;
    }
    const raw = p["data-checkpoint"] as string | undefined;
    if (raw === undefined) return <div {...props}>{children}</div>;
    let data: CheckpointData | null = null;
    try {
      data = raw === "invalid" ? null : (JSON.parse(raw) as CheckpointData);
    } catch {
      data = null;
    }
    return <Checkpoint data={data} />;
  },
  aside({ node, children, ...props }) {
    void node;
    const p = props as Record<string, unknown>;
    const type = p["data-callout"] as string | undefined;
    if (type && (CALLOUT_TYPES as readonly string[]).includes(type)) {
      return (
        <Callout
          type={type as CalloutType}
          title={(p["data-title"] as string | undefined) ?? undefined}
        >
          {children}
        </Callout>
      );
    }
    return <aside {...props}>{children}</aside>;
  },
};

/** For the editor's live preview: cards render as plain sections (no deck). */
const previewComponents: Components = {
  ...components,
  section({ node, children, ...props }) {
    void node;
    const p = { ...(props as Record<string, unknown>) };
    delete p["data-card"];
    delete p["data-index"];
    return <section {...(p as React.ComponentProps<"section">)}>{children}</section>;
  },
};

/**
 * Renders a lesson's Markdown on the server, with our styled blocks. The
 * lesson is grouped into cards, so it must sit inside a <CardDeck>, except
 * with `preview` (the admin editor), where each card is a plain section.
 */
export function LessonMarkdown({
  markdown,
  className,
  preview = false,
}: {
  markdown: string;
  className?: string;
  preview?: boolean;
}) {
  return (
    <div
      className={cn(
        "text-[calc(1.0625rem*var(--lesson-scale))] leading-[1.7] text-foreground/90 md:text-[calc(1.125rem*var(--lesson-scale))]",
        className,
      )}
    >
      <Markdown remarkPlugins={[remarkGfm, remarkLesson]} components={preview ? previewComponents : components}>
        {markdown}
      </Markdown>
    </div>
  );
}
