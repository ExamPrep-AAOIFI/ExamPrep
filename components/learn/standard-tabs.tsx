"use client";

import { useEffect, useState } from "react";

import { SegmentedControl } from "@/components/ui/segmented-control";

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
      <SegmentedControl
        label="Standard"
        options={tabs.map((t) => ({ value: t.id, label: t.label, id: `tab-${t.id}` }))}
        value={active ?? ""}
        onChange={choose}
        panelId={(id) => `panel-${id}`}
      />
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
