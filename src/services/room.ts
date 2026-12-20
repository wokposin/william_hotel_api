import { Booking, Bill, Room, BookedRoom, Hotel } from '@prisma/client';
import HttpError from '../errors/http-error';
import storage from '../db/storage';
import { createRoomResponse } from '../types/rooms';
import { capitalizeFirst } from '../utils/string';
import { handlePrismaError } from '../utils/prisma-error';
import { getCustomer, checkRoomConflict } from '../utils/helper-function';
import { isValidEmail, sanitizeInput } from '../utils/validation';
import { generateNumericToken } from '../utils/token';
import { sendEmailService } from './user';

/**
 * Add new room.
 */
export const createRoomService = async (data: Room & { hotelId: string }): Promise<createRoomResponse> => {
  data.name = capitalizeFirst(data.name);

  try {
    const room: Room = await storage.insert(storage.prisma.room, {
      ...data,
    });

    if (!room) {
      throw new HttpError(500, "An Error Occurred creating Room.");
    }

    return {
      message: "Room Created Success",
      statusCode: 200,
      data: room,
    };
  } catch (error: any) {
    handlePrismaError(error);
    throw error;
  }
};


export const updateRoomService = async (roomId: string, hotelId: string, roomData: Room) => {
  // click if the room exists
  const existingRoom = await storage.prisma.room.findUnique({
    where: { id: roomId, hotelId },
  });

  if (!existingRoom) {
    throw new Error("Room not found");
  }

  // check if another room with the same number exists (excluding current room)
  const duplicateRoom = await storage.prisma.room.findFirst({
    where: {
      number: roomData.number,
      NOT: { id: roomId, hotelId },
    },
  });

  if (duplicateRoom) {
    throw new Error("A room with this number already exists");
  }

  // nothing changed, just return the existing room
  const isUnchanged =
    existingRoom.number === roomData.number &&
    existingRoom.name === roomData.name &&
    existingRoom.cashPrice === roomData.cashPrice;

  if (isUnchanged) {
    return existingRoom;
  }

  // console.log(roomData);

  // Proceed with the update
  try {
    const updatedRoom = await storage.prisma.room.update({
      where: { id: roomId, hotelId },
      data: {
        number: roomData.number,
        name: roomData.name,
        cashPrice: roomData.cashPrice,
        headline: roomData.headline || null,
      },
    });

    return updatedRoom;
  } catch (err: any) {
    handlePrismaError(err);
    throw err;
  }
};


