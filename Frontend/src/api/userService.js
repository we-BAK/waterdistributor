import { supabase } from "../../supabaseClient";

/**
 * Fetch all registered system users from Supabase.
 * Ordered by creation date descending.
 */
export const fetchUsers = async () => {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching users from Supabase:", error);
    throw error;
  }
  return data || [];
};

/**
 * Create a new system user.
 * @param {Object} userData - { name, phone, role }
 */
export const createUser = async ({ name, phone, role }) => {
  const { data, error } = await supabase
    .from("users")
    .insert([
      {
        name: name.trim(),
        phone: phone ? phone.trim() : null,
        role: role,
        is_active: true,
      },
    ])
    .select()
    .single();

  if (error) {
    console.error("Error creating user:", error);
    throw error;
  }
  return data;
};

/**
 * Toggle active/inactive account status.
 * @param {string} userId - UUID of the user
 * @param {boolean} currentStatus - Current is_active boolean value
 */
export const toggleUserStatus = async (userId, currentStatus) => {
  const { data, error } = await supabase
    .from("users")
    .update({ is_active: !currentStatus })
    .eq("id", userId)
    .select()
    .single();

  if (error) {
    console.error("Error updating user status:", error);
    throw error;
  }
  return data;
};

