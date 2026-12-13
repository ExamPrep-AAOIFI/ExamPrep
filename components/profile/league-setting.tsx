"use client";

import { setLeagueHidden } from "@/app/profile/actions";
import { SaveStatusText, useSavedValue } from "@/components/profile/use-saved-value";
import { Switch } from "@/components/ui/switch";

/** "Hide me from the league": you still earn points and see your own rank. */
export function LeagueSetting({ hidden }: { hidden: boolean }) {
  const { value, change, status, error } = useSavedValue<boolean>(hidden, setLeagueHidden);
  return (
    <div className="flex min-h-16 items-center gap-4">
      <label htmlFor="league-hidden" className="min-w-0 flex-1 cursor-pointer">
        <span className="block font-medium">Hide me from the league</span>
        <span className="block text-sm text-muted-foreground">
          Others won&apos;t see you on the leaderboard. You still earn points and see your own rank.
          <SaveStatusText status={status} className="ml-2" />
        </span>
        {error ? (
          <span role="alert" className="block text-sm text-invalid-strong">
            {error}
          </span>
        ) : null}
      </label>
      <Switch id="league-hidden" checked={value} onCheckedChange={change} />
    </div>
  );
}
