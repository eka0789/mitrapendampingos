import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

// Server Supabase client (for middleware / RSC).
export async function createServerSupabaseClient() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createServerClient(url, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesList: any[]) => {
        try {
          for (const { name, value, options } of cookiesList) cookieStore.set(name, value, options);
        } catch {
          // ignore if cookies cannot be set on RSC
        }
      },
    },
  });
}
