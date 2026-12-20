import {
  Hotel, User, SettingCategory,
  Prisma, Permission, Booking, Room,
  Terminal,
  BookedRoom
} from "@prisma/client";
import { v4 as uuidv4 } from "uuid";
import HttpError from "../errors/http-error";
import storage from "../db/storage";
import { hashPassword, passwordStrength } from "../utils/password";
import { badRequest, isValidEmail, sanitizeInput } from "../utils/validation";
import { handlePrismaError } from "../utils/prisma-error";
import { encrypt, getEncryptedFields } from "../utils/encryption";
import {
  createDefaultPermissions,
  createDefaultUserSettings,
  getCustomer
} from '../utils/helper-function';


/**
 * Register a hotel and its admin user.
 */
export const createHotelService = async (
  hotelData: Hotel,
  userData: User
): Promise<void> => {
  // ✅ Required field checks
  const hotelRequiredFields = ["name", "address", "phone", "subdomain", "endDate"];
  const userRequiredFields = [
    "firstName", "lastName", "password", "email",
    "role", "gender", "phone", "portfolio"
  ];

  let errorMsg: { error: string } | null;

  // Validate hotel data
  errorMsg = badRequest(hotelData, hotelRequiredFields);
  if (errorMsg) throw new HttpError(400, errorMsg.error);

  // Validate user data
  errorMsg = badRequest(userData, userRequiredFields);
  if (errorMsg) throw new HttpError(400, errorMsg.error);

  // ✅ Check password strength
  const pwdStrength: string | null = passwordStrength(userData.password);
  if (pwdStrength) throw new HttpError(400, pwdStrength);

  try {
    await storage.prisma.$transaction(async (tx) => {
      // Create hotel and default settings.
      hotelData.endDate = new Date(hotelData.endDate as any);
      const hotel = await tx.hotel.create({ data: hotelData });

      await tx.hotelSetting.create({
        data: {
          hotelId: hotel.id,
          category: "preference",
          value: JSON.stringify({
            vatRate: 7.5,
            serviceCharge: 10,
            shortTimeAmount: 5000,
            lateCheckoutAmount: 5000,
            chat: true,
            loan: true,
            leave: true,
            currency: "NGN",
            offlineMode: true,
            shortTimeDuration: 2,
            lateCheckoutDuration: 2,
          }),
        },
      });

      // Create Admin user and default settings.
      userData.password = await hashPassword(userData.password);

      // Encrypt sensitive fields
      const fieldsToEncrypt: (keyof User)[] = getEncryptedFields("user");
      const encryptedData: Record<string, any> = { ...userData };

      for (const field of fieldsToEncrypt) {
        const value = encryptedData[field];
        if (typeof value === "string" && value.trim() !== "") {
          encryptedData[field] = encrypt(value) as any;
        }
      }

      const user = await tx.user.create({
        data: {
          ...(encryptedData as User),
          hotelId: hotel.id,
          payroll: Prisma.JsonNull
        },
      });

      // Assign default Permissions & Settings.
      await createDefaultPermissions(user.id, "admin", tx);
      await createDefaultUserSettings(user.id, tx);

    });
  } catch (error: any) {
    handlePrismaError(error);
    throw error;
  }
};


export async function hotelSettingService(
  hotelId: string, category: SettingCategory, data: Record<string, any>
) {

  // ✅ 1. Ensure hotel exists
  const hotel = await storage.prisma.hotel.findUnique({
    where: { id: hotelId },
  });

  if (!hotel) {
    throw new HttpError(404, "Hotel not found.");
  }

  // ✅ 2. Handle `information` category separately (updates main Hotel table)
  if (category === "information") {
    const updatedHotel = await storage.prisma.hotel.update({
      where: { id: hotelId },
      data: {
        name: data.businessName,
        //type: data.businessType,
        email: data.email,
        altPhone: data.altPhone,
        phone: data.phone,
        address: data.address,
        website: data.website,
        imagePath: data.logoUrl,
      },
    });

    return {
      success: true,
      message: "Hotel information updated successfully.",
      data: updatedHotel,
    };
  }

  // ✅ 3. All other categories go into `HotelSetting`
  const value = JSON.stringify(data);

  const setting = await storage.prisma.hotelSetting.upsert({
    where: {
      category_hotelId: {
        category,
        hotelId,
      },
    },
    update: { value },
    create: {
      category,
      //name: `${category} settings`,
      value,
      hotelId,
    },
  });

  return {
    success: true,
    message: `${category} settings saved successfully.`,
    data: setting,
  };
}

