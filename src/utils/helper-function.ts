import storage from '../db/storage';
import { Customer, Leave } from "@prisma/client";
import { encrypt, getEncryptedFields } from '../utils/encryption';
import { sanitizeInput } from '../utils/validation';
import HttpError from '../errors/http-error';
import { Prisma, PrismaClient } from "@prisma/client";
import { v4 as uuidv4 } from 'uuid';
import { DateDuration } from './date';


export function defaultPermissions(role: "admin" | "staff") {
  const defaultPermissions = {
    admin: {
      view: [
        "dashboard", "rooms", "guests", "bookings",
        "inventory", "staff", "settings", "sales",
        "roster", "orders", "logout", "expenditures",
        "reviews", "maintenances"
      ],
      action: [
        "orders_delete_paid", "bookings_delete_paid", "bookings_update",
        "leaves_approve_reject", "loans_approve_reject", "guests_delete",
        "guests_update", "guests_notify"
      ],
    },

    staff: {
      view: [
        "dashboard", "rooms", "guests", "bookings",
        "roster", "orders", "logout", "maintenances"
      ],
      action: [
      ],
    },
  };

  return defaultPermissions[role];
}

export const createStockItemId = (itemId: string): string => {
  const today = new Date().toISOString().split("T")[0];
  return itemId + "_" + today;
};


export const baseUrl = (subdomain: string): string => {
  //const url = `http://${subdomain}.localdomain:3001`;
  const url = `https://${subdomain}.williamscourthotel.com`;
  return url;
}

/**
 * Fetches a user and a specific permission within a given hotel.
 * @param userId - The ID of the user to check.
 * @param hotelId - The hotel/business ID.
 * @param permissionName - The specific permission name (e.g. "bookings_update").
 * @returns The user object including only the requested permission.
 * @throws HttpError if user not found.
 */
export async function checkUserPermission(
  userId: string,
  hotelId: string,
  permissionName: string,
) {
  const user = await storage.prisma.user.findUnique({
    where: { id: userId, hotelId },
    include: {
      permissions: {
        where: { name: permissionName },
        select: { name: true, value: true },
      },
    },
  });

  if (!user) {
    throw new HttpError(404, "User with the provided ID was not found.");
  }

  return user;
}


export async function createDefaultUserSettings(
  userId: string,
  tx: any
) {
  const settings = await tx.userSetting.create({
    data: {
      name: "chatBubble",
      value: "show",
      userId,
    },
  });

  return settings;
}


/**
 * Create default permissions for a user based on role.
 * Ignores duplicates automatically.
 */
export async function createDefaultPermissions(
  userId: string, role: "admin" | "staff", tx: any
) {
  const { view, action } = defaultPermissions(role);

  // Build structured permissions list
  const permissionsData = [
    ...view.map((name) => ({
      name, userId,
      type: "view" as const,
    })),
    ...action.map((name) => ({
      name, userId,
      type: "action" as const,
    })),
  ];

  // Use upsert to avoid duplicate errors (thanks to @@unique([userId, name]))
  for (const perm of permissionsData) {
    await tx.permission.upsert({
      where: {
        userId_name: {
          userId: perm.userId,
          name: perm.name,
        },
      },
      update: {}, // do nothing if already exists
      create: perm,
    });
  }
}


/**
 * Checks if a room booking conflicts with existing bookings.
 * @param hotelId - Hotel ID
 * @param roomId - Room ID
 * @param checkInDate - Desired check-in date
 * @param checkOutDate - Desired check-out date
 * @param tx - Optional Prisma transaction (defaults to prisma)
 */
export async function checkRoomConflict(
  hotelId: string,
  roomId: string,
  bookingId: string,
  checkInDate: Date,
  checkOutDate: Date,
  tx: PrismaClient = storage.prisma
): Promise<void> {

  const conflicting = await tx.bookedRoom.findFirst({
    where: {
      roomId,
      hotelId,
      id: { not: bookingId, },
      isUse: true,
      checkInDate: { lt: checkOutDate },
      checkOutDate: { gt: checkInDate },
    },
    select: {
      checkInDate: true,
      checkOutDate: true,
      bookingType: true,
      guestName: true,
      room: {
        select: { number: true, },
      },
    },
  });

  if (conflicting) {
    throw new HttpError(
      409,
      `Room ${conflicting?.room?.number ?? "number"} is already ${conflicting.bookingType === "reservation" ? "reserved" : "occupied"
      } from ${conflicting.checkInDate.toDateString()} `
      + `to ${conflicting.checkOutDate.toDateString()} for ${conflicting.guestName}. `
      + "Please select a different room or adjust the dates."
    );

  }
}


export const getCustomer = async (data: Customer): Promise<null | Customer> => {

  const model = storage.prisma.customer;

  const toEncrpt: (keyof Customer)[] = getEncryptedFields("customer");
  const encrptedData: Partial<Customer> = { ...sanitizeInput(data) };

  for (const field of toEncrpt) {
    const value = encrptedData[field];
    if (typeof value === "string" && value.trim() !== "") {
      encrptedData[field] = encrypt(value) as any;
    }
  }

  encrptedData.id = encrptedData.id ? encrptedData.id : uuidv4();

  return model.upsert({
    where: { id: encrptedData.id },
    update: encrptedData as any,
    create: encrptedData as any,
  })
};


// Base input (always required)
type TransactionCheckBase = {
  hotelId: string;
  amount: number;
  paymentMethod: string;
  discount?: number;
  forceOrder?: boolean;
};

