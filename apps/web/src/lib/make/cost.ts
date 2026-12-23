import type Anthropic from '@anthropic-ai/sdk';

/**
 * What making games may cost, and the sums that keep it there. Prices are Anthropic's, in US dollars
 * a million tokens (https://platform.claude.com/docs/en/about-claude/pricing). Check them whenever
 * the model changes.
 */

/** The most one go at making a game can spend. It's stopped before a call that could pass this. */
export const RUN_LIMIT_USD = 3;

/** The same for writing a game's story, which is a go of its own. */
export const STORY_LIMIT_USD = 3;

/** The same for reading a file about the group. */
export const READ_LIMIT_USD = 2;

const DEFAULT_MONTH_LIMIT_USD = 20;

/** The most all games together can spend in a calendar month. GENERATION_MONTHLY_LIMIT_USD changes it. */
export function monthLimitUsd(): number {
  const set = process.env.GENERATION_MONTHLY_LIMIT_USD?.trim();
  if (!set) return DEFAULT_MONTH_LIMIT_USD;
  const limit = Number(set);
  // A typo mustn't remove the limit.
  return Number.isFinite(limit) && limit >= 0 ? limit : DEFAULT_MONTH_LIMIT_USD;
}

const PRICE = { input: 4, output: 20 };
/** The dearest model that can step in if the first one declines. */
const FALLBACK_PRICE = { input: 5, output: 25 };

/** Pictures are sent at most this many pixels a side, which Claude counts as under 800 tokens. */
export const PICTURE_EDGE = 768;
const PICTURE_TOKENS = 800;

type Tokens = Pick<
  Anthropic.Beta.BetaUsage,
  'input_tokens' | 'output_tokens' | 'cache_creation_input_tokens' | 'cache_read_input_tokens'
>;

function price(tokens: Tokens, rate: typeof PRICE): number {
  const input =
    tokens.input_tokens +
    (tokens.cache_creation_input_tokens ?? 0) * 1.25 +
    (tokens.cache_read_input_tokens ?? 0);
  return (input * rate.input + tokens.output_tokens * rate.output) / 1_000_000;
}

/** What a call did cost, including any attempt another model took over from. */
export function costOf(usage: Anthropic.Beta.BetaUsage): number {
  const attempts = usage.iterations?.filter(
    (i) => i.type === 'message' || i.type === 'fallback_message',
  );
  if (!attempts?.length) return price(usage, PRICE);
  return attempts.reduce(
    (sum, i) => sum + price(i, i.type === 'fallback_message' ? FALLBACK_PRICE : PRICE),
    0,
  );
}

/** The most a call could cost: a full-length answer, declined at the end and written again. */
export function mostItCouldCost(
  system: string,
  content: Anthropic.Beta.BetaContentBlockParam[],
  maxTokens: number,
): number {
  let input = system.length;
  for (const block of content) {
    // A token is usually 3 or 4 characters. Counting 1 each is a safe over-estimate, and leaves
    // room for the answer's schema, which is sent too.
    input += block.type === 'text' ? block.text.length : PICTURE_TOKENS;
  }
  const tokens = {
    input_tokens: input,
    output_tokens: maxTokens,
    cache_creation_input_tokens: 0,
    cache_read_input_tokens: 0,
  };
  return price(tokens, PRICE) + price(tokens, FALLBACK_PRICE);
}

/** One run's money. Every call holds the most it could cost, then hands back what it didn't use. */
export class Budget {
  private used = 0;

  constructor(private readonly limitUsd: number) {}

  hold(usd: number): boolean {
    if (this.used + usd > this.limitUsd) return false;
    this.used += usd;
    return true;
  }

  settle(heldUsd: number, spentUsd: number): void {
    this.used += spentUsd - heldUsd;
  }
}