export async function getHotelSettingService(hotelId: string) {
  // Fetch hotel basic info
  const hotel = await storage.prisma.hotel.findUnique({
    where: { id: hotelId },
    select: {
      name: true,
      website: true,
      email: true,
      phone: true,
      altPhone: true,
      address: true,
      imagePath: true,
      isActive: true,
      endDate: true,
    },
  });

  if (!hotel) {
    throw new HttpError(404, "Hotel not found");
  }

  // ✅ 2. Fetch all other settings
  const settings = await storage.prisma.hotelSetting.findMany({
    where: { hotelId },
  });

  // ✅ 3. Convert settings array to structured object
  const data: Record<string, any> = {
    information: {
      businessName: hotel.name,
      website: hotel.website,
      email: hotel.email,
      phone: hotel.phone,
      altPhone: hotel.altPhone,
      address: hotel.address,
      logo: hotel.imagePath,
    },
    preference: {},
    subscription: {
      status: hotel.isActive ? "Active" : "Subscription Expired",
      renewalDate: hotel.endDate
    },
    print: {},
    //notification: {},
  };

  for (const s of settings) {
    const sectionData = JSON.parse(s.value);
    switch (s.category) {
      case SettingCategory.preference:
        Object.assign(data.preference, sectionData);
        break;
      case SettingCategory.subscription:
        Object.assign(data.subscription, sectionData);
        break;
      case SettingCategory.print:
        Object.assign(data.print, sectionData);
        break;
    }
  }

  return { success: true, data };
}


export async function getHotelService(subdomain: string) {
  // Fetch hotel basic info
  const hotel = await storage.prisma.hotel.findUnique({
    where: { subdomain },
    select: {
      id: true,
      name: true,
      website: true,
      email: true,
      phone: true,
      altPhone: true,
      address: true,
      imagePath: true,
      isActive: true,
      endDate: true,
    },
  });

  if (!hotel) {
    throw new HttpError(404, "Hotel not found");
  }

  return { success: true, data: hotel };
}


export async function upsertHotelAdminPermissionService(permission: Permission) {
  // Fetch only relevant users
  const users = await storage.prisma.user.findMany({
    where: {
      role: { in: ["superAdmin", "admin", "staff"] },
    },
  });


  // console.log(users)
  // Use a transaction for atomic updates
  return await storage.prisma.$transaction(
    users.map((user) =>
      storage.prisma.permission.upsert({
        where: { userId_name: { userId: user.id, name: permission.name } },
        update: { value: permission.value },
        create: {
          userId: user.id,
          name: permission.name,
          value: true, // match update value
          type: permission.type,
        },
      })
    )
  );
}


export const guestBookRoomService = async (
  subdomain: string,
  data: any,
) => {

  const {
    guestData, roomsData,
    bookedRoomData, billData,
  } = data;

  const hotel = await storage.prisma.hotel.findFirstOrThrow({
    where: { subdomain },
  });


  if (!hotel) throw new HttpError(404, `Hotel with "${subdomain}" not found.`);
  const hotelId = hotel.id;

  const mappedRooms = await Promise.all(
    roomsData.map(async (r: { name: string; quantity: number }) => {
      const rooms = await storage.prisma.room.findMany({
        where: { hotelId, name: r.name },
        take: r.quantity,
        select: {
          id: true,
          name: true,
          cashPrice: true,
        },
      });

      if (rooms.length !== r.quantity) {
        const roomName = rooms[0]?.name || r.name;

        const errMsg = `Some "${roomName}" rooms have already been taken. ` +
          `Requested ${r.quantity}, but only ${rooms.length} are available now.`;

        throw new HttpError(422, errMsg);
      }

      return rooms;
    })
  );

  // Flatten array of arrays
  const rooms = mappedRooms.flat();

  const guest = await getCustomer({
    hotelId,
    ...guestData,
  });

  if (!guest) {
    throw new HttpError(404, "Customer Not Found.");
  }

  return await storage.prisma.$transaction(
    async (tx) => {
      // ✅ Upsert Bill
      const bill = await tx.bill.upsert({
        where: { id: billData.id },
        update: {},
        create: {
          ...sanitizeInput(billData),
          customerId: guest.id,
          hotelId,
        },
      });

      const initBookingData = (
        terminal: Terminal, refNo: string
      ) => {
        return {
          hotelId,
          terminal,
          refNo,
          billId: bill?.id,
          customerId: guest?.id,
        }
      };

      // ✅ Create booking for two terminals
      const bookingT1 = await tx.booking.create({
        data: initBookingData("t1", uuidv4()),
      });

      const bookingT2 = await tx.booking.create({
        data: initBookingData("t2", uuidv4()),
      });

      for (const rm of rooms) {
        const isT1 = ["standard", "deluxe"].includes(rm.name.toLowerCase());
        const bookingId = isT1 ? bookingT1.id : bookingT2.id;

        await tx.bookedRoom.create({
          data: {
            ...sanitizeInput(bookedRoomData) as BookedRoom,
            terminal: isT1 ? "t1" : "t2",
            hotelId,
            bookingId,
            roomId: rm.id,
            amount: rm.cashPrice * (bookedRoomData.nights || 1),
          },
        });
      }

      // 🔥 FETCH created booked rooms
      const getBookedRooms = async (bookingId: string) => {
        return await tx.bookedRoom.findMany({
          where: {
            bookingId: bookingId,
            hotelId,
          },
          include: {
            room: {
              select: {
                id: true,
                number: true,
                cashPrice: true,
                name: true,
              },
            },
          },
        });
      };

      return {
        hotel: {
          website: hotel.website,
          name: hotel.name,
          phone: hotel.phone,
          email: hotel.email,
          subdomain: hotel.subdomain
        },
        billId: bill.id,
        guest: guestData,
        bookings: [{
          booking: bookingT1,
          bookedRooms: await getBookedRooms(bookingT1.id)
        }, {
          booking: bookingT2,
          bookedRooms: await getBookedRooms(bookingT2.id)
        }]
      };

    });
};