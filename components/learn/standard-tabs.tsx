"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

export type StandardTab = { id: string; label: string; panel: React.ReactNode };

/**
 * The standard page's tabs (Lessons · Contents · Revise): one panel at a
 * time, so the page stays short. The open tab is kept in the address
 * (#contents), so Back and shared links return to it. Panels are rendered on
 * the server and only hidden here.
 */
export function StandardTabs({ tabs }: { tabs: StandardTab[] }) {
  const [active, setActive] = useState(tabs[0]?.id);

  useEffect(() => {
    const fromHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (tabs.some((t) => t.id === id)) setActive(id);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [tabs]);

  function choose(id: string) {
    setActive(id);
    history.replaceState(null, "", id === tabs[0]?.id ? window.location.pathname : `#${id}`);
  }

  return (
    <div className="mt-6">
      <div role="tablist" aria-label="Standard" className="flex border-b border-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={tab.id === active}
            aria-controls={`panel-${tab.id}`}
            onClick={() => choose(tab.id)}
            className={cn(
              "-mb-px min-h-11 flex-1 border-b-2 px-2 text-[0.9375rem] font-medium whitespace-nowrap transition-colors sm:flex-none sm:px-4",
              tab.id === active
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          id={`panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`tab-${tab.id}`}
          hidden={tab.id !== active}
        >
          {tab.panel}
        </div>
      ))}
    </div>
  );
}
