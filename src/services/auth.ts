import type { LoginInterface } from '../types/login-types';
import { Hotel, User, HotelSetting } from "@prisma/client";
import storage from '../db/storage';
import { hashPassword, checkPassword, } from '../utils/password';
import { generateNumericToken, generateJwtToken, verifyJwtToken } from '../utils/token';
import { badRequest } from '../utils/validation';
import HttpError from '../errors/http-error';
import { DateDuration } from '../utils/date';
import { isValidEmail } from '../utils/validation';
import { zohoSendEmail, readHtmlTemplate } from '../utils/email';
import { NO_REPLY_MAIL } from "../constants";
import { baseUrl, getUsedLeaveDays } from '../utils/helper-function';
import { buildLoginResponse, completeUserLogin } from '../utils/login-function';


export const loginService = async (
  data: { identifier: string, password: string, subdomain: string }
): Promise<LoginInterface> => {

  // Check for missing fields.
  const requiredField: string[] = ['password', 'identifier', 'subdomain']
  const errorMsg: { error: string } | null = badRequest(data, requiredField);
  if (errorMsg) throw new HttpError(400, errorMsg.error);

  const { password, identifier, subdomain } = data;

  // Find hotel
  const hotel = await storage.prisma.hotel.findUnique({
    where: { subdomain },
    include: { hotelSettings: true },
  });

  if (!hotel) throw new HttpError(404, 'Hotel Not Found.');

  const hotelId = hotel.id;

  // Find user by identifier (email or userName)..
  const user = await storage.prisma.user.findFirst({
    where: isValidEmail(identifier)
      ? { email: identifier, hotelId, isDelete: false }
      : { userName: identifier, hotelId, isDelete: false },
    include: {
      permissions: {
        select: {
          name: true,
          type: true,
          value: true,
        },
      },
      userSettings: {
        select: {
          name: true,
          value: true,
        },
      },
    },
  });


  if (!user) throw new HttpError(401, 'Invalid Login Credentials.');

  // Verify password
  const isValidPassword: boolean = await checkPassword(password, user.password);
  if (!isValidPassword) throw new HttpError(401, 'Invalid Login Credentials.');


  // // Check if subscription is expired.
  // const todayDate = new Date();
  // const daysCount: number = DateDuration(todayDate, hotel.endDate)
  // if (daysCount < 1 || !hotel.isActive) {
  //   await storage.update<Hotel>(storage.prisma.hotel, { id: hotel.id }, { isActive: false });
  //   throw new HttpError(402, "Subscription expired");
  // }
  
  // await storage.update<User>(
  //   storage.prisma.user,
  //   { hotelId: hotel.id, id: user.id },
  //   { isActive: true },
  // );

  // // Generate JWT token
  // const expiryTime: string = '24h';
  // const token: string = generateJwtToken({
  //   userId: user.id, hotelId: hotel.id, userRole: user.role
  // }, expiryTime);

  // const leaveUsedDays = await getUsedLeaveDays({
  //   hotelId,
  //   userId: user.id,
  // });

  
  const { token, leaveUsedDays } = await completeUserLogin(user, hotel);

  const response = buildLoginResponse(
    user, hotel, token, hotel?.hotelSettings, leaveUsedDays
  );

  return response;
}

export const changePasswordService = async (
  userId: string,
  hotelId: string,
  newPassword: string
) => {
  const model = storage.prisma.user;

  const user: User | null = await storage.findOne<User>(model, { id: userId, hotelId });
  if (!user) throw new HttpError(404, "User not found.");

  try {
    const password = await hashPassword(newPassword);

    await storage.update<User>(
      model, { id: userId, hotelId }, { password, forceReset: false }
    );
  } catch (err: any) {
    throw err;
  }
};


/**
 * Sends a password reset link to a user's email.
 *
 * This function verifies that the user exists, generates a time-limited JWT token,
 * constructs a reset URL based on the user’s hotel subdomain, and sends the link via email.
 *
 * @param {string} email - The user's registered email address.
 * @returns {Promise<{ resetLink: string }>} - The generated reset link, or "No Link" if user not found.
 * @throws {HttpError} - Throws if required environment variables are missing.
 */
