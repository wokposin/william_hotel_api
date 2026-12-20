/**
 * billRelationsFilter.ts
 * ----------------------
 * This file defines a reusable filtering logic for fetching related records
 * (bookings, bookedRooms, orders, etc.) in the Wiventory system.
 *
 * The goal:
 *   - Always return items created today (based on `dateFilter`)
 *   - OR return items that belong to a bill still containing unpaid entries
 *     (unpaid bookedRooms or unpaid orders).
 *   - OR include items that are currently active/in-use.
 *
 * The hierarchy:
 *   Bill → Bookings → BookedRooms
 *       ↳ Orders
 *
 * Each level needs to be aware of its parent relationships
 * so that bills are only skipped when ALL their children are fully paid.
 */

interface DateRange {
  gte: Date;
  lte: Date;
}

/**
 * Builds a complex Prisma-style filter for each model type
 * that ensures only relevant or unpaid records are returned.
 */
export const buildBillFilter = (
  key: string,
  hotelId: string,
  todayStart: Date,
  todayEnd: Date
): Record<string, any> => {
  // ✅ Base filter — always scoped by hotel
  let filter: any = { hotelId };

  // ✅ Date filter — restricts query to today’s records by default
  const dateFilter: Record<string, any> = {
    createdAt: { gte: todayStart, lte: todayEnd },
  };

  /**
   * Common reusable condition:
   * A bill that has ANY unpaid bookedRoom or order.
   */
  const billUnpaidCondition = {
    bill: {
      OR: [
        { orders: { some: { isPaid: false } } },
        {
          bookings: {
            some: {
              bookedRooms: { some: { isPaid: false } },
            },
          },
        },
      ],
    },
  };

  /**
   * Conditional filters by data type (table)
   */
  switch (key) {
    // ================================
    //  BOOKINGS
    // ================================
    case "bookings":
      filter.OR = [
      // Include bookings created today
      dateFilter,

      // Include bookings that have any active (in-use) rooms
      { bookedRooms: { some: { isUse: true } } },

      // Include bookings linked to bills that still have unpaid items
      billUnpaidCondition,
    ];
    break;

    // ================================
    //  BOOKED ROOMS
    // ================================
    case "bookedRooms":
      filter.OR = [
      // Include bookedRooms created today
      dateFilter,

      // Include any room that’s currently active/in-use
      { isUse: true },

      // Include rooms whose parent booking’s bill has unpaid items
      {
        booking: billUnpaidCondition,
      },
    ];
    break;

    // ================================
    //  ORDERS
    // ================================
    case "orders":
      filter.OR = [
      // Include orders created today
      dateFilter,

      // Include orders not yet paid
      { isPaid: false },

      // Include orders linked to an active bookedRoom
      { bookedRoom: { isUse: true } },

      // Include orders under bills with unpaid items
      billUnpaidCondition,
    ];
    break;

    // ================================
    //  DEFAULT (for fallback tables)
    // ================================
    default:
      // Default to today's data
      filter = { ...dateFilter, ...filter };
  }

  return filter;
};
