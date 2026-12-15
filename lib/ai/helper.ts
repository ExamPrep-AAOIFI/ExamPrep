import "server-only";

import { getLesson, getStandard, getTerms } from "@/lib/content/load";

import { HELPER_RULES, helperMessage } from "./prompt";
import {
  AI_CONTEXT_MAX,
  AI_MAX_OUTPUT_TOKENS,
  AI_TIMEOUT_MS,
  GATEWAY_BACKUP_MODELS,
  GATEWAY_MODEL,
  GATEWAY_URL,
  GEMINI_MODEL,
  GEMINI_URL,
} from "./settings";

/*
 * Asks the model about one lesson card. Only the card's own text, its terms
 * and the student's question are sent: never the student's name, email or
 * any other personal detail. Keys stay on the server.
 */

type Provider = { url: string; key: string; model: string };

/**
 * The providers to try, in order; empty when the helper is switched off.
 * `oidc` is the deployment's own token (x-vercel-oidc-token header).
 */
export function helperProviders(oidc?: string | null): Provider[] {
  const out: Provider[] = [];
  const gateway = oidc || process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
  if (gateway) {
    const first = process.env.AI_HELPER_MODEL?.trim() || GATEWAY_MODEL;
    for (const model of [first, ...GATEWAY_BACKUP_MODELS.filter((m) => m !== first)]) {
      out.push({ url: GATEWAY_URL, key: gateway, model });
    }
  }
  const gemini = process.env.GEMINI_API_KEY;
  if (gemini) out.push({ url: GEMINI_URL, key: gemini, model: GEMINI_MODEL });
  return out;
}

/** Whether the helper is switched on. */
export function helperProvider(oidc?: string | null): Provider | null {
  return helperProviders(oidc)[0] ?? null;
}

const CARD_MARKER = /^<!--\s*card:\s*[a-z]+\s*-->[ \t]*$/gm;

/** The Markdown of one card of a lesson, by its index. */
function cardMarkdown(body: string, index: number): string | null {
  const starts = [...body.matchAll(CARD_MARKER)].map((m) => m.index ?? 0);
  if (!starts.length) return index === 0 ? body : null;
  if (index < 0 || index >= starts.length) return null;
  return body.slice(starts[index], starts[index + 1] ?? body.length).replace(CARD_MARKER, "").trim();
}

const fold = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export type CardContext = {
  standardLabel: string;
  lessonTitle: string;
  cardTitle: string;
  cardText: string;
  terms: { term: string; meaning: string }[];
};

/** What the helper may read for a card of a published lesson, or null. */
export function cardContext(slug: string, position: number, cardKey: string): CardContext | null {
  const standard = getStandard(slug);
  const found = standard ? getLesson(slug, position) : undefined;
  if (!standard || !found) return null;
  const index = found.lesson.cards.findIndex((c) => c.key === cardKey);
  const text = index >= 0 ? cardMarkdown(found.lesson.body, index) : null;
  if (!text) return null;
  const folded = fold(text);
  const terms = getTerms(slug)
    .filter((t) => [t.term.replace(/\s*\(.*\)\s*$/, ""), ...t.search].some((w) => w.length >= 4 && folded.includes(fold(w))))
    .slice(0, 12)
    .map((t) => ({ term: t.term, meaning: t.meaning }));
  return {
    standardLabel: standard.label,
    lessonTitle: found.lesson.title,
    cardTitle: found.lesson.cards[index].title,
    cardText: text.slice(0, AI_CONTEXT_MAX),
    terms,
  };
}

export type HelperReply = { ok: true; answer: string } | { ok: false; reason: "off" | "failed" };

/** One model's answer, or null when it failed. */
async function askOne(provider: Provider, context: CardContext, question: string): Promise<string | null> {
  try {
    const res = await fetch(provider.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${provider.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: provider.model,
        messages: [
          { role: "system", content: HELPER_RULES },
          { role: "user", content: helperMessage({ ...context, question }) },
        ],
        max_tokens: AI_MAX_OUTPUT_TOKENS,
        temperature: 0.3,
      }),
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) {
      console.error("[ai-helper] model request failed", provider.model, res.status, (await res.text()).slice(0, 300));
      return null;
    }
    const data = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
    const answer = data.choices?.[0]?.message?.content;
    return typeof answer === "string" && answer.trim() ? answer.trim().slice(0, 2500) : null;
  } catch (error) {
    console.error("[ai-helper] model request failed", provider.model, error instanceof Error ? error.message : error);
    return null;
  }
}

/** Sends the question with the card to the first model that answers. */
export async function askModel(context: CardContext, question: string, oidc?: string | null): Promise<HelperReply> {
  const providers = helperProviders(oidc);
  if (!providers.length) return { ok: false, reason: "off" };
  for (const provider of providers) {
    const answer = await askOne(provider, context, question);
    if (answer) return { ok: true, answer };
  }
  return { ok: false, reason: "failed" };
}
