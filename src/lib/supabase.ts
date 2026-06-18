import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be set')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // Disabled: invite/recovery links are handled explicitly by SetPasswordPage
    // with an isolated client. Auto-detecting here would overwrite an existing
    // session in shared storage (e.g. an HR admin's) and target the wrong user.
    detectSessionInUrl: false,
    storageKey: 'myhr-auth',
  },
})

// Public env, re-exported so SetPasswordPage can spin up an isolated client.
export const SUPABASE_URL = supabaseUrl
export const SUPABASE_ANON_KEY = supabaseAnonKey
