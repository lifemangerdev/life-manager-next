import { createClient } from '@supabase/supabase-js';

/*
 * The Supabase connection. The URL and anon (publishable) key are public by design: what keeps data private is the
 * row-level security in supabase/migrations, which only lets a signed-in user reach their own rows.
 */
export const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
export const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
export const supabaseConfigured = !!(url && key);
export const supabase = createClient(url || 'http://localhost', key || 'missing');

/*
 * Supabase logs in with an email, so the phone number becomes an address that is never mailed:
 * 9876543210 → 919876543210@<domain>. Turn off "Confirm email" in Supabase › Authentication › Providers › Email.
 */
const DOMAIN = process.env.NEXT_PUBLIC_LOGIN_EMAIL_DOMAIN || 'phone.lifemanager.app';
export const phoneEmail = (phone: string) => `91${phone.replace(/\D/g, '').slice(-10)}@${DOMAIN}`;
/** The 10-digit phone number a login email was made from ('' for any other email). */
export const emailPhone = (email?: string) => (email && email.endsWith(`@${DOMAIN}`) ? email.split('@')[0].slice(-10) : '');

/** 🔑 What a sign-in name logs in as: an email as it is (lower case), else a phone number's made-up address. */
export const loginEmail = (id: string) => (id.includes('@') ? id.trim().toLowerCase() : phoneEmail(id));
/** A real email (not one made from a phone number): it can get a password-reset link. */
export const isRealEmail = (id: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(id.trim()) && !id.trim().toLowerCase().endsWith(`@${DOMAIN}`);
