import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { useRitmo } from '../data/store';
import { getSupabase, isBackendConfigured } from './supabase';
import { startPolling, syncNow } from './sync';

WebBrowser.maybeCompleteAuthSession();

/**
 * Google sign-in via Supabase OAuth (PKCE).
 * Native: system auth session, redirect ritmo://auth-callback.
 * Web: full-page redirect back to the app origin (add it in Supabase
 * Auth > URL Configuration). In local mode these return a clear error
 * instead of pretending — onboarding then enters in demo mode.
 */
export async function signInWithGoogle(): Promise<{ ok: boolean; message: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: 'Backend não configurado (modo local).' };

  const redirectTo = Platform.OS === 'web'
    ? (typeof window !== 'undefined' ? window.location.origin : undefined)
    : Linking.createURL('auth-callback');

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: Platform.OS !== 'web' },
  });
  if (error) return { ok: false, message: error.message };
  if (Platform.OS === 'web') return { ok: true, message: 'Redirecionando para o Google…' };
  if (!data.url || !redirectTo) return { ok: false, message: 'Não foi possível abrir o login.' };

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return { ok: false, message: 'Login cancelado.' };
  const code = Linking.parse(result.url).queryParams?.code;
  if (typeof code !== 'string') return { ok: false, message: 'Retorno do Google sem código.' };
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) return { ok: false, message: exchangeError.message };
  await afterSignIn();
  return { ok: true, message: 'Login feito. Vocês estão no mesmo ritmo.' };
}

async function ensureProfileAndHousehold(): Promise<string | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return null;
  await supabase.from('profiles').upsert({
    id: user.id,
    email: user.email ?? null,
    display_name: (user.user_metadata?.full_name as string) ?? null,
    avatar_url: (user.user_metadata?.avatar_url as string) ?? null,
  });
  const { data: memberships } = await supabase
    .from('household_members').select('household_id').eq('user_id', user.id).limit(1);
  let householdId = memberships?.[0]?.household_id as string | undefined;
  if (!householdId) {
    const { data, error } = await supabase.rpc('create_household', { household_name: 'Nossa casa' });
    if (error) throw error;
    householdId = data as string;
  }
  useRitmo.getState().setBackend({ id: user.id, email: user.email ?? null }, householdId);
  return householdId;
}

export async function afterSignIn() {
  await ensureProfileAndHousehold();
  startPolling();
  await syncNow();
}

/** Call once on app start. Local mode: no-op beyond marking status. */
export async function initBackend() {
  if (!isBackendConfigured) {
    useRitmo.getState().setSyncState({ syncStatus: 'local' });
    return;
  }
  const supabase = getSupabase()!;
  // Web OAuth return: ?code= in URL
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const code = new URLSearchParams(window.location.search).get('code');
    if (code) {
      await supabase.auth.exchangeCodeForSession(code);
      window.history.replaceState({}, '', window.location.pathname);
      useRitmo.getState().setOnboarded(true);
    }
  }
  const { data } = await supabase.auth.getSession();
  if (data.session) {
    try { await afterSignIn(); } catch { /* sync status shows the error */ }
  }
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_IN') void afterSignIn().catch(() => undefined);
    if (event === 'SIGNED_OUT') useRitmo.getState().setBackend(null, null);
  });
}

export async function createInvite(): Promise<{ ok: boolean; code?: string; message: string }> {
  const supabase = getSupabase();
  const { householdId } = useRitmo.getState();
  if (!supabase || !householdId) return { ok: false, message: 'Entre com Google para gerar convite real.' };
  const { data, error } = await supabase.rpc('create_invite', { h: householdId, valid_hours: 72 });
  if (error) return { ok: false, message: error.message };
  return { ok: true, code: data as string, message: 'Convite válido por 72h, uso único.' };
}

export async function acceptInvite(code: string): Promise<{ ok: boolean; message: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: 'Backend não configurado (modo local).' };
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) return { ok: false, message: 'Entre com Google primeiro, depois aceite o convite.' };
  const { data, error } = await supabase.rpc('accept_invite', { code: code.trim() });
  if (error) return { ok: false, message: error.message };
  const { data: userData } = await supabase.auth.getUser();
  useRitmo.getState().setBackend(
    { id: userData.user!.id, email: userData.user!.email ?? null }, data as string,
  );
  startPolling();
  await syncNow();
  return { ok: true, message: 'Convite aceito. Vocês estão na mesma casa.' };
}

export async function signOutBackend() {
  const supabase = getSupabase();
  if (supabase) await supabase.auth.signOut();
  useRitmo.getState().setBackend(null, null);
}
