import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { finishStep, savedStep, startStep, type AnyDb } from '@crewquest/db';
import { createHash } from 'node:crypto';
import type { z } from 'zod';
import { Budget, costOf, mostItCouldCost } from './cost';

/** Asks Claude for one step of making a game, within the run's money and time. */

const MODEL = 'claude-opus-5-6';
/** An answer that can't be used is asked for once more, then the run stops. */
const TRIES = 2;
/** Not worth starting a call with less time than this. */
const SHORTEST_CALL_MS = 15_000;

/** A reason to stop that's written for the organiser. `rejected` means they must change something. */
export class MakeError extends Error {
  constructor(
    message: string,
    readonly status: 'failed' | 'rejected' = 'failed',
  ) {
    super(message);
  }
}

export type Run = {
  db: AnyDb;
  gameId: string;
  runId: string;
  budget: Budget;
  /** When this run must be finished, as Date.now() would say it. */
  deadline: number;
};

export type Question<T> = {
  step: string;
  system: string;
  content: Anthropic.Beta.BetaContentBlockParam[];
  schema: z.ZodType<T>;
  maxTokens: number;
  effort: 'low' | 'medium' | 'high';
  /** Reuse an earlier answer to exactly this question. The value should change when a fresh answer is wanted. */
  reuse?: string;
  /** Throws if an answer that fits the schema still can't be used. */
  tidy?: (answer: T) => T;
};

const TIME_UP = 'It took too long and stopped. Try again: it carries on from what it had finished.';

export async function ask<T>(run: Run, q: Question<T>): Promise<T> {
  const key = createHash('sha256')
    .update(JSON.stringify([MODEL, q.system, q.content, q.reuse]))
    .digest('hex');
  if (q.reuse !== undefined) {
    const saved = q.schema.safeParse(await savedStep(run.db, run.gameId, q.step, key));
    if (saved.success) return saved.data;
  }
  const most = mostItCouldCost(q.system, q.content, q.maxTokens);
  for (let tries = 1; ; tries++) {
    const timeLeft = run.deadline - Date.now();
    if (timeLeft < SHORTEST_CALL_MS) throw new MakeError(TIME_UP);
    if (!run.budget.hold(most)) {
      throw new MakeError(
        'This was going to cost more than the limit for one game, so it stopped. Try again: it carries on from what it had finished.',
      );
    }
    // Until Claude says what a call used, it counts as the most it could have cost.
    let cost = most;
    let stepId: string | undefined;
    try {
      stepId = await startStep(run.db, {
        gameId: run.gameId,
        runId: run.runId,
        step: q.step,
        model: MODEL,
        mostUsd: most,
      });
      const message = await send(q, timeLeft);
      cost = costOf(message.usage);
      const answer = read(q, message);
      await finishStep(run.db, stepId, {
        status: 'succeeded',
        costUsd: cost,
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
        output: q.reuse === undefined ? undefined : { key, value: answer },
      });
      return answer;
    } catch (error) {
      // Refused before it started, so nothing was used.
      if (error instanceof Anthropic.APIError && error.status !== undefined) cost = 0;
      if (stepId) {
        await finishStep(run.db, stepId, {
          status: 'failed',
          costUsd: cost,
          error: error instanceof Error ? error.message.slice(0, 500) : 'Unknown error',
        });
      }
      if (error instanceof Anthropic.APIError) throw explain(error);
      if (!(error instanceof BadAnswer)) throw error;
      console.error('Unusable answer', run.gameId, q.step, error.message);
      if (tries === TRIES) {
        throw new MakeError('Claude’s answer didn’t work out this time. Please try again.');
      }
    } finally {
      run.budget.settle(most, cost);
    }
  }
}

class BadAnswer extends Error {}

async function send<T>(q: Question<T>, timeLeft: number): Promise<Anthropic.Beta.BetaMessage> {
  const { type, schema } = betaZodOutputFormat(q.schema);
  // Streamed, because a long answer would outlast an ordinary request.
  return new Anthropic().beta.messages
    .stream(
      {
        model: MODEL,
        max_tokens: q.maxTokens,
        // If the model's safety filter declines, another model answers in its place.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: q.system,
        output_config: { effort: q.effort, format: { type, schema } },
        messages: [{ role: 'user', content: q.content }],
      },
      { signal: AbortSignal.timeout(timeLeft) },
    )
    .finalMessage();
}

function read<T>(q: Question<T>, message: Anthropic.Beta.BetaMessage): T {
  if (message.stop_reason === 'refusal') {
    throw new MakeError(
      'Claude wouldn’t write this one. Check what you’ve said about your friends, then try again.',
      'rejected',
    );
  }
  if (message.stop_reason !== 'end_turn') throw new BadAnswer(`stopped: ${message.stop_reason}`);
  const text = message.content.findLast((b) => b.type === 'text')?.text ?? '';
  try {
    const answer = q.schema.parse(JSON.parse(text));
    return q.tidy ? q.tidy(answer) : answer;
  } catch (error) {
    throw new BadAnswer(error instanceof Error ? error.message : 'unreadable');
  }
}

/** The organiser can't fix most of these, but should know whether it's worth trying again. */
function explain(error: InstanceType<typeof Anthropic.APIError>): MakeError {
  console.error('Claude API error', error.status, error.message);
  if (error instanceof Anthropic.APIUserAbortError) return new MakeError(TIME_UP);
  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError
  ) {
    return new MakeError('Claude didn’t accept the site’s key. ANTHROPIC_API_KEY needs checking.');
  }
  if (error.status !== undefined && error.status >= 400 && error.status < 429) {
    return new MakeError(
      'Claude turned the request down. The usual reason is that the Claude account has run out of credit.',
    );
  }
  return new MakeError('Claude is busy or unreachable. Please try again in a few minutes.');
}
