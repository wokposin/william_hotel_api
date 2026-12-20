import HttpError from '../errors/http-error';
import storage from '../db/storage';
import {
  getCustomer, isDuplicateTransaction, processOrderItems, checkUserPermission
} from '../utils/helper-function';
import { Customer, Room, Order } from "@prisma/client";


const checkUserActionAccess = (
  permissions: { name: string; value: boolean }[],
  permissionName: string,
  isPaid: boolean,
  errorMessage: string = "Access denied for deleting paid orders.",
  statusCode = 403,
): void => {
  const hasPermission =
    permissions.some(
      (perm) => perm.name === permissionName && perm.value === true
    ) || false;


  // Restrict deletion if all rooms are paid and user lacks permission
  if (isPaid && !hasPermission) {
    throw new HttpError(statusCode, errorMessage);
  }
};

export const addToExistingOrder = async (
  orderNo: string,
  items: any[],
  hotelId: string
) => {
  // ✅ Find the existing order
  const order = await storage.findOne<Order>(
    storage.prisma.order,
    { orderNo: parseInt(orderNo, 10), hotelId }
  );

  if (!order) {
    throw new HttpError(404, `No order found with order number "${orderNo}".`);
  }

  if (order.isPaid) {
    throw new HttpError(
      422,
      `Order "${orderNo}" has already been completed and its bill has been settled. You cannot add more items.`
    );
  }

  // ✅ Calculate total for new items
  const totalAmount = items.reduce(
    (sum, item) => sum + item.amount * item.quantity,
    0
  );

  if (items.length === 0) {
    throw new HttpError(400, "No items provided to add to the order.");
  }

  try {
    return await storage.prisma.$transaction(async (tx) => {
      // Create all order items in one batch
      await processOrderItems({
        tx,
        items,      // your list of order items
        orderId: order.id,
        hotelId,
      });

      // Update order total
      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: { amount: { increment: totalAmount }, },
      });
      
      return updatedOrder;
    });
  } catch (err: any) {
    throw err;
  }
};

export const createNewOrderService = async (
  bill: any,
  identifier: { customerName?: string; bookedRoomId?: string },
  order: any,
  items: any[],
  hotelId: string,
) => {

  try {
    return await storage.prisma.$transaction(async (tx) => {
      let customer: Customer | null = null;
      let billId: string | null = null;

      // Branch: new customer order vs room booking order
      if (identifier.customerName) {
        customer = await getCustomer({
          name: identifier.customerName, hotelId
        } as Customer);
        if (!customer) {
          throw new HttpError(500, "Failed to create customer. Please try again.");
        }
        order["customerId"] = customer.id;

        const newBill = await tx.bill.create({
          data: {
            hotelId,
            customerId: customer.id,
            ...bill,
          },
        });
        billId = newBill.id;
      } else if (identifier.bookedRoomId) {

        const room = await storage.findOne<Room>(storage.prisma.room, { id: identifier.bookedRoomId });
        if (!room) {
          throw new HttpError(404, `Room with the provided identifier was not found.`);
        }

        if (!room.isOccupied) {
          throw new HttpError(
            409,
            `Room ${room.number} is currently unoccupied. Orders can only be assigned to occupied rooms.`
          );
        }

        const roomBooking = await tx.bookedRoom.findFirst({
          where: {
            roomId: identifier.bookedRoomId,
            isUse: true,
            bookingType: { not: "reservation" }, // filter by bookingType
          },
          select: {
            id: true,
            bookingType: true,
            booking: {
              select: {
                id: true,
                bill: {
                  select: { id: true },
                },
              },
            },
          },
        });

        if (!roomBooking || !roomBooking.booking?.bill) {
          throw new HttpError(404, "No bill found for this room booking.");
        }
        billId = roomBooking.booking.bill.id;
        order["bookedRoomId"] = roomBooking.id;
      } else {
        throw new HttpError(400, "Invalid identifier provided.");
      }

      // Duplicate check
      const duplicateCheckIdentifier = identifier.bookedRoomId
        ? { bookedRoomId: identifier.bookedRoomId }
        : { customerName: identifier.customerName! };

      const isDuplicate = await isDuplicateTransaction({
        identifier: duplicateCheckIdentifier,
        hotelId,
        amount: order.amount,
        paymentMethod: order.paymentMethod,
        discount: order.discount,
        forceOrder: order.forceOrder ?? false,
      });

      if (isDuplicate) {
        throw new HttpError(409, "Duplicate order detected.");
      }

      delete order["forceOrder"];

      // Create order
      const odx = await tx.order.create({
        data: {
          ...order,
          billId: billId!,
          hotelId,
        },
      });

      // Create all order items in one batch
      await processOrderItems({
        tx,
        items,      // your list of order items
        orderId: odx.id,
        hotelId,
      });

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

      const processOrder = await tx.order.findUnique({
        where: { id: odx.id },
        include: {
          orderItems: true,
          bill: true,
          customer: true,
          orderedBy: userConfig,
          clearedBy: userConfig,
        }
      });
      return processOrder;
    });
  } catch (err: any) {
    console.log(err);
    throw err;
  }
};


export const deleteOrderService = async (
  userId: string,
  orderId: string,
  itemIds: string[],
  hotelId: string
) => {
  // Mapping from Prisma model name → enum type
  const modelMap = {
    foods: "food",
    drinks: "drink",
    games: "game",
    laundries: "laundry",
  } as const;

  try {
    // Find the order first
    const order = await storage.prisma.order.findFirst({
      where: { id: orderId, hotelId },
    });

    if (!order) {
      throw new HttpError(404, "Order with the provided ID was not found.");
    }

    /*
       if (order.isPaid) {
       throw new HttpError(403, "Bill with this ID has already been cleared.");
       }*/

    const user = await checkUserPermission(userId, hotelId, "orders_delete_paid")
    checkUserActionAccess(
      user.permissions,
      "orders_delete_paid",
      order.isPaid,
    )

    // Run all updates atomically
    await storage.prisma.$transaction(async (tx) => {
      for (const id of itemIds) {
        // Get the order item
        const orderItem = await tx.orderItem.findUnique({
          where: { id },
          select: {
            id: true,
            itemId: true,
            itemType: true,
            quantity: true,
          },
        });

        if (!orderItem) continue;

        // Map enum type to actual Prisma model
        const model = (tx as any)[`${modelMap[`${orderItem.itemType}`]}`];
        if (!model) throw new Error(`Invalid item type: ${orderItem.itemType}`);

        try {
          // Map enum type to actual Prisma model
          const model = (tx as any)[`${modelMap[orderItem.itemType]}`];
          if (!model) throw new Error(`Invalid item type: ${orderItem.itemType}`);

          // Try to increment quantity
          if (orderItem.itemType === "drinks" || orderItem.itemType === "foods") {
            await model.update({
              where: { id: orderItem.itemId },
              data: {
                quantity: { increment: orderItem.quantity },
              },
            });
          }
        } catch (error: any) {
          if (error.code === "P2025") {
          } else {
            throw error;
          }
        }

        // Delete the order item
        await tx.orderItem.delete({ where: { id } });
      }

      // Check if order is now empty
      const remainingItems = await tx.orderItem.findMany({ where: { orderId } });

      if (remainingItems.length === 0) {
        await tx.order.delete({ where: { id: orderId } });
      }
    });

    return { message: "Order items successfully deleted and stock updated." };
  } catch (err: any) {
    throw err;
  }
};