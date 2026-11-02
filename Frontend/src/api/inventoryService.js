import { supabase } from "../../supabaseClient";

/**
 * Helper to determine the volume in Liters per bottle from the size name.
 * e.g., '2L' -> 2, '1.5L' -> 1.5, '1L' -> 1, '1/2L' or '500ml' -> 0.5, '1/4L' -> 0.25, '10L' -> 10.
 */
export const parseLitersPerBottle = (sizeName) => {
  if (!sizeName) return 1;
  const s = sizeName.toString().trim().toLowerCase();
  if (s === "2l" || s === "2 l" || s === "2 liter") return 2;
  if (s === "1.5l" || s === "1.5 l" || s === "1.5 liter") return 1.5;
  if (s === "1l" || s === "1 l" || s === "1 liter") return 1;
  if (s === "1/2l" || s === "0.5l" || s === "500ml") return 0.5;
  if (s === "1/4l" || s === "0.25l" || s === "250ml" || s === "300ml") return 0.25;
  if (s === "10l" || s === "10 l") return 10;

  // Regex fallback for ml or l
  const mlMatch = s.match(/([0-9.]+)\s*ml/i);
  if (mlMatch) return parseFloat(mlMatch[1]) / 1000;
  const lMatch = s.match(/([0-9.]+)\s*l/i);
  if (lMatch) return parseFloat(lMatch[1]);

  return 1;
};

/**
 * Calculate batch metrics for a product and quantity of packets/cases.
 */
export const calculateBatchMetrics = (product, packetCount) => {
  const qty = parseInt(packetCount, 10);
  if (!product || isNaN(qty) || qty <= 0) {
    return {
      packets: 0,
      bottlesPerPacket: product?.bottles_per_packet || 0,
      totalBottles: 0,
      litersPerBottle: parseLitersPerBottle(product?.size_name),
      totalLiters: 0,
      totalValueETB: 0,
    };
  }

  const bottlesPerPacket = product.bottles_per_packet || 1;
  const totalBottles = qty * bottlesPerPacket;
  const litersPerBottle = parseLitersPerBottle(product.size_name);
  const totalLiters = totalBottles * litersPerBottle;
  const unitPrice = product.base_price_per_packet || 0;
  const totalValueETB = qty * unitPrice;

  return {
    packets: qty,
    bottlesPerPacket,
    totalBottles,
    litersPerBottle,
    totalLiters,
    totalValueETB,
  };
};

/**
 * Fetch all standard product types for dropdown selection.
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
 * Fetch current warehouse stock on hand per product type.
 */
export const fetchCurrentInventory = async () => {
  const { data, error } = await supabase
    .from("current_inventory")
    .select("*, product_types(*)")
    .order("product_id", { ascending: true });

  if (error) {
    console.error("Error fetching current inventory:", error);
    throw error;
  }
  return data || [];
};

/**
 * Fetch active stockkeepers (and owners) to assign as the receiver of incoming deliveries.
 */
export const fetchActiveStockkeepers = async () => {
  const { data, error } = await supabase
    .from("users")
    .select("id, name, phone, role, is_active")
    .in("role", ["Stockkeeper", "Owner"])
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (error) {
    console.error("Error fetching stockkeepers:", error);
    throw error;
  }
  return data || [];
};

/**
 * Record an incoming stock delivery from the factory.
 * Logs entry into stock_receipts and stock_receipt_items, which automatically updates
 * current_inventory levels via database trigger/transaction.
 *
 * @param {Object} receiptData - { productId, quantity, stockkeeperId, notes, unitPrice }
 */
export const recordIncomingStock = async ({
  productId,
  quantity,
  stockkeeperId = null,
  notes = null,
  unitPrice = null,
}) => {
  const parsedQty = parseInt(quantity, 10);
  if (isNaN(parsedQty) || parsedQty <= 0) {
    throw new Error("Quantity must be a positive integer greater than zero.");
  }

  const parsedProductId = parseInt(productId, 10);
  if (isNaN(parsedProductId)) {
    throw new Error("A valid water bottle category must be selected.");
  }

  // 1. Resolve product type to capture price if not provided
  let pricePerPacket = unitPrice;
  if (pricePerPacket === null || pricePerPacket === undefined) {
    const { data: prod } = await supabase
      .from("product_types")
      .select("base_price_per_packet")
      .eq("id", parsedProductId)
      .single();
    pricePerPacket = prod?.base_price_per_packet || 0;
  }

  // 2. Insert receipt header into stock_receipts
  const { data: receiptHeader, error: headerErr } = await supabase
    .from("stock_receipts")
    .insert([
      {
        stockkeeper_id: stockkeeperId || null,
        received_date: new Date().toISOString(),
        notes: notes ? notes.trim() : null,
      },
    ])
    .select()
    .single();

  if (headerErr) {
    console.error("Error creating stock receipt:", headerErr);
    throw headerErr;
  }

  // 3. Insert receipt line item into stock_receipt_items
  const { data: receiptItem, error: itemErr } = await supabase
    .from("stock_receipt_items")
    .insert([
      {
        receipt_id: receiptHeader.id,
        product_id: parsedProductId,
        packet_count: parsedQty,
        unit_price_per_packet: parseFloat(pricePerPacket),
      },
    ])
    .select("*, product_types(*)")
    .single();

  if (itemErr) {
    console.error("Error creating receipt item:", itemErr);
    // Cleanup orphaned header
    await supabase.from("stock_receipts").delete().eq("id", receiptHeader.id);
    throw itemErr;
  }

  // 4. Return combined receipt details
  return {
    ...receiptHeader,
    item: receiptItem,
  };
};