export const sendResetLinkService = async (email: string): Promise<{ resetLink: string }> => {
  const appPassword = process.env.ZOHO_MAIL_PASSWORD as string;

  if (!appPassword) {
    throw new HttpError(500, 'Please set the ZOHO_MAIL_PASSWORD environment variable.');
  }

  /*
  const hotel = await storage.prisma.hotel.findFirst({
    where: { subdomain },
    select: { id: true }.
  });*/

  // Find the user by email and include associated hotel info
  const user = await storage.prisma.user.findFirst({
    where: { email, },
    include: {
      hotel: {
        select: {
          id: true,
          subdomain: true,
          name: true,
        },
      },
    },
  });

  // If user is not found, return an empty reset link
  if (!user) {
    return { resetLink: 'No Link' };
  }

  const { hotel } = user;

  // Generate JWT token with 30-minute expiry
  const expiryTime = '30min';
  const token = generateJwtToken({
    userId: user.id,
    hotelId: hotel.id,
    userRole: user.role,
  }, expiryTime);

  // Construct password reset link
  const resetLink = (
    `${baseUrl(hotel.subdomain)}/reset-password/verify?token=${token}`
  );

  const body = readHtmlTemplate("password-reset.html", {
    subdomain: hotel.subdomain,
    year: new Date().getFullYear(),
    userName: user.userName ?? "there",
    hotelName: hotel.name, resetLink,
  });

  const subject = `Password Reset Request for ${hotel.name} Portal`;
  // Send reset email
  if (user) {
    zohoSendEmail(NO_REPLY_MAIL, appPassword, user.email, subject, body, 'html');
  }

  return { resetLink };
};


export const verifyTokenService = async (token: string) => {
  if (!token) throw new HttpError(400, "Missing token.");

  // 🔹 Verify token using the shared utility
  const decoded = verifyJwtToken<{ userId: string }>(token);

  if (!decoded || !decoded.userId) {
    throw new HttpError(401, "Invalid or expired token.");
  }

  const { userId } = decoded;

  // 🔹 Check if user exists
  const user = await storage.prisma.user.findUnique({
    where: { id: userId },
    //select: { id: true, email: true, role: true },
    include: {
      permissions: {
        select: {
          name: true,
          type: true,
          value: true,
        },
      },
      hotel: true,
    },
  });

  if (user) {

    // 🔹 Set forceReset = true
    const updatedUser = await storage.prisma.user.update({
      where: { id: userId },
      data: { forceReset: true },
    });

    const hotelId = user?.hotel?.id;
    // Generate JWT token
    const expiryTime: string = '24h';
    const refreshToken: string = generateJwtToken({
      userId, hotelId, userRole: user.role
    }, expiryTime);

    // Find hotel
    const hotel = await storage.prisma.hotel.findUnique({
      where: { id: hotelId },
      include: { hotelSettings: true },
    });

    user.forceReset = true;
    const response = buildLoginResponse(user, user.hotel, refreshToken, hotel?.hotelSettings);
    return response;
  }

  return {
    success: true,
    message: "Verification Successfull.",
    data: { token }
  };
};


export const verifySubdomainService = async (
  businessType: string,
  subdomain: string
) => {
  const businessModelMap: Record<string, any> = {
    hotel: storage.prisma.hotel,
    //supermarket: storage.prisma.supermarket,
    //pharmacy: storage.prisma.pharmacy,
  };

  const businessModel = businessModelMap[businessType];
  if (!businessModel) throw new HttpError(404, "Business model not found.");

  const business = await businessModel.findUnique({ where: { subdomain } });
  if (!business) {
    throw new HttpError(
      404, `Business with subdomain "${subdomain}" was not found.`
    );
  }

  return { success: true, message: "Subdomain verified successfully." };
};



export const logoutService = async (userId: string, hotelId: string) => {
  try {
    const model = storage.prisma.user;
    await storage.update<User>(model, { id: userId, hotelId }, { isActive: false });
  } catch (err: any) {
    throw err;
  }
};