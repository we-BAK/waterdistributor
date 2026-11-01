import { supabase } from "../../supabaseClient";

/**
 * Fetch all standard product types and their base retail prices.
 */
export const fetchProductTypes = async () => {
  const { data, error } = await supabase
    .from("product_types")
    .select("*")
    .order("id", { ascending: true });

  if (error) {
    console.error("Error fetching product types:", error);
    throw error;
  }
  return data || [];
};

/**
 * Update the base price per packet for a specific bottle size / product type.
 * @param {number} productId - The ID of the product type
 * @param {number} newBasePrice - The updated base price per packet (> 0)
 */
export const updateBasePrice = async (productId, newBasePrice) => {
  const numericPrice = parseFloat(newBasePrice);
  if (isNaN(numericPrice) || numericPrice <= 0) {
    throw new Error("Base price must be a valid number greater than zero.");
  }

  const { data, error } = await supabase
    .from("product_types")
    .update({
      base_price_per_packet: numericPrice,
      updated_at: new Date().toISOString(),
    })
    .eq("id", productId)
    .select()
    .single();

  if (error) {
    console.error("Error updating base price:", error);
    throw error;
  }
  return data;
};

/**
 * Fetch all active Sales Representatives for special rate assignments.
 */
export const fetchActiveSalesReps = async () => {
  const { data, error } = await supabase
    .from("users")
    .select("id, name, phone, role, is_active")
    .eq("role", "Sales")
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (error) {
    console.error("Error fetching sales representatives:", error);
    throw error;
  }
  return data || [];
};

/**
 * Fetch special out-of-town rates, optionally filtered by sales representative.
 * Joins related product_types and users data.
 * @param {string|null} salesPersonId - Optional UUID of a specific sales rep
 */
export const fetchSpecialPrices = async (salesPersonId = null) => {
  let query = supabase
    .from("special_prices")
    .select("*, product_types(*), users(*)")
    .order("id", { ascending: false });

  if (salesPersonId) {
    query = query.eq("sales_person_id", salesPersonId);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Error fetching special prices:", error);
    throw error;
  }
  return data || [];
};

/**
 * Upsert (insert or update) an out-of-town special price rate for a sales rep and bottle size.
 * @param {Object} param0 - { salesPersonId, productId, specialPrice }
 */
export const upsertSpecialPrice = async ({ salesPersonId, productId, specialPrice }) => {
  if (!salesPersonId) {
    throw new Error("Please select a sales representative.");
  }
  if (!productId) {
    throw new Error("Please select a bottle category.");
  }

  const numericPrice = parseFloat(specialPrice);
  if (isNaN(numericPrice) || numericPrice <= 0) {
    throw new Error("Special rate must be a valid number greater than zero.");
  }

  const { data, error } = await supabase
    .from("special_prices")
    .upsert(
      {
        sales_person_id: salesPersonId,
        product_id: parseInt(productId, 10),
        special_price_per_packet: numericPrice,
      },
      { onConflict: "sales_person_id,product_id" }
    )
    .select("*, product_types(*), users(*)")
    .single();

  if (error) {
    console.error("Error upserting special price:", error);
    throw error;
  }
  return data;
};

/**
 * Remove a special price override, reverting back to the standard base price.
 * @param {number} specialPriceId - The ID of the special price record
 */
export const deleteSpecialPrice = async (specialPriceId) => {
  const { error } = await supabase
    .from("special_prices")
    .delete()
    .eq("id", specialPriceId);

  if (error) {
    console.error("Error deleting special price:", error);
    throw error;
  }
  return true;
};
