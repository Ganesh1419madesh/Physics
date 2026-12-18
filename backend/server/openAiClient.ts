export class OpenAiError extends Error {
  constructor(
    message: string,
    readonly code: 'configuration_required' | 'invalid_api_key' | 'rate_limited' | 'timeout' | 'cancelled' | 'provider_error' | 'invalid_response'
  ) {
    super(message);
    this.name = 'OpenAiError';
  }
}

export interface OpenAiResponseResult {
  text: string;
  inputTokens: number;
  outputTokens: number;
  model: string;
}

interface OpenAiRequestOptions {
  model: string;
  input: Array<{
    role: 'system' | 'user' | 'assistant';
    content:
      | string
      | Array<
          | { type: 'input_text'; text: string }
          | { type: 'input_file'; filename: string; file_data: string }
        >;
  }>;
  jsonSchema?: { name: string; schema: Record<string, unknown> };
  maxOutputTokens?: number;
  signal?: AbortSignal;
}

interface OpenAiResponsePayload {
  status?: string;
  model?: string;
  output?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string; refusal?: string }>;
  }>;
  usage?: { input_tokens?: number; output_tokens?: number };
  error?: { code?: string };
}

export async function createOpenAiResponse(
  options: OpenAiRequestOptions
): Promise<OpenAiResponseResult> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new OpenAiError(
      'OpenAI is not configured. Set OPENAI_API_KEY in backend/.env and restart the server.',
      'configuration_required'
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90_000);
  const abortFromCaller = () => controller.abort();
  options.signal?.addEventListener('abort', abortFromCaller, { once: true });

  const body: Record<string, unknown> = {
    model: options.model,
    input: options.input,
    max_output_tokens: options.maxOutputTokens ?? 2000,
    store: false,
  };
  if (options.jsonSchema) {
    body.text = {
      format: {
        type: 'json_schema',
        name: options.jsonSchema.name,
        strict: true,
        schema: options.jsonSchema.schema,
      },
    };
  }

  try {
    let response: Response | undefined;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        response = await fetch('https://api.openai.com/v1/responses', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
      } catch (error) {
        if (controller.signal.aborted) {
          throw new OpenAiError(
            options.signal?.aborted ? 'AI request was cancelled.' : 'OpenAI request timed out.',
            options.signal?.aborted ? 'cancelled' : 'timeout'
          );
        }
        if (attempt === 2) {
          console.error('OpenAI network request failed.');
          throw new OpenAiError('Unable to reach OpenAI. Please try again.', 'provider_error');
        }
        await new Promise((resolve) => setTimeout(resolve, 300 * 2 ** attempt));
      }

      if (response && (response.status < 500 && response.status !== 429)) break;
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 300 * 2 ** attempt));
      }
    }

    if (!response) {
      throw new OpenAiError('OpenAI did not return a response.', 'provider_error');
    }
    if (!response.ok) {
      if (response.status === 401) {
        throw new OpenAiError('OpenAI rejected the configured API key. Check backend/.env.', 'invalid_api_key');
      }
      if (response.status === 429) {
        throw new OpenAiError('OpenAI rate limit or usage quota reached. Check the OpenAI project limits.', 'rate_limited');
      }
      console.error(`OpenAI request failed with HTTP ${response.status}.`);
      throw new OpenAiError('OpenAI request failed. Check server logs and try again.', 'provider_error');
    }

    const payload = (await response.json()) as OpenAiResponsePayload;
    if (payload.status && payload.status !== 'completed') {
      throw new OpenAiError('OpenAI did not complete the request.', 'invalid_response');
    }
    const outputText = (payload.output ?? [])
      .filter((item) => item.type === 'message')
      .flatMap((item) => item.content ?? [])
      .filter((item) => item.type === 'output_text')
      .map((item) => item.text ?? '')
      .join('\n')
      .trim();

    if (!outputText) {
      const refusal = (payload.output ?? [])
        .flatMap((item) => item.content ?? [])
        .find((item) => item.type === 'refusal')?.refusal;
      throw new OpenAiError(refusal || 'OpenAI returned no usable text.', 'invalid_response');
    }

    return {
      text: outputText,
      inputTokens: Number(payload.usage?.input_tokens ?? 0),
      outputTokens: Number(payload.usage?.output_tokens ?? 0),
      model: String(payload.model || options.model),
    };
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', abortFromCaller);
  }
}
