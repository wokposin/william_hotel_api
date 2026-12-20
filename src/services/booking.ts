import { BookedRoom, Booking, Room } from "@prisma/client";
import HttpError from '../errors/http-error';
import storage from '../db/storage';
import { isValidEmail, sanitizeInput } from '../utils/validation';
import { checkRoomConflict, checkUserPermission } from '../utils/helper-function';
import { sendEmailService } from "./user";
import { generateNumericToken } from "../utils/token";


const bookedRoomModel = storage.prisma.bookedRoom;
const bookingModel = storage.prisma.booking;
const roomModel = storage.prisma.room;
const prisma = storage.prisma;

async function getBooking(bookingId: string, hotelId: string) {
  const booking = await bookedRoomModel.findFirst({
    where: { id: bookingId, hotelId },
    include: {
      booking: {
        select: {
          id: true,
        },
      },
    },
  });

  if (!booking) {
    throw new HttpError(404, "The requested booking could not be found.");
  }
  return booking;
}


const checkUserActionAccess = (
  permissions: { name: string; value: boolean }[],
  permissionName: string,
  bookedRooms: { isPaid: boolean }[],
  errorMessage: string,
  booking?: { isUse?: boolean },
  statusCode = 403,
): void => {
  const hasPermission =
    permissions.some(
      (perm) => perm.name === permissionName && perm.value === true
    ) || false;

  const allRoomsPaid = bookedRooms.every((room) => room.isPaid);

  // Restrict modification if booking is finalized
  if (booking && booking.isUse === false) {
    throw new HttpError(
      403,
      "Modification not allowed. This booking has already been finalized or marked as paid."
    );
  }

  // Restrict deletion if all rooms are paid and user lacks permission
  if (allRoomsPaid && !hasPermission) {
    throw new HttpError(statusCode, errorMessage);
  }
};


export const updateBookedRoomService = async (
  data: BookedRoom, userId: string,
  room: { newId: string, oldId: string },
  hotelId: string, bookingId: string,
) => {

  try {
    // Sanitize input
    const sanitizeData = sanitizeInput(data) as BookedRoom;

    const booking = await getBooking(bookingId, hotelId);


    if (!booking.isUse) {
      throw new HttpError(
        403,
        "Modification not allowed. This booking has already been finalized or marked as paid."
      );
    }

    const user = await checkUserPermission(userId, hotelId, "bookings_update");

    checkUserActionAccess(
      user.permissions,
      "bookings_update",
      [booking],
      "Access denied. You’re not authorized to update this booking.",
      { isUse: booking.isUse },
    );

    if (room.newId !== room.oldId) {
      const newRoom: Room | null = await storage.findOne<Room>(roomModel, { id: room.newId });
      const oldRoom: Room | null = await storage.findOne<Room>(roomModel, { id: room.oldId });

      if (!newRoom || !oldRoom) {
        throw new HttpError(404, "One or more of the specified rooms could not be found. Please verify and try again.");
      } else if (newRoom.isOccupied) {
        throw new HttpError(409, "The selected room is currently occupied and cannot be assigned to another guest.");
      }

      booking.roomId = newRoom.id // Assign new room to guest booking.

      // Update room status.
      await storage.update<Room>(
        roomModel,
        { id: newRoom.id },
        {
          isOccupied:
            booking.bookingType === "reservation"
              ? false : true
        },
      );

      await storage.update<Room>(
        roomModel,
        { id: oldRoom.id },
        { isOccupied: false, },
      );

      await checkRoomConflict(
        hotelId, newRoom.id, sanitizeData.id,
        sanitizeData.checkInDate,
        sanitizeData.checkOutDate,
      );
    }

    await storage.update<BookedRoom>(
      bookedRoomModel,
      { id: bookingId, hotelId },
      {
        guestName: sanitizeData.guestName,
        guestNumber: sanitizeData.guestNumber,
        checkInDate: sanitizeData.checkInDate,
        checkOutDate: sanitizeData.checkOutDate,
        discount: sanitizeData.discount,
        duration: sanitizeData.duration,
        paymentMethod: sanitizeData.paymentMethod,
        bookingType: sanitizeData.bookingType,
        amount: sanitizeData.amount,
        roomId: room.newId,
      },
    );
  } catch (err: any) {
    throw err;
  }
}


