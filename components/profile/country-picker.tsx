"use client";

import { Check, ChevronRight, Globe2, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { setCountry } from "@/app/profile/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { countryList, countryName, flagEmoji } from "@/lib/profile/country";

import { SaveStatusText, useSavedValue } from "./use-saved-value";

/** Folds accents and case, so "cote" finds "Côte d’Ivoire". */
const fold = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/**
 * Edit profile → Country: optional. A row that opens a searchable list
 * (a bottom sheet on phones); choosing saves at once.
 */
export function CountryPicker({ country }: { country: string | null }) {
  const { value, change, status, error } = useSavedValue<string | null>(country, setCountry);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const all = useMemo(() => countryList(), []);
  const shown = useMemo(() => {
    const q = fold(query.trim());
    return q ? all.filter((c) => fold(c.name).includes(q) || c.code.toLowerCase() === q) : all;
  }, [all, query]);

  function choose(code: string | null) {
    change(code);
    setOpen(false);
    setQuery("");
  }

  return (
    <div className="grid gap-2">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <button
            type="button"
            className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-hairline bg-card px-4 py-3 shadow-soft text-left transition-colors hover:border-primary/40"
          >
            <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-xl">
              {value ? flagEmoji(value) : <Globe2 className="size-5 text-secondary-foreground" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm text-muted-foreground">{t("country.label")}</span>
              <span className="block truncate font-medium text-heading">{value ? countryName(value) : t("country.none")}</span>
            </span>
            <span className="text-sm font-medium text-primary">{value ? t("country.change") : t("country.choose")}</span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </DialogTrigger>
        <DialogContent className="flex flex-col md:max-h-[80dvh]">
          <DialogTitle className="pr-10 text-xl font-semibold">{t("country.choose")}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-muted-foreground">{t("country.hint")}</DialogDescription>
          <div className="relative mt-4">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("country.search")}
              aria-label={t("country.search")}
              className="h-11 pl-9"
              autoComplete="off"
            />
          </div>
          <ul className="mt-3 max-h-[50dvh] min-h-0 overflow-y-auto rounded-xl border border-border" aria-label={t("country.label")}>
            {shown.length === 0 ? (
              <li className="px-4 py-3 text-sm text-muted-foreground">{t("country.noMatch", { query })}</li>
            ) : (
              shown.map((c) => (
                <li key={c.code} className="border-b border-border last:border-b-0">
                  <button
                    type="button"
                    onClick={() => choose(c.code)}
                    aria-pressed={value === c.code}
                    className="flex min-h-11 w-full items-center gap-3 px-4 py-2 text-left hover:bg-secondary/60"
                  >
                    <span aria-hidden className="text-xl">{flagEmoji(c.code)}</span>
                    <span className="min-w-0 flex-1 truncate">{c.name}</span>
                    {value === c.code ? <Check aria-hidden className="size-4 text-primary" /> : null}
                  </button>
                </li>
              ))
            )}
          </ul>
          {value ? (
            <Button type="button" variant="ghost" className="mt-3 self-start" onClick={() => choose(null)}>
              {t("country.clear")}
            </Button>
          ) : null}
        </DialogContent>
      </Dialog>
      <p className="px-1 text-sm text-muted-foreground">
        {t("country.hint")} <SaveStatusText status={status} />
      </p>
      {error ? (
        <p role="alert" className="px-1 text-sm text-invalid-strong">
          {error}
        </p>
      ) : null}
    </div>
  );
}