export const bookRoomService = async (userId: string, hotelId: string, data: any) => {
  const { guestData, bookingData, bookedRoomData, billData } = data;

  try {
    // ✅ Get or create guest
    const guest = await getCustomer({ hotelId, ...guestData });
    if (!guest) throw new HttpError(500, "Failed to create customer. Please try again.");

    return await storage.prisma.$transaction(async (tx) => {
      // ✅ Create Bill
      let bill: Bill | null = null;
      bill = await tx.bill.findUnique({ where: { id: billData.id, hotelId, } });
      if (!bill) {
        bill = await tx.bill.create({
          data: { ...sanitizeInput(billData) as Bill, customerId: guest.id, hotelId },
        });
      }

      // ✅ Create Booking
      let booking: Booking | null = null;

      booking = await tx.booking.findUnique({ where: { id: bookingData.id, hotelId, } });

      if (!booking) {
        booking = await tx.booking.create({
          data: {
            ...sanitizeInput(bookingData) as Booking,
            hotelId,
            billId: bill.id,
            customerId: guest.id,
          },
        });
      };

      // ✅ Batch fetch all rooms
      const roomIds = bookedRoomData.map((b: BookedRoom) => b.roomId);
      const rooms = await tx.room.findMany({
        where: { id: { in: roomIds }, hotelId },
      });
      const roomMap = new Map(rooms.map(r => [r.id, r]));

      // ✅ Batch conflict check
      const conflicts = await tx.bookedRoom.findMany({
        where: {
          hotelId,
          roomId: { in: roomIds },
          isUse: true,
          OR: bookedRoomData.map((b: BookedRoom) => ({
            checkInDate: { lt: new Date(b.checkOutDate) },
            checkOutDate: { gt: new Date(b.checkInDate) },
            id: { not: b.id },
          })),
        },
        include: { room: true },
      });

      if (conflicts.length > 0) {
        const conflict = conflicts[0];
        throw new HttpError(
          409,
          `Room ${conflict?.room?.number ?? "number"} is already ${conflict.bookingType === "reservation" ? "reserved" : "occupied"
          } from ${conflict.checkInDate.toDateString()} to ${conflict.checkOutDate.toDateString()} for ${conflict.guestName}.`
        );
      }

      // ✅ Parallel creation of booked rooms
      await Promise.all(bookedRoomData.map(async (b: BookedRoom) => {
        const room = roomMap.get(b.roomId ?? "unknownId");
        if (!room) throw new HttpError(404, `Room not found: ${b.roomId as string}`);

        const sanitize = sanitizeInput(b) as BookedRoom;
        //const amount = sanitize.bookingType === "shortTime" ? 5000 : room.cashPrice * b.duration;

        const passKey = generateNumericToken(6)
        await tx.bookedRoom.create({
          data: {
            ...sanitize,
            id: sanitize.id,
            bookingId: sanitize.bookingId,
            discount: sanitize.discount,
            checkInDate: sanitize.checkInDate,
            checkOutDate: sanitize.checkOutDate,
            bookingType: sanitize.bookingType,
            paymentMethod: sanitize.paymentMethod,
            duration: sanitize.duration,
            guestName: guestData.name,
            amount: sanitize.amount, hotelId,
            isPaid: sanitize.isPaid,
            roomId: room.id,
            checkedInById: userId,
            terminal: sanitize.terminal,
            clearedById: sanitize.isPaid ? userId : null
          },
        });

        if (b.bookingType !== "reservation") {
          await tx.room.update({
            where: { id: b.roomId ?? "unknownId" },
            data: {
              isOccupied: true,
              passKey,
            },
          });
        }

        const guestEmail = guestData?.email;
        // Temporary skip lounge room number. remember to remove.
        const isSendMail = (
          parseInt(room.number) >= 300 &&
          b.bookingType != "reservation" &&
          guestEmail && isValidEmail(guestEmail)
        );

        if (isSendMail) {
          sendEmailService(
            hotelId, guestEmail, "guestLink", {
            passKey,
            number: room.number,
            guestName: guestData.name,
          });
        }

      }));
    }, {
      maxWait: 10000, // how long to wait for transaction slot
      timeout: 20000, // how long the transaction can be open
    });

  } catch (err: any) {
    console.log(err);
    throw err;
  }
};


/**
  * Checkout guest from room.
  */
export const checkoutRoomService = async (
  userId: string,
  roomId: string,
  hotelId: string
) => {
  // ✅ Verify the room exists
  const existingRoom = await storage.prisma.room.findUnique({
    where: { id: roomId, hotelId },
  });

  if (!existingRoom) {
    throw new Error("Room not found");
  }

  try {
    // ✅ Perform all actions within one transaction
    return await storage.prisma.$transaction(async (tx) => {
      // ✅ Get all active (in-use) booked rooms for this room
      const bookedRooms = await tx.bookedRoom.findMany({
        where: { roomId, hotelId, isUse: true },
        select: { id: true, clearedById: true, isPaid: true },
      });

      for (const bookRoom of bookedRooms) {
        // ✅ Fetch all related orders
        const orders = await tx.order.findMany({
          where: { bookedRoomId: bookRoom.id, hotelId },
          select: { id: true, isPaid: true },
        });

        for (const order of orders) {
          // ✅ Update only unpaid orders
          if (!order.isPaid) {
            await tx.order.update({
              where: { id: order.id },
              data: {
                isPaid: true,
                clearedById: userId,
              },
            });
          }
        }

        const clearedById = bookRoom?.clearedById ? bookRoom?.clearedById : userId;
        // ✅ Mark booked room as checked out and paid
        await tx.bookedRoom.update({
          where: { id: bookRoom.id },
          data: {
            isUse: false,
            isPaid: true,
            ...(bookRoom.isPaid) ? {} : { clearedById },
            checkedOutById: userId,
          },
        });
      }

      // ✅ Mark room as available again
      await tx.room.update({
        where: { id: roomId, hotelId },
        data: {
          isOccupied: false,
          passKey: null,
          headline: null,
        },
      });

      return { message: "Guest checked out successfully." };
    });
  } catch (err: any) {
    handlePrismaError(err);
    throw err;
  }
};


