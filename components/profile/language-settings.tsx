"use client";

import { RadioGroup } from "radix-ui";

import { setLanguage } from "@/app/profile/actions";
import { LOCALE_INFO, LOCALES, t, type Locale } from "@/lib/i18n";

import { SaveStatusText, useSavedValue } from "./use-saved-value";

/** Profile → Settings → Language: one option per interface language. Saves itself. */
export function LanguageSettings({ language }: { language: Locale }) {
  const { value, change, status, error } = useSavedValue<Locale>(language, setLanguage);
  return (
    <div className="grid gap-3">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <p id="language-label" className="text-[0.9375rem] font-semibold text-heading">
          {t("language.label")}
        </p>
        <SaveStatusText status={status} className="text-sm text-muted-foreground" />
      </div>
      <RadioGroup.Root
        aria-labelledby="language-label"
        value={value}
        onValueChange={(v) => change(v as Locale)}
        className="grid gap-3"
      >
        {LOCALES.map((locale) => (
          <RadioGroup.Item
            key={locale}
            value={locale}
            lang={locale}
            className="flex min-h-14 items-center gap-3 rounded-2xl border border-hairline bg-card px-4 py-3 shadow-soft text-left transition-colors hover:border-primary/40 data-[state=checked]:border-primary data-[state=checked]:bg-secondary data-[state=checked]:ring-1 data-[state=checked]:ring-primary"
          >
            <span className="font-semibold text-heading">{LOCALE_INFO[locale].nativeName}</span>
            {LOCALE_INFO[locale].name !== LOCALE_INFO[locale].nativeName ? (
              <span className="text-sm text-muted-foreground">{LOCALE_INFO[locale].name}</span>
            ) : null}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
      <p className="px-1 text-sm text-muted-foreground">
        {t("language.lessonsNote")} {t("language.moreSoon")}
      </p>
      {error ? (
        <p role="alert" className="px-1 text-sm text-invalid-strong">
          {error}
        </p>
      ) : null}
    </div>
  );
}
