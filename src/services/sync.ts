import HttpError from '../errors/http-error';
import storage from '../db/storage';
import { getTodayRange } from '../utils/date';
import { getEncryptedFields, decryptObject } from '../utils/encryption';
import { buildBillFilter } from "../utils/filter-bill";
import type { Order, OrderItem } from "@prisma/client";


export const syncItemService = async (
  data: Record<string, string>, hotelId: string, terminal?: string
) => {
  // Map request keys to Prisma models
  const modelMap: Record<string, any> = {
    foods: storage.prisma.food,
    drinks: storage.prisma.drink,
    games: storage.prisma.game,
    laundries: storage.prisma.laundry,
    rooms: storage.prisma.room
    // Add other models here later
  };

  // Map models to their parent relation names (if any)
  const parentRelationMap: Record<string, string | null> = {
    foods: "foodCategory",
    drinks: "drinkCategory",
    games: "gameCategory",
    laundries: "laundryCategory",
  };

  try {
    const result: Record<string, any[]> = {};

    for (const key of Object.keys(data)) {
      const lastSync = new Date(data[key]);
      const model = modelMap[key];

      if (model) {
        const parentRelation = parentRelationMap[key];

        const includeRelations: any = {};

        if (parentRelation) {
          includeRelations[parentRelation] =
            key === "rooms"
              ? { where: { isUse: true } }
              : true;
        }

        result[key] = await storage.findMany(model, {
          filter: {
            hotelId,
            /*
            ...key === "foods" || key === "drinks" || key === "rooms" 
            ? { terminal } : {},
           */
            updatedAt: { gt: lastSync },
          },
          include: includeRelations,
          sort: "name",
          order: "asc",
        });
      } else {
        result[key] = [];
      }
    }

    return result;

  } catch (err: any) {
    throw new HttpError(500, `Internal error: ${err.message}`);
  }
};

