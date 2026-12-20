import { BookingType, Customer, GuestReview, Hotel, } from '@prisma/client';
import { v4 as uuidv4 } from "uuid";
import HttpError from '../errors/http-error';
import storage from '../db/storage';
import { sanitizeInput } from '../utils/validation';
import { getEncryptedFields, encrypt, decryptObject } from '../utils/encryption';
import { DateDuration } from '../utils/date';
import { generateJwtToken } from '../utils/token';
import { GUEST_SESSION_TIMEOUT } from '../constants';


const model = storage.prisma.customer
export const updateGuestService = async (hotelId: string, data: Customer) => {

  try {
    const guest = await storage.findOne(model, { id: data.id, hotelId });
    if (!guest) throw new HttpError(
      404, "The guest whose is to be updated is not found."
    );

    const toEncrpt: (keyof Customer)[] = getEncryptedFields("customer");
    const encrptedData: Partial<Customer> = { ...sanitizeInput(data) };

    for (const field of toEncrpt) {
      const value = encrptedData[field];
      if (typeof value === "string" && value.trim() !== "") {
        encrptedData[field] = encrypt(value) as any;
      }
    }
    await storage.update(model, { id: data.id }, encrptedData);
  } catch (err: any) {
    throw err;
  }
};


export const searchGuestService = async (hotelId: string, query: string) => {
  if (!query.trim()) return [];

  const guests = await model.findMany({
    where: {
      name: { contains: query } as any, hotelId
    },
    take: 10,
    orderBy: { name: "asc" },
    include: {
      bills: {
        include: {
          bookings: { include: { bookedRooms: true }, },
          orders: { include: { orderItems: true }, },
        }, take: 20,
      },
    }
  });

  const encryptedFields = getEncryptedFields("customer");

  // 🔹 Decrypt while mapping and ensure unique guests by ID
  const uniqueGuests = Array.from(
    new Map(
      guests.map((guest) => [guest.id, decryptObject(guest, encryptedFields)])
    ).values()
  );

  return uniqueGuests;
};


/**
 * Fetch all customer of an hotel.
 */
export async function fetchGuestService(hotelId: string) {
  try {
    const guests = await storage.prisma.customer.findMany({
      where: {
        hotelId,
        isDelete: false,
        OR: [
          { bookings: { some: {} } },
        ],
      },
      // orderBy: { createdAt: "desc" }, take: 300,
      orderBy: { name: "asc" }, take: 50,
      include: {
        bills: {
          include: {
            bookings: { include: { bookedRooms: true }, },
            orders: { include: { orderItems: true }, },
          }, take: 20,
        },
      },
    });

    const encrptFields = getEncryptedFields("customer");
    const decrptGuests: Customer[] = [];
    for (const guest of guests) {
      decrptGuests.push(decryptObject(guest, encrptFields));
    }
    return decrptGuests;
  } catch (error: any) {
    throw error;
  }
}


/**
 * Delete a guest.
 */
export async function deleteGuestService(
  guestId: string, hotelId: string
) {
  try {
    const guest = await storage.findOne(storage.prisma.customer, { id: guestId, hotelId });
    if (!guest) throw new HttpError(404, "Guest not found.");
    const updatedGuest = await storage.update<Customer>(
      storage.prisma.customer,
      { id: guestId, hotelId },
      { isDelete: true },
    );
    return updatedGuest;
  } catch (error: any) {
    throw error;
  }
}



