import { supabase } from "../../supabaseClient.js";

// Log in user with email and password
export async function loginUser(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;

  // Check if user is active in the public users table
  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("*")
    .eq("id", data.user.id)
    .single();

  if (profileError) throw profileError;

  if (!profile.is_active) {
    await supabase.auth.signOut();
    throw new Error("This account has been deactivated. Contact the owner.");
  }

  return { session: data.session, user: profile };
}

// Log out current user
export async function logoutUser() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

// Get current active session and profile
export async function getCurrentUserSession() {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error || !session) return null;

  const { data: profile } = await supabase
    .from("users")
    .select("*")
    .eq("id", session.user.id)
    .single();

  return profile?.is_active ? { session, user: profile } : null;
}