export const deleteRoomService = async (roomId: string, hotelId: string): Promise<void> => {
  try {
    const room: Room | null = await storage.findOne<Room>(
      storage.prisma.room,
      { id: roomId, hotelId }
    );

    if (!room) throw new HttpError(404, "Room not found.");

    // Prevent deletion if room is currently occupied
    if (room.isOccupied) {
      throw new HttpError(422, `Room ${room.number ?? "number"} is currently occupied and cannot be deleted.`);
    }

    await storage.delete(storage.prisma.room, { id: roomId, hotelId });
  } catch (error: any) {
    throw error;
  }
};



/**
 * Fetch room data.
 */
export async function fetchRoomService(roomId: string, hotelId: string) {
  const room = await storage.prisma.room.findUnique({
    where: {
      hotelId,
      id: roomId
    },
  });
  return room;
}


/**
* Fetch available rooms for a given date range.
*/
export async function availableRoomService(
  checkIn: string, checkOut: string, subdomain: string
) {

  const hotel = await storage.findOne<Hotel>(storage.prisma.hotel, { subdomain });
  if (!hotel) throw new HttpError(404, "Hotel not found.");

  const start = new Date(checkIn);
  start.setHours(0, 0, 0, 0);

  const end = new Date(checkOut);
  end.setHours(23, 59, 59, 999);

  const occupiedRooms = await storage.prisma.bookedRoom.findMany({
    where: {
      hotelId: hotel.id,
      isUse: true,
      checkInDate: { lt: end },
      checkOutDate: { gt: start },
    },
    select: {
      roomId: true,
    },
  });

  const occupiedRoomIds = occupiedRooms.map(r => r.roomId);

  const availableRooms = await storage.prisma.room.findMany({
    where: {
      hotelId: hotel.id,
      id: {
        notIn: occupiedRoomIds as string[],
      },
    },
  });

  // Group by name
  const groupedRooms = availableRooms.reduce((acc, room) => {
    if (!acc[room.name]) {
      acc[room.name] = {
        id: room.id,
        number: room.number,
        count: 0,
        cashPrice: room.cashPrice,
      };
    }

    acc[room.name].count += 1;

    return acc;
  }, {} as Record<string, { count: number; cashPrice: number, id: string, number: string }>);

  // Convert to array for frontend
  const result = Object.entries(groupedRooms).map(([name, data]) => ({
    id: data.id,          // representative room ID
    name,
    available: data.count, // total rooms of this type
    cashPrice: data.cashPrice,
    number: data.number,
  }));

  return { hotelId: hotel.id, rooms: result };
}


export async function checkBookingConflictService(
  bookingId: string,
  hotelId: string,
  roomId: string,
  checkInDate: Date,
  checkOutDate: Date,

) {

  const prisma = storage.prisma;
  // Ensure no conflicting booking
  await checkRoomConflict(
    hotelId,
    roomId,
    bookingId,
    new Date(checkInDate),
    new Date(checkOutDate),
    prisma
  );

}