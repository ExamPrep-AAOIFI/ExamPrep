/*
 * The lesson study helper (AI): every number and name in one place.
 * Pure values, safe for server and browser code.
 */

/** Questions per student per day (in the student's time zone). */
export const AI_DAILY_LIMIT = 10;

/** Longest question a student may type. */
export const AI_QUESTION_MAX = 500;

/**
 * Most tokens the model may use for one answer. The free model "thinks"
 * before it answers and that thinking counts here; the answer itself stays
 * short (150 words, HELPER_RULES).
 */
export const AI_MAX_OUTPUT_TOKENS = 4000;

/** How much lesson text is sent with a question (characters). */
export const AI_CONTEXT_MAX = 7000;

/** Give up on one model after this long (then the next one is tried). */
export const AI_TIMEOUT_MS = 45_000;

/**
 * While a quiz, test, mock exam or challenge was started this recently and
 * not submitted, the helper is paused, so it can't be used to answer it.
 */
export const AI_PAUSE_DURING_ATTEMPT_HOURS = 3;

/**
 * Where the answers come from (lib/ai/helper.ts), tried in this order until
 * one answers:
 * 1. Vercel AI Gateway: on Vercel with the deployment's own OIDC token (the
 *    x-vercel-oidc-token header; no key to manage), else AI_GATEWAY_API_KEY or
 *    VERCEL_OIDC_TOKEN. GATEWAY_MODEL first (AI_HELPER_MODEL overrides it),
 *    then GATEWAY_BACKUP_MODELS. Today: the free NVIDIA model. With paid
 *    credit, set AI_HELPER_MODEL=anthropic/claude-haiku-5.5 in Vercel.
 * 2. Google's Gemini API directly, when GEMINI_API_KEY is set.
 */
export const GATEWAY_URL = "https://ai-gateway.vercel.sh/v1/chat/completions";
export const GATEWAY_MODEL = "nvidia/nemotron-3.5-lightning-free";
/** Tried after the first model fails (they need paid credit). */
export const GATEWAY_BACKUP_MODELS = ["anthropic/claude-haiku-5.5", "google/gemini-3.1-flash-lite"];
export const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
export const GEMINI_MODEL = "gemini-flash-lite-latest";
