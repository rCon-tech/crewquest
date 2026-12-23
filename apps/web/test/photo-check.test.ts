import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkPhoto, decide, type PhotoReport } from '@/lib/photo-check';

const good: PhotoReport = {
  clear_faces: 1,
  bystanders: 'none',
  youngest: 'clearly_adult',
  problems: [],
};
const problem = (
  kind: PhotoReport['problems'][number]['kind'],
  certainty: 'clear' | 'borderline' = 'clear',
) => ({ problems: [{ kind, certainty }] });

describe('a verdict on a photo', () => {
  it('is a pass for one clearly adult face and nothing else', () => {
    expect(decide(good).check).toBe('passed');
  });

  it.each<[string, Partial<PhotoReport>]>([
    ['nobody’s face', { clear_faces: 0 }],
    ['two faces', { clear_faces: 2 }],
    ['a stranger', { bystanders: 'yes' }],
    ['someone under 18', { youngest: 'under_18' }],
    ['nudity', problem('sexual_or_nude')],
    ['gore', problem('graphic_violence')],
    ['hate symbols', problem('hate')],
    ['a publicity shot', problem('public_figure_or_brand')],
    ['a weapon', problem('weapon')],
    ['drugs', problem('drugs')],
    ['self-harm', problem('self_harm')],
  ])('is a no, with a reason, for %s', (_name, change) => {
    const verdict = decide({ ...good, ...change });
    expect(verdict.check).toBe('rejected');
    expect(verdict.reason).toBeTruthy();
    expect(verdict.quarantine).toBeFalsy();
  });

  it.each<[string, Partial<PhotoReport>]>([
    ['someone who might be under 18', { youngest: 'could_be_under_18' }],
    ['a possible bystander', { bystanders: 'maybe' }],
    ['a borderline problem', problem('weapon', 'borderline')],
    ['a face but nobody pictured', { youngest: 'nobody_pictured' }],
  ])('goes to a person for %s', (_name, change) => {
    expect(decide({ ...good, ...change }).check).toBe('flagged');
  });

  it('locks away anything sexual that may show a child, however unsure', () => {
    for (const youngest of ['under_18', 'could_be_under_18'] as const) {
      for (const certainty of ['clear', 'borderline'] as const) {
        expect(
          decide({ ...good, clear_faces: 0, youngest, ...problem('sexual_or_nude', certainty) }),
        ).toMatchObject({ check: 'rejected', quarantine: true });
      }
    }
  });
});

describe('asking Claude', () => {
  let server: Server;
  let sent: Record<string, unknown> = {};

  /** Stands in for the Claude API, so the real SDK call is what's tested. */
  async function claudeSays(body: object, status = 200) {
    server = createServer(async (req, res) => {
      let text = '';
      for await (const chunk of req) text += chunk;
      sent = JSON.parse(text);
      res.writeHead(status, { 'content-type': 'application/json', 'x-should-retry': 'false' });
      res.end(JSON.stringify(body));
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    vi.stubEnv('ANTHROPIC_API_KEY', 'test');
    vi.stubEnv('ANTHROPIC_BASE_URL', `http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  }
  const message = (stop_reason: string, text?: string) => ({
    id: 'msg_1',
    type: 'message',
    role: 'assistant',
    model: 'claude-opus-5-6',
    content: text === undefined ? [] : [{ type: 'text', text }],
    stop_reason,
    usage: { input_tokens: 1, output_tokens: 1 },
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    server.close();
  });

  it('sends the picture and nothing about who it is', async () => {
    await claudeSays(message('end_turn', JSON.stringify(good)));
    expect((await checkPhoto(Buffer.from('jpeg'))).check).toBe('passed');
    expect(sent.messages).toEqual([
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: { type: 'base64', media_type: 'image/jpeg', data: 'anBlZw==' },
          },
          { type: 'text', text: 'Report on this photo.' },
        ],
      },
    ]);
  });

  it('refuses a photo Claude won’t look at', async () => {
    await claudeSays(message('refusal'));
    expect((await checkPhoto(Buffer.from('jpeg'))).check).toBe('rejected');
  });

  it.each([
    ['cut-off answer', message('max_tokens', '{"clear_faces":'), 200],
    ['answer that isn’t a report', message('end_turn', '{"clear_faces":1}'), 200],
    ['answer off the schema', message('schema_enforcement_failed', '{}'), 200],
    ['error', { type: 'error', error: { type: 'api_error', message: 'x' } }, 500],
  ])('never passes a photo on an %s', async (_name, body, status) => {
    await claudeSays(body, status);
    await expect(checkPhoto(Buffer.from('jpeg'))).rejects.toThrow();
  });
});