export const syncBillService = async (
  data:
    | { orders?: any[]; bookings?: any[]; bookedRooms: any[] }
    | { orders?: any[]; bookings: any[]; bookedRooms?: any[] }
    | { orders: any[]; bookings?: any[]; bookedRooms?: any[] },
  hotelId: string,
  date: { start: string, end: string } | undefined,
  terminal: string, search?: string
) => {
  // Map request keys to Prisma models
  const modelMap: Record<string, any> = {
    orders: storage.prisma.order,
    bookings: storage.prisma.booking,
    bookedRooms: storage.prisma.bookedRoom,
  };

  const userConfig = {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      portfolio: true,
      email: true,
      //phone: true,
    }
  };

  // Define parent + child relations (with optional select)
  const relationMap: Record<
    string,
    { parents?: Record<string, any>; children?: Record<string, any> }
  > = {
    orders: {
      parents: {
        bill: true,
        customer: true,
        orderedBy: userConfig,
        clearedBy: userConfig,
      },
      children: {
        orderItems: true,
      },
    },
    bookings: {
      parents: {
        bill: true,
        customer: true,
      },
    },
    bookedRooms: {
      parents: {
        checkedInBy: userConfig,
        checkoutBy: userConfig,
        clearedBy: userConfig,
      },
    },
  };

  try {
    const result: Record<string, any[]> = {};

    for (const key of Object.keys(data)) {
      const model = modelMap[key];

      if (model) {
        const relations = relationMap[key] || {};
        const includeRelations: any = {};

        // Parents
        if (relations.parents) {
          Object.entries(relations.parents).forEach(([rel, config]) => {
            includeRelations[rel] = config;
          });
        }

        // Children
        if (relations.children) {
          Object.entries(relations.children).forEach(([rel, config]) => {
            includeRelations[rel] = config;
          });
        }

        let { start, end } = getTodayRange();
        // treat incoming date as Africa/Lagos (UTC+1)
        const WAT_OFFSET_MS = 60 * 60 * 1000;

        if (date?.start && date?.end) {

          const startLocal = new Date(date.start);
          startLocal.setHours(0, 0, 0, 0);

          const endLocal = new Date(date.end);
          endLocal.setHours(23, 59, 59, 999);

          // convert local WAT boundaries back to UTC
          start = new Date(startLocal.getTime() - WAT_OFFSET_MS);
          end = new Date(endLocal.getTime() - WAT_OFFSET_MS);
        } else {
          // convert local WAT boundaries back to UTC
          start = new Date(start.getTime() - WAT_OFFSET_MS);
          end = new Date(end.getTime() - WAT_OFFSET_MS);
        }

        let filter: any = {};

        const cleanSearch =
          search &&
            search !== "undefined" &&
            search !== "null" &&
            search.trim() !== ""
            ? search.trim()
            : null;

        if (key === "bookings" && cleanSearch) {
          filter = {
            hotelId,
            customer: {
              name: {
                contains: cleanSearch,
              },
            },
          };

        } else if (key === "bookedRooms" && cleanSearch) {
          filter = {
            hotelId,
            guestName: {
              contains: cleanSearch,
            },
          };
        } else {
          filter = {
            ...buildBillFilter(
              date?.start && date?.end ? "dateFilter" : key,
              hotelId,
              start,
              end
            ),
            terminal,
          };
        }


        const bill = await storage.findMany(model, {
          filter,
          include: includeRelations,
        });

        result[key] = bill;

        if (key === "bookings") {
          try {
            if (Array.isArray(result.bookings)) {
              result.bookings = result.bookings.map((booking) => {
                try {
                  if (booking?.customer) {
                    const fieldsToDecript = getEncryptedFields("customer");
                    const decrypted = decryptObject(booking.customer, fieldsToDecript);
                    return {
                      ...booking,
                      ...booking.parents,
                      customer: decrypted,
                    };
                  }
                } catch (err) {
                  console.error(
                    "Failed to decrypt customer for booking",
                    booking.id,
                    err
                  );
                }
              });
            }
          } catch (err) {
            console.error("Error processing bookings decryption:", err);
          }
        } else if (key === "orders") {
          try {
            if (Array.isArray(result.orders)) {

              // ✅ Process each order
              result.orders = await Promise.all(
                result.orders.map(async (order: Order & { orderItems: OrderItem }) => {
                  try {
                    if (!Array.isArray(order.orderItems)) return order;

                    // Process each order item — enrich with stock info
                    const enrichedItems = await Promise.all(
                      order.orderItems.map(async (item: OrderItem) => {
                        try {
                          if (
                            (item?.itemType !== "foods" && item?.itemType !== "drinks") ||
                            !item.itemId
                          ) {
                            return item;
                          }

                          // Dynamically decide stock model based on item type
                          let stockModel: any;
                          if (item.itemType === "foods") stockModel = storage.prisma.foodStock;
                          else if (item.itemType === "drinks") stockModel = storage.prisma.drinkStock;
                          else return item;


                          // Fetch today’s stock record for this item
                          const itemKey = `${item.itemType.slice(0, -1)}Id`;
                          const stocks = await stockModel.findMany({
                            where: {
                              [itemKey]: item.itemId,
                              hotelId,
                              createdAt: { gte: start, lt: end },
                            },
                            orderBy: {
                              createdAt: "asc",
                            },
                            select: {
                              id: true,
                              createdAt: true,
                              updatedAt: true,
                              opening: true,
                              stockIn: true,
                              stockOut: true,
                            },
                          });

                          const openingStock = stocks[0]?.opening ?? 0;
                          const totals = stocks.reduce(
                            (acc: any, item: any) => {
                              acc.stockIn += item.stockIn;
                              acc.stockOut += item.stockOut;
                              acc.closing += item.stockIn - item.stockOut;
                              return acc;
                            },
                            { stockIn: 0, stockOut: 0, closing: openingStock }
                          );

                          const stock = {
                            opening: openingStock,
                            stockIn: totals.stockIn,
                            stockOut: totals.stockOut,
                            closing: totals.closing
                          }

                          // Merge stock data if found\
                          return {
                            ...item,
                            stock: stock || null,
                          };
                        } catch (innerErr) {
                          //console.error("Failed to enrich orderItem:", item.id, innerErr);
                          return item;
                        }
                      }));

                    const bk = order.bookedRoomId
                      ? await storage.prisma.bookedRoom.findUnique({
                        where: { id: order.bookedRoomId },
                        include: {
                          room: {
                            select: {
                              number: true,
                            },
                          },
                        },
                      })
                      : null;

                    // Return updated order with enriched orderItems
                    return {
                      ...order,
                      roomNumber: bk?.room?.number,
                      guestName: bk?.guestName,
                      orderItems: enrichedItems,
                    };

                  } catch (err) {
                    console.error("Error processing order:", order.id, err);
                    return order;
                  }
                }));
            }
          } catch (err) {
            console.error("Error processing orders enrichment:", err);
          }

        }

      } else {
        result[key] = [];
      }
    }
    return result;

  } catch (err: any) {
    //console.error(err);
    throw new HttpError(500, `Internal error: ${err.message}`);
  }
};