export const updateBookingService = async (
  bookingId: string, userId: string, bookingData: Booking
) => {
  // click if the room exists
  const booking = await storage.prisma.booking.findUnique({
    where: { id: bookingId, },
  });

  if (!booking) {
    throw new HttpError(404, "Booking not found");
  }

  return await storage.prisma.booking.update({
    where: {
      id: booking.id,
    },
    data: {
      ...bookingData,
      bookedRooms: {
        updateMany: {
          where: {},
          data: {
            checkedInById: userId,
          },
        },
      },
    },
  });
}

export const deleteBookedRoomService = async (
  userId: string,
  roomBookingId: string,
  hotelId: string
): Promise<void> => {
  try {
    const roomBooking = await getBooking(roomBookingId, hotelId);

    const user = await checkUserPermission(userId, hotelId, "bookings_delete_paid");

    checkUserActionAccess(
      user.permissions,
      "bookings_delete_paid",
      [roomBooking],
      "This booking has already been marked as paid and cannot be deleted.",
      { isUse: roomBooking.isUse },
    );


    return await storage.prisma.$transaction(async (tx) => {
      // Delete the specific booked room
      await tx.bookedRoom.delete({
        where: { id: roomBooking.id },
      });

      // Check if the parent booking still has other booked rooms
      const remainingRooms = await tx.bookedRoom.count({
        where: { bookingId: roomBooking.bookingId, hotelId },
      });

      // Delete parent booking if no child rooms remain
      if (remainingRooms <= 0) {
        await tx.booking.delete({
          where: { id: roomBooking.bookingId },
        });
      }

      // Check if this room still has any active bookings
      const activeBookingsForRoom = await tx.bookedRoom.count({
        where: { roomId: roomBooking.roomId, hotelId, isUse: true },
      });

      // If not, mark room as available
      if (activeBookingsForRoom <= 0) {
        await tx.room.update({
          where: { id: roomBooking?.roomId ?? "unknownId" },
          data: { isOccupied: false, passKey: null, headline: null },
        });
      }
    });
  } catch (error: any) {
    throw error;
  }
};


export const deleteBookingService = async (
  bookingId: string,
  userId: string,
  hotelId: string
): Promise<void> => {
  try {
    // Fetch booking and its payment status
    const booking = await bookingModel.findFirst({
      where: { id: bookingId, hotelId },
      include: {
        bookedRooms: {
          select: { id: true, isPaid: true, isUse: true, roomId: true },
        },
      },
    });

    if (!booking) {
      throw new HttpError(404, "The requested booking could not be found.");
    }

    // Fetch user and check their permissions
    const user = await checkUserPermission(userId, hotelId, "bookings_delete_paid")

    checkUserActionAccess(
      user.permissions,
      "bookings_delete_paid",
      booking.bookedRooms,
      "This booking has already been marked as paid and cannot be deleted.",
      //{ isUse: booking.}
    );

    const roomIds = (booking?.bookedRooms ?? []).map(b => b.roomId ?? "unknownId");


    // Proceed with deletion and updating room status
    await storage.delete(bookingModel, { id: bookingId, hotelId });
    await storage.updateMany<Room>(roomModel, roomIds, {
      isOccupied: false, headline: null, passKey: null
    });
  } catch (err: any) {
    throw err;
  }
};


// export const addRoomToBookingService = async (
//   bookingId: string,
//   hotelId: string,
// ): Promise<void> => {
//   try {

//     const booking = await bookingModel.findFirst({
//       where: { id: bookingId, hotelId },
//       include: {
//         bookedRooms: {
//           select: {
//             id: true,
//             isPaid: true
//           },
//         },
//       },
//     });

//     console.log(booking)

//     if (!booking) {
//       throw new HttpError(404, "The requested booking could not be found.");
//     }

//     if (booking?.bookedRooms.every(b => b.isPaid)) {
//       throw new HttpError(
//         409,
//         "This booking has already been marked as paid and cannot ."
//       );
//     }

