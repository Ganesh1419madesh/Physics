export interface SupabaseAdminAuthResult {
  mode: 'supabase' | 'local_fallback';
  authenticated: boolean;
  error?: string;
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Authenticates an Administrator using Supabase Auth through a secure
 * server-side User ID -> email mapping. Private emails, service-role keys,
 * and Supabase credentials never leave the server.
 */
export async function authenticateAdminWithSupabase(params: {
  userCode: string;
  fallbackEmail: string;
  password: string;
}): Promise<SupabaseAdminAuthResult> {
  const supabaseUrl = (process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const apiKey = (
    process.env.SUPABASE_ANON_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    ''
  ).trim();

  if (!supabaseUrl || !apiKey || !isValidHttpUrl(supabaseUrl)) {
    return { mode: 'local_fallback', authenticated: false };
  }

  // Map User ID (e.g. ADMIN001) -> server-side private email without trusting client email
  const envMappedEmail =
    params.userCode.toUpperCase() === 'ADMIN001'
      ? (process.env.ADMIN_SUPABASE_EMAIL ?? '').trim()
      : '';
  const targetEmail = envMappedEmail || params.fallbackEmail;

  if (!targetEmail) {
    return {
      mode: 'supabase',
      authenticated: false,
      error: 'Administrator account mapping is not configured on the server.',
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: apiKey,
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        email: targetEmail,
        password: params.password,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!response.ok) {
      return {
        mode: 'supabase',
        authenticated: false,
        error: 'Invalid User ID or password.',
      };
    }

    const payload = (await response.json()) as {
      access_token?: string;
      user?: { email?: string };
    };
    const verified =
      Boolean(payload.access_token) &&
      (payload.user?.email ?? '').toLowerCase() === targetEmail.toLowerCase();

    return {
      mode: 'supabase',
      authenticated: verified,
      error: verified ? undefined : 'Administrator verification failed.',
    };
  } catch {
    return {
      mode: 'supabase',
      authenticated: false,
      error: 'Unable to reach Supabase authentication service.',
    };
  }
}