export const loginService = async (
  subdomain: string,
  roomNumber: string,
  passKey: string
) => {

  // Find hotel
  const hotel = await storage.prisma.hotel.findUnique({
    where: { subdomain },
  });

  if (!hotel) throw new HttpError(404, 'Hotel Not Found.');

  // Find user by identifier (email or userName)..
  const room = await storage.prisma.room.findFirst({
    where: { number: roomNumber, passKey },
  });

  if (!room) throw new HttpError(401, 'Invalid Login Credentials.');

  const bookedRoom = await storage.prisma.bookedRoom.findFirst({
    where: {
      roomId: room.id,
      isUse: true,
      OR: [
        { bookingType: "fullTime", },
        { bookingType: "shortTime", },
      ],
    },
    include: {
      booking: {
        include: {
          bill: true,
          customer: true, // optional if you want customer details
        },
      },
    },
  });

  const guest = await storage.prisma.customer.findUnique({
    where: { id: bookedRoom?.booking.customerId },
  });

  // Check if subscription is expired.
  const todayDate = new Date();
  const daysCount: number = DateDuration(todayDate, hotel.endDate)
  if (daysCount < 1 || !hotel.isActive) {
    await storage.update<Hotel>(storage.prisma.hotel, { id: hotel.id }, { isActive: false });
    throw new HttpError(402, "Subscription expired");
  }

  // Generate JWT token
  const expiryTime: string = '24h';
  const token: string = generateJwtToken({
    guestId: guest?.id, passKey,
    roomId: room.id, hotelId: hotel.id
  }, expiryTime);

  return {
    token, hotel,
    guest: { id: guest?.id, name: guest?.name, email: guest?.email },
    bill: { id: bookedRoom?.booking?.bill?.id },
    booking: { id: bookedRoom?.booking?.id, },
    bookedRoom: {
      id: bookedRoom?.id,
      bookingType: bookedRoom?.bookingType
    },
    room: {
      id: room?.id,
      cashPrice: room?.cashPrice,
      number: room?.number,
      headline: room?.headline
    },
  };
}


/**
 * Fetch all customer bill of an hotel.
 */
export async function fetchGuestBillService(hotelId: string, billId: string, passKey?: string) {
  const bill = await storage.prisma.bill.findUnique({
    where: {
      hotelId,
      id: billId
    },
    include: {
      bookings: {
        include: {
          bookedRooms: {
            include: {
              room: {
                select: {
                  number: true,
                  name: true,
                  passKey: true,
                }
              }
            }
          },
        },
      },
      orders: {
        include: {
          orderItems: true,
        },
      },
    },
  });


  if (bill?.bookings[0]?.bookedRooms[0]?.room?.passKey !== passKey)
    throw new HttpError(401, GUEST_SESSION_TIMEOUT);

  const mappedBookings = bill?.bookings.flatMap(bk =>
    bk.bookedRooms.map(br => ({
      ...br,
      roomNumber: br.room?.number,
      roomName: br.room?.name
    }))
  );
  const mappedOrders = bill?.orders.map(od => ({
    isPaid: od.isPaid,
    orderNo: od.orderNo,
    orderItems: od.orderItems
  }));

  return { orders: mappedOrders, bookings: mappedBookings };
}


/**
 * Create guest review.
 */
export const createGuestReviewService = async (
  hotelId: string, passKey: string, data: GuestReview
) => {

  const room = await storage.findOne(storage.prisma.room, { passKey });

  if (!room) throw new HttpError(401, GUEST_SESSION_TIMEOUT);

  const review: GuestReview = await storage.insert(storage.prisma.guestReview, {
    ...data, hotelId,
  });

  if (!review) {
    throw new HttpError(500, "An Error Occurred creating Room.");
  }

  return {
    message: "Guest Review Created Success",
    statusCode: 200,
    data: review,
  };
};



/**
 * Fetch all guest of an hotel.
 */
export async function fetchReviewService(hotelId: string) {
  const reviews = await storage.prisma.guestReview.findMany({
    where: {
      hotelId,
    },
    orderBy: { createdAt: "desc" }, take: 100,
    include: {
      customer: {
        select: {
          id: true,
          name: true,
        }
      },
      room: {
        select: {
          id: true,
          name: true,
          number: true,
        }
      }
    },
  });

  return reviews.map(rv => ({
    ...rv,
    room: rv.room,
    customer: rv.customer,
  }));
}


export const updateGuestReviewService = async (reviewId: string, hotelId: string, data: GuestReview) => {
  // click if the room exists
  const existingReview = await storage.prisma.guestReview.findUnique({
    where: { id: reviewId, hotelId },
  });

  if (!existingReview) {
    throw new Error("Review not found");
  }

  const updatedReview = await storage.prisma.guestReview.update({
    where: { id: reviewId, hotelId },
    data: {
      isResolved: true,
    },
  });

  return updatedReview;
};


/**
 * Delete a guest review.
 */
export const deleteGuestReviewService = async (reviewId: string, hotelId: string): Promise<void> => {
  const review: GuestReview | null = await storage.findOne<GuestReview>(
    storage.prisma.guestReview,
    { id: reviewId, hotelId }
  );

  if (!review) throw new HttpError(404, "Review not found.");

  await storage.delete(storage.prisma.guestReview, { id: reviewId, hotelId });
};