//     await storage.delete(bookingModel, { id: bookingId, hotelId });
//   } catch (err: any) {
//     throw err;
//   }
// }


export const checkinBookedRoomService = async (
  bookingId: string,
  hotelId: string,
  userId: string
): Promise<void> => {
  try {
    // Fetch bookedRooms linked to the booking
    const bookedRooms = await prisma.bookedRoom.findMany({
      where: { id: bookingId, hotelId },
      include: {
        room: { select: { id: true, number: true, isOccupied: true } },
      },
    });

    if (!bookedRooms.length) {
      throw new HttpError(404, "The requested booking could not be found.");
    }


    // Validate reservation period and status for each booked room
    for (const br of bookedRooms) {
      if (br.bookingType !== "reservation") {
        throw new HttpError(
          409,
          `Room ${br?.room?.number ?? "number"} is not a reservation booking. Only reservations can be checked in.`
        );
      }

      console.log(bookedRooms)
      const today = new Date();
      const checkInDate = new Date(br.checkInDate);
      const checkOutDate = new Date(br.checkOutDate);

      if (today.setHours(0, 0, 0, 0) < checkInDate.setHours(0, 0, 0, 0)) {
        throw new HttpError(
          409,
          `Reservation for room ${br?.room?.number ?? "number"} starts on ${checkInDate.toDateString()}. Guests can only check in on or after this date.`
        );
      }

      if (today.setHours(0, 0, 0, 0) > checkOutDate.setHours(0, 0, 0, 0)) {
        throw new HttpError(
          409,
          `Reservation for room ${br?.room?.number ?? "number"} ended on ${checkOutDate.toDateString()}. Check-in is no longer allowed.`
        );
      }
      console.log({ line: 334 })
      if (br?.room?.isOccupied) {
        throw new HttpError(409, `Room ${br?.room?.number ?? "number"} is already occupied.`);
      }

      // console.log({ line: 339 })
      // Check for potential overlapping stay (using your utility)
      await checkRoomConflict(
        hotelId,
        br?.room?.id ?? "unknownId",
        br.id,
        br.checkInDate,
        br.checkOutDate,
      );
    }

    // ✅ Update bookedRoom(s) and room(s) in a transaction
    await prisma.$transaction(async (tx) => {
      for (const br of bookedRooms) {
        // Mark booked room as active and convert reservation → fullTime
        await tx.bookedRoom.update({
          where: { id: br.id },
          data: {
            isUse: true,
            bookingType: "fullTime",
            checkedInById: userId,
            updatedAt: new Date(),
          },
        });

        const passKey = generateNumericToken(6)

        // Mark the physical room as occupied
        await tx.room.update({
          where: { id: br?.room?.id ?? "unknownId" },
          data: { isOccupied: true, passKey },
        });

        const booking = await storage.prisma.booking.findUnique({
          where: { id: bookingId, hotelId },
          include: { customer: { select: { email: true, name: true } } }
        });

        const guestEmail = booking?.customer?.email;
        // Temporary skip lounge. remember to remove.
        const roomNumber = br?.room?.number;
        if (parseInt(roomNumber ?? "") >= 300 && guestEmail && isValidEmail(guestEmail)) {
          sendEmailService(
            hotelId, guestEmail, "guestLink", {
            passKey,
            number: roomNumber,
            guestName: booking?.customer?.name,
          });
        }
      }
    });


  } catch (error: any) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(500, "An unexpected error occurred during check-in.");
  }
};


export async function extendBookingService(
  bookingId: string,
  hotelId: string,
  data: any
) {

  // Ensure no conflicting booking
  await checkRoomConflict(
    hotelId,
    data.roomId,
    bookingId,
    data.checkInDate,
    data.checkOutDate,
    prisma
  );

  // Find the existing booking
  const existing = await prisma.booking.findUnique({
    where: { id: bookingId, hotelId },
    include: { bookedRooms: true, },
  });

  if (!existing) {
    throw new HttpError(404, "Booking not found.");
  }

  return await prisma.$transaction(async (tx) => {


    // Create new booked room record for the extension
    const extendedRoom = await tx.bookedRoom.create({
      data: { ...data, hotelId, }
    });
  });
}