/**
 * Fetch recent factory stock deliveries history.
 * @param {number} limit - Maximum number of records to return (defaults to 50)
 */
export const fetchStockReceiptHistory = async (limit = 50) => {
  const { data, error } = await supabase
    .from("stock_receipts")
    .select("*, users(id, name, phone, role), stock_receipt_items(*, product_types(*))")
    .order("received_date", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Error fetching stock receipt history:", error);
    throw error;
  }
  return data || [];
};

/**
 * Fetch all active Sales representatives for distributing stock.
 * Only returns active users whose role is 'Sales'.
 */
export const fetchActiveSalesReps = async () => {
  const { data, error } = await supabase
    .from("users")
    .select("id, name, phone, role, is_active")
    .eq("role", "Sales")
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (error) {
    console.error("Error fetching active sales representatives:", error);
    throw error;
  }
  return data || [];
};

/**
 * Record a physical water bottle distribution to a sales representative.
 * Validates available inventory before decrementing stock.
 *
 * @param {Object} param0
 * @param {string} param0.salesPersonId - UUID of the receiving sales rep
 * @param {string} [param0.stockkeeperId] - UUID of the distributing stockkeeper
 * @param {Array<{productId: number, packetCount: number}>} param0.items - List of products and quantities
 */
export const recordStockDistribution = async ({
  salesPersonId,
  stockkeeperId = null,
  items = [],
}) => {
  if (!salesPersonId) {
    throw new Error("Please select an active sales representative.");
  }

  const validItems = items.filter(
    (item) => parseInt(item.packetCount, 10) > 0
  );

  if (validItems.length === 0) {
    throw new Error("Please enter a valid quantity for at least one bottle category.");
  }

  // 1. Fetch current inventory to validate stock availability
  const { data: currentStock, error: stockErr } = await supabase
    .from("current_inventory")
    .select("product_id, packets_in_stock, product_types(size_name)");

  if (stockErr) {
    console.error("Error checking stock levels:", stockErr);
    throw new Error("Could not verify warehouse stock availability.");
  }

  // Check each item against available stock
  for (const item of validItems) {
    const pId = parseInt(item.productId, 10);
    const requested = parseInt(item.packetCount, 10);
    const stockRow = currentStock?.find((s) => s.product_id === pId);
    const available = stockRow?.packets_in_stock || 0;
    const sizeName = stockRow?.product_types?.size_name || `Category #${pId}`;

    if (requested > available) {
      throw new Error(
        `Insufficient warehouse stock for ${sizeName}! Requested ${requested} packets, but only ${available} are currently available in the warehouse.`
      );
    }
  }

  // 2. Create distribution header record
  const { data: distHeader, error: headerErr } = await supabase
    .from("distributions")
    .insert([
      {
        sales_person_id: salesPersonId,
        stockkeeper_id: stockkeeperId || null,
        distribution_date: new Date().toISOString(),
      },
    ])
    .select()
    .single();

  if (headerErr) {
    console.error("Error creating distribution header:", headerErr);
    throw headerErr;
  }

  // 3. Insert line items into distribution_items
  const itemsToInsert = validItems.map((item) => ({
    distribution_id: distHeader.id,
    product_id: parseInt(item.productId, 10),
    packet_count: parseInt(item.packetCount, 10),
  }));

  const { data: insertedItems, error: itemsErr } = await supabase
    .from("distribution_items")
    .insert(itemsToInsert)
    .select("*, product_types(*)");

  if (itemsErr) {
    console.error("Error creating distribution items:", itemsErr);
    // Cleanup orphaned header
    await supabase.from("distributions").delete().eq("id", distHeader.id);
    throw itemsErr;
  }

  return {
    ...distHeader,
    items: insertedItems,
  };
};

/**
 * Fetch full distribution history log with joined sales reps, stockkeepers, and items.
 * @param {number} limit - Maximum number of records
 * @param {string|null} salesPersonId - Optional UUID to filter distributions for a specific sales rep
 */
export const fetchDistributionHistory = async (limit = 100, salesPersonId = null) => {
  let query = supabase
    .from("distributions")
    .select(
      "*, sales_rep:sales_person_id(id, name, phone, role), keeper:stockkeeper_id(id, name, phone, role), distribution_items(*, product_types(*))"
    )
    .order("distribution_date", { ascending: false })
    .limit(limit);

  if (salesPersonId) {
    query = query.eq("sales_person_id", salesPersonId);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Error fetching distribution history:", error);
    throw error;
  }
  return data || [];
};