// Identifier union
type TransactionIdentifier =
  | { customerName: string }
  | { bookedRoomId: string };

// Final input type
type TransactionCheckInput = TransactionCheckBase & {
  identifier: TransactionIdentifier;
};

export async function isDuplicateTransaction({
  identifier,
  hotelId,
  amount,
  paymentMethod,
  discount = 0,
  forceOrder = false,
}: TransactionCheckInput): Promise<boolean> {
  if (forceOrder) return false;

  const sixtyMinutesAgo = new Date(Date.now() - 60 * 60 * 1000);

  let whereClause: any = {
    hotelId, // ✅ always included
    amount,
    paymentMethod,
    discount,
    createdAt: { gte: sixtyMinutesAgo },
  };

  if ("bookedRoomId" in identifier) {
    // Check by roomBookingId
    whereClause.bookedRoomId = identifier.bookedRoomId;
  } else {
    // Check by customerName
    whereClause.customer = {
      name: identifier.customerName,
      hotelId,
    };
  }

  const existing = await storage.prisma.order.findFirst({
    where: whereClause,
  });

  return !!existing;
}


interface ProcessOrderOptions {
  tx: Prisma.TransactionClient;
  items: any[];
  orderId: string;
  hotelId: string;
}

/**
  * ✅ Reusable function to validate stock, create order items, and reduce stock.
  */
export async function processOrderItems({
  tx,
  items,
  orderId,
  hotelId,
}: ProcessOrderOptions) {
  const getModelStr = (itemType: string) => {
    switch (itemType) {
      case "drinks":
        return "drink";
      case "foods":
        return "food";
      case "games":
        return "game";
      case "laundries":
        return "laundry";
      default:
        return null;
    }
  };

  for (const item of items) {
    const modelStr = getModelStr(item.itemType);
    if (!modelStr) throw new Error("Wrong item type entered.");

    // Fetch current stock or availability
    const stockItem = await (tx as any)[modelStr].findUnique({
      where: { id: item.id },
      select:
        item.itemType === "foods" || item.itemType === "drinks"
          ? { id: true, name: true, quantity: true }
          : { id: true, name: true, isAvailable: true },
    });

    if (!stockItem) {
      throw new Error(`${item.type} item with ID ${item.id} not found.`);
    }

    // Handle stock / availability validation
    if (item.itemType === "foods" || item.itemType === "drinks") {
      // console.log(stockItem.quantity, item.quantity);
      if (stockItem.quantity < item.quantity) {
        throw new HttpError(
          422,
          `Insufficient stock for "${stockItem.name}". Available: ${stockItem.quantity}, requested: ${item.quantity}.`
        );
      }
    } else if (item.itemType === "games" || item.itemType === "laundries") {
      if (!stockItem.isAvailable) {
        throw new HttpError(
          422,
          `"${stockItem.name}" is currently unavailable. Please select another item.`
        );
      }
    }

    // Check if item already exists in order
    const existingItem = await tx.orderItem.findFirst({
      where: {
        orderId,
        itemId: item.id,
        itemType: item.itemType,
      },
    });

    if (existingItem) {
      // Update existing order item (increase quantity & amount)
      await tx.orderItem.update({
        where: { id: existingItem.id },
        data: {
          /*
            quantity: existingItem.quantity + item.quantity,
          amount: existingItem.amount + item.amount,
          */
          quantity: { increment: item.quantity },
          amount: { increment: item.amount, },
        },
      });
    } else {
      // Create new order item
      await tx.orderItem.create({
        data: {
          // ...sanitizeInput(item),
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
          amount: item.amount,
          quantity: item.quantity,
          itemType: item.itemType,
          itemName: item.itemName,
          terminal: item.terminal,
          itemId: item.id,
          orderId,
          hotelId,
        },
      });
    }

    // Deduct stock only for food/drinks
    if (item.itemType === "foods" || item.itemType === "drinks") {

      // Deduct from total stock.
      const stockItem = await (tx as any)[modelStr].update({
        where: { id: item.id, },
        data: {
          quantity: { decrement: item.quantity },
        },
      });

      // Record opening stock.
      const stockModel: any = (
        item.itemType === "foods" ? tx.foodStock : tx.drinkStock
      );

      const stockItemId = createStockItemId(stockItem.id);
      const stockData = {
        id: stockItemId, hotelId,
        [`${modelStr}Id`]: stockItem.id
      };

      // console.log();
      if (!await stockModel.findUnique({ where: { id: stockItemId } })) {
        await stockModel.create({
          data: { ...stockData, opening: stockItem.quantity + item.quantity, },
        });
      }
    }
  }

  return { success: true, message: "Order items processed successfully." };
}


export async function getUsedLeaveDays({
  hotelId,
  userId,
}: {
  hotelId: string;
  userId: string;
}): Promise<number> {
  const currentYear = new Date().getFullYear();

  const leaveModel = storage.prisma.leave;

  const leaves = await leaveModel.findMany({
  where: {
    hotelId,
    userId,
    year: String(currentYear),
    leaveApprovals: {
      some: {}, // must have at least one approval
      every: {
        status: "approved",
      },
    },
  },
  select: {
    start: true,
    end: true,
  },
});
  const usedDays = leaves.reduce((total, leave) => {
    // const diffInTime = leave.end.getTime() - leave.start.getTime();

    // // +1 to include both start and end date (important fix)
    // const duration = diffInTime / (1000 * 60 * 60 * 24) + 1;

    const duration = DateDuration(leave.start, leave.end) + 1;
    return total + Math.ceil(duration);
  }, 0);

  return usedDays;
}