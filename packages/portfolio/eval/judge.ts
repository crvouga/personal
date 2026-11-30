/**
 * One call to one judge through an OpenAI-compatible chat endpoint (the
 * fleet's CLI proxy by default, which serves every vendor's models).
 */
import type { z } from 'zod';

export type Endpoint = { readonly baseUrl: string; readonly apiKey: string };

export const DEFAULT_BASE_URL = 'https://cli-proxy.chrisvouga.dev';

export const endpointFromEnv = (
  env: Record<string, string | undefined> = process.env
): Endpoint => {
  const apiKey = env['EVAL_API_KEY'] ?? env['CLIPROXY_FLEET_CLIENT_API_KEY'];
  if (apiKey === undefined || apiKey === '') {
    throw new Error(
      'No judge API key: set EVAL_API_KEY, or run through `bun run eval`, which reads CLIPROXY_FLEET_CLIENT_API_KEY from Vault.'
    );
  }
  return { baseUrl: env['EVAL_BASE_URL'] ?? DEFAULT_BASE_URL, apiKey };
};

/** The first top-level JSON object in a reply, ignoring prose or a code fence. */
export const extractJson = (reply: string): unknown => {
  const start = reply.indexOf('{');
  const end = reply.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('reply has no JSON object');
  return JSON.parse(reply.slice(start, end + 1));
};

const TIMEOUT_MS = 180_000;
const ATTEMPTS = 2;

type ChatReply = {
  choices?: { message?: { content?: string } }[];
  error?: { message?: string };
};

/** A user message: text alone, or text followed by images (data URLs). */
export type Prompt =
  string | { readonly text: string; readonly images: readonly string[] };

const messageContent = (prompt: Prompt): unknown =>
  typeof prompt === 'string'
    ? prompt
    : [
        { type: 'text', text: prompt.text },
        ...prompt.images.map((url) => ({
          type: 'image_url',
          image_url: { url },
        })),
      ];

/** One chat completion; returns the reply text or throws with the reason. */
const complete = async (
  endpoint: Endpoint,
  model: string,
  prompt: Prompt
): Promise<string> => {
  const response = await fetch(
    `${endpoint.baseUrl.replace(/\/$/, '')}/v1/chat/completions`,
    {
      method: 'POST',
      headers: {
        authorization: `Bearer ${endpoint.apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: messageContent(prompt) }],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }
  );
  const body = (await response.json()) as ChatReply;
  const content = body.choices?.[0]?.message?.content;
  if (!response.ok || content === undefined) {
    throw new Error(
      `HTTP ${String(response.status)}: ${body.error?.message ?? 'no content'}`
    );
  }
  return content;
};

/** Ask `model`, parse its reply with `schema`, retrying once on any failure. */
export const ask = async <T>(
  endpoint: Endpoint,
  model: string,
  prompt: Prompt,
  schema: z.ZodType<T>
): Promise<T> => {
  let last: unknown;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      return schema.parse(extractJson(await complete(endpoint, model, prompt)));
    } catch (error) {
      last = error;
    }
  }
  throw new Error(
    `${model}: ${last instanceof Error ? last.message : String(last)}`
  );
};
