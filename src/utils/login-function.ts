import { Hotel, HotelSetting, User } from "@prisma/client";
import { decryptObject, getEncryptedFields } from "./encryption";
import HttpError from '../errors/http-error';
import { DateDuration } from "../utils/date";
import storage from "../db/storage";
import { generateJwtToken } from "./token";
import { getUsedLeaveDays } from "./helper-function";

export const completeUserLogin = async (
  user: User,
  hotel: Hotel,
) => {
  // Check subscription
  const todayDate = new Date();
  const daysCount = DateDuration(todayDate, hotel.endDate);

  if (daysCount < 1 || !hotel.isActive) {
    await storage.update<Hotel>(
      storage.prisma.hotel,
      { id: hotel.id },
      { isActive: false }
    );

    throw new HttpError(402, "Subscription expired");
  }

  // Activate user
  await storage.update<User>(
    storage.prisma.user,
    {
      id: user.id,
      hotelId: hotel.id,
    },
    {
      isActive: true,
    }
  );

  // Generate JWT
  const token = generateJwtToken(
    {
      userId: user.id,
      hotelId: hotel.id,
      userRole: user.role,
    },
    "24h"
  );

  // Get leave information
  const leaveUsedDays = await getUsedLeaveDays({
    hotelId: hotel.id,
    userId: user.id,
  });

  return {
    token,
    leaveUsedDays,
  };
};


export function buildLoginResponse(
  user: User, hotel: Hotel, token: string,
  hotelSettings?: HotelSetting[], leaveUsedDays?: number
) {
  const encryptFields: (keyof User)[] = getEncryptedFields("user");
  const decryptedUser = decryptObject(user, encryptFields);


  const mappedHotelSetting: Record<string, any> = {};

  hotelSettings?.forEach(setting => {
    const parsedValue = JSON.parse(setting.value);
    if (setting.category) {
      // use the category as key
      mappedHotelSetting[setting.category] = parsedValue;
    }
  });

  return {
    success: true,
    message: "Login successful.",
    data: {
      token,
      user: {
        dob: decryptedUser.dob,
        userId: decryptedUser.id,
        staffId: decryptedUser.staffId,
        userName: decryptedUser.userName,
        gender: decryptedUser.gender,
        firstName: decryptedUser.firstName,
        middleName: decryptedUser.middleName,
        lastName: decryptedUser.lastName,
        phone: decryptedUser.phone,
        address: decryptedUser.address,
        state: decryptedUser.state,
        startDate: decryptedUser.startDate,
        salary: decryptedUser.salary,
        nationality: decryptedUser.nationality,
        nokName: decryptedUser.nokName,
        nokPhone: decryptedUser.nokPhone,
        nokEmail: decryptedUser.nokEmail,
        nokAddress: decryptedUser.nokAddress,
        nokRelation: decryptedUser.nokRelation,
        forceReset: decryptedUser.forceReset,
        portfolio: decryptedUser.portfolio,
        email: decryptedUser.email,
        leaveQuota: decryptedUser.leaveQuota,
        leaveUsedDays: leaveUsedDays,
        role: decryptedUser.role,
        permissions: (decryptedUser as any)?.permissions || [],
        settings: (decryptedUser as any)?.userSettings || [],
        payroll: (decryptedUser as any)?.payroll || [],
      },
      hotel: {
        hotelId: hotel.id,
        //logo: hotel.logo,
        email: hotel.email,
        imagePath:
          hotel.imagePath,
        name: hotel.name,
        address: hotel.address,
        phone: hotel.phone,
        altPhone: hotel.altPhone,
        website: hotel.website,
        ...mappedHotelSetting,
      },
    },
  };
}
