"use client";

import Form from "next/form";

/**
 * A GET form for list filters: changing a select or checkbox applies it at
 * once (the URL holds the filters, so they can be shared and bookmarked).
 * The Apply button is there for keyboard users and when scripts fail.
 */
export function FilterForm({
  action,
  children,
  label,
}: {
  action: string;
  children: React.ReactNode;
  label: string;
}) {
  return (
    <Form
      action={action}
      aria-label={label}
      className="surface grid gap-3 p-4 sm:grid-cols-2 md:p-5 lg:grid-cols-4 lg:items-end"
      onChange={(e) => {
        const target = e.target as HTMLElement;
        if (target instanceof HTMLSelectElement || (target instanceof HTMLInputElement && target.type === "checkbox")) {
          e.currentTarget.requestSubmit();
        }
      }}
    >
      {children}
    </Form>
  );
}
