import { supabase } from "../../supabaseClient";
import { parseLitersPerBottle } from "./inventoryService";

/**
 * Fetch active Sales Representatives.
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
 * Fetch all stock distributions and calculate live on-hand balance for a sales representative.
 * Computes:
 * - Distributed cases per category
 * - Sold cases per category
 * - Remaining cases on hand
 * - Total bottles & volume in Liters
 * - Inventory value (using special rep pricing if set, or base pricing)
 * - Chronological dispatch batch history
 *
 * @param {string} salesPersonId - UUID of the sales representative
 */
export const fetchAssignedStock = async (salesPersonId) => {
  if (!salesPersonId) {
    return {
      rep: null,
      summary: { totalCases: 0, totalBottles: 0, totalLiters: 0, totalValueETB: 0 },
      categories: [],
      batches: [],
    };
  }

  // 1. Fetch sales representative profile
  const { data: rep, error: repErr } = await supabase
    .from("users")
    .select("id, name, phone, role, is_active")
    .eq("id", salesPersonId)
    .select().single();

  if (repErr) {
    console.error("Error fetching rep profile:", repErr);
    throw repErr;
  }

  // 2. Fetch product types catalog
  const { data: productTypes, error: prodErr } = await supabase
    .from("product_types")
    .select("*")
    .order("id", { ascending: true });

  if (prodErr) {
    console.error("Error fetching product types:", prodErr);
    throw prodErr;
  }

  // 3. Fetch special price overrides for this representative
  const { data: specialPrices, error: specErr } = await supabase
    .from("special_prices")
    .select("*")
    .eq("sales_person_id", salesPersonId);

  const specialPriceMap = {};
  if (!specErr && specialPrices) {
    specialPrices.forEach((sp) => {
      specialPriceMap[sp.product_id] = sp.special_price_per_packet;
    });
  }

  // 4. Fetch all distributions dispatched to this sales rep
  const { data: distributions, error: distErr } = await supabase
    .from("distributions")
    .select(
      "*, keeper:stockkeeper_id(id, name, phone, role), distribution_items(*, product_types(*))"
    )
    .eq("sales_person_id", salesPersonId)
    .order("distribution_date", { ascending: false });

  if (distErr) {
    console.error("Error fetching distributions for rep:", distErr);
    throw distErr;
  }

  // 5. Fetch sales made by this rep to compute net on-hand balances
  let soldMap = {};
  try {
    const { data: salesRecords, error: salesErr } = await supabase
      .from("sales_records")
      .select("id, sales_record_items(product_id, packet_count)")
      .eq("sales_person_id", salesPersonId);

    if (!salesErr && salesRecords) {
      salesRecords.forEach((sr) => {
        (sr.sales_record_items || []).forEach((item) => {
          soldMap[item.product_id] = (soldMap[item.product_id] || 0) + (item.packet_count || 0);
        });
      });
    }
  } catch (e) {
    console.warn("Could not fetch sales records:", e);
  }

  // 6. Aggregate distributed cases per product category
  const distributedMap = {};
  (distributions || []).forEach((dist) => {
    (dist.distribution_items || []).forEach((item) => {
      distributedMap[item.product_id] =
        (distributedMap[item.product_id] || 0) + (item.packet_count || 0);
    });
  });

  // 7. Calculate category-level and total metrics
  let totalCases = 0;
  let totalBottles = 0;
  let totalLiters = 0;
  let totalValueETB = 0;

  const categories = productTypes.map((prod) => {
    const distributedCases = distributedMap[prod.id] || 0;
    const soldCases = soldMap[prod.id] || 0;
    const onHandCases = Math.max(0, distributedCases - soldCases);

    const bottlesPerPack = prod.bottles_per_packet || 1;
    const onHandBottles = onHandCases * bottlesPerPack;
    const litersPerBottle = parseLitersPerBottle(prod.size_name);
    const volumeLiters = onHandBottles * litersPerBottle;

    // Use special rate if owner set one, otherwise standard base price
    const hasSpecialPrice = specialPriceMap[prod.id] !== undefined;
    const ratePerPacket = hasSpecialPrice
      ? specialPriceMap[prod.id]
      : prod.base_price_per_packet || 0;
    const categoryValue = onHandCases * ratePerPacket;

    totalCases += onHandCases;
    totalBottles += onHandBottles;
    totalLiters += volumeLiters;
    totalValueETB += categoryValue;

    return {
      productId: prod.id,
      sizeName: prod.size_name,
      bottlesPerPacket: bottlesPerPack,
      litersPerBottle,
      distributedCases,
      soldCases,
      onHandCases,
      onHandBottles,
      volumeLiters,
      ratePerPacket,
      isSpecialRate: hasSpecialPrice,
      basePrice: prod.base_price_per_packet,
      categoryValue,
    };
  });

  return {
    rep,
    summary: {
      totalCases,
      totalBottles,
      totalLiters,
      totalValueETB,
      totalBatches: (distributions || []).length,
    },
    categories,
    batches: distributions || [],
  };
};


