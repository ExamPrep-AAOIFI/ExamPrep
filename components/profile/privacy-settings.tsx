"use client";

import { Eye, Lock, Users } from "lucide-react";
import { RadioGroup } from "radix-ui";

import { setProfileVisibility, setShowCertificate } from "@/app/profile/actions";
import { Switch } from "@/components/ui/switch";
import {
  PROFILE_VISIBILITIES,
  PROFILE_VISIBILITY_LABELS,
  type ProfileVisibility,
} from "@/lib/auth/profile-types";

import { SaveStatusText, useSavedValue } from "./use-saved-value";

const ICONS: Record<ProfileVisibility, typeof Eye> = { everyone: Eye, friends: Users, private: Lock };

/** Profile → Privacy: who can see my profile, and whether it shows my certificate. Saves itself. */
export function PrivacySettings({
  visibility,
  showCertificate,
  hasCertificate,
}: {
  visibility: ProfileVisibility;
  showCertificate: boolean;
  hasCertificate: boolean;
}) {
  const who = useSavedValue<ProfileVisibility>(visibility, setProfileVisibility);
  const cert = useSavedValue<boolean>(showCertificate, setShowCertificate);
  const error = who.error ?? cert.error;

  return (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <div className="flex items-baseline justify-between gap-3 px-1">
          <p id="visibility-label" className="text-[0.9375rem] font-semibold text-heading">
            Who can see my profile
          </p>
          <SaveStatusText status={who.status} className="text-sm text-muted-foreground" />
        </div>
        <RadioGroup.Root
          aria-labelledby="visibility-label"
          value={who.value}
          onValueChange={(v) => who.change(v as ProfileVisibility)}
          className="grid gap-3"
        >
          {PROFILE_VISIBILITIES.map((value) => {
            const Icon = ICONS[value];
            return (
              <RadioGroup.Item
                key={value}
                value={value}
                className="flex min-h-16 items-center gap-3 rounded-2xl border border-hairline bg-card px-4 py-3 shadow-soft text-left transition-colors hover:border-primary/40 data-[state=checked]:border-primary data-[state=checked]:bg-secondary data-[state=checked]:ring-1 data-[state=checked]:ring-primary"
              >
                <Icon aria-hidden className="size-5 shrink-0 text-primary" />
                <span>
                  <span className="block font-semibold text-heading">{PROFILE_VISIBILITY_LABELS[value].label}</span>
                  <span className="block text-sm text-muted-foreground">{PROFILE_VISIBILITY_LABELS[value].description}</span>
                </span>
              </RadioGroup.Item>
            );
          })}
        </RadioGroup.Root>
        <p className="px-1 text-sm text-muted-foreground">
          People you block always see your profile as private.
        </p>
      </div>

      <div className="surface px-4 py-2 md:px-5">
        <div className="flex min-h-16 items-center gap-4">
          <label htmlFor="show-certificate" className="min-w-0 flex-1 cursor-pointer">
            <span className="block font-medium">Show my certificate on my profile</span>
            <span className="block text-sm text-muted-foreground">
              {hasCertificate
                ? "People who can see your profile also see your certificate and its date."
                : "Once you earn your certificate, people who can see your profile will see it too."}
              <SaveStatusText status={cert.status} className="ml-2" />
            </span>
          </label>
          <Switch id="show-certificate" checked={cert.value} onCheckedChange={cert.change} />
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-invalid-strong">
          {error}
        </p>
      ) : null}
    </div>
  );
}