/**
 * Record a sales transaction for a sales rep.
 * @param {{ salesPersonId: string, items: Array<{ productId: string, packetCount: number, unitPrice: number }>, notes?: string }} payload
 * @returns {Promise<Object>} inserted sales record with line items
 */
export const recordSale = async ({ salesPersonId, items, notes = null }) => {
  if (!salesPersonId) throw new Error("salesPersonId is required");
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("At least one sale item is required");
  }

  // Validate quantities client‑side (server will re‑check)
  items.forEach(({ packetCount }) => {
    if (!Number.isInteger(packetCount) || packetCount <= 0) {
      throw new Error("Each packetCount must be a positive integer");
    }
  });

  // 1️⃣ Insert header row into sales_records
  const { data: header, error: hdrErr } = await supabase
    .from("sales_records")
    .insert([
      {
        sales_person_id: salesPersonId,
        sale_date: new Date().toISOString(),
        total_amount: items.reduce((sum, i) => sum + i.packetCount * i.unitPrice, 0),
        notes,
      },
    ])
    .select().single();

  if (hdrErr) {
    console.error("Error inserting sales record:", hdrErr);
    throw hdrErr;
  }

  // 2️⃣ Insert line items into sales_record_items
  const lineItems = items.map((it) => ({
    sale_id: header.id,
    product_id: it.productId,
    packet_count: it.packetCount,
    unit_price_applied: it.unitPrice,
  }));

  const { error: itemsErr } = await supabase
    .from("sales_record_items")
    .insert(lineItems);

  if (itemsErr) {
    console.error("Error inserting sales line items:", itemsErr);
    // Attempt best‑effort rollback of the header row
    await supabase.from("sales_records").delete().eq("id", header.id);
    throw itemsErr;
  }

  return { ...header, items: lineItems };
};

/**
 * Fetch all sales transactions across all sales representatives with line items and product details.
 * @param {number} limit - Maximum number of sales records to fetch (defaults to 100)
 */
export const fetchAllSalesRecords = async (limit = 100) => {
  const { data, error } = await supabase
    .from("sales_records")
    .select("*, users(id, name, phone, role), sales_record_items(*, product_types(*))")
    .order("sale_date", { ascending: false })
    .limit(limit);
  if (error) { console.error("Error fetching all sales records:", error); throw error; }
  return data || [];
};

/**
 * Fetch sales history for a specific sales representative (or all reps if null).
 * @param {string|null} salesPersonId - UUID of the sales rep or 'all' to fetch all.
 * @param {number} limit - Max records to return (default 100).
 */
export const fetchSalesHistoryByRep = async (salesPersonId = null, limit = 100) => {
  let query = supabase
    .from("sales_records")
    .select("*, users(id, name, phone, role), sales_record_items(*, product_types(*))")
    .order("sale_date", { ascending: false })
    .limit(limit);

  if (salesPersonId && salesPersonId !== "all") {
    query = query.eq("sales_person_id", salesPersonId);
  }

  const { data, error } = await query;
  if (error) {
    console.error("Error fetching sales history:", error);
    throw error;
  }
  return data || [];
};

