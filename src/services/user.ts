import { User, Permission, Hotel, Roster } from "@prisma/client";
import HttpError from "../errors/http-error";
import storage from "../db/storage";
import { hashPassword, generatePassword } from "../utils/password";
import { handlePrismaError } from "../utils/prisma-error";
import { encrypt, decryptObject, getEncryptedFields } from "../utils/encryption";
import { createDefaultPermissions, baseUrl, createDefaultUserSettings } from '../utils/helper-function';
import { zohoSendEmail, readHtmlTemplate } from '../utils/email';
import { generateJwtToken, } from '../utils/token';
import type { PayrollItems } from "../types/user";
import { NO_REPLY_MAIL } from "../constants";
import { formatDate } from "../utils/date";
import { capitalizeFirst, formatNaira } from "../utils/string";


const userConflict = async (userName: string, email: string, userId: string, hotelId: string) => {
  const model = storage.prisma.user;
  const userByName: User | null = (
    await storage.findOne<User>(model, {
      userName, hotelId, id: { not: userId },
    })
  );
  const userByEmail: User | null = (
    await storage.findOne<User>(model, {
      email, hotelId, id: { not: userId, },
    })
  );

  if (userByName && userByEmail) {
    return {
      status: "conflict",
      field: "userName & email",
      message: "A staff member with this username and email already exists in your hotel."
    };
  }

  if (userByName) {
    return {
      status: "conflict",
      field: "userName",
      message: "A staff member with this username already exists in your hotel."
    };
  }

  if (userByEmail) {
    return {
      status: "conflict",
      field: "email",
      message: "A staff member with this email already exists in your hotel."
    };
  }

  return {
    status: "ok",
    message: "No conflicts found. You can proceed with creating this staff."
  };
};




/**
 * Assign Staff Id.
 */
export async function asignStaffId(staffId: string, staffEmail: string) {
  try {

    const userModel = storage.prisma.user;
    const user = await storage.findOne(userModel, { email: staffEmail });
    if (!user) throw new HttpError(404, "User Not Found")

    return await storage.update<User>(
      userModel,
      { email: staffEmail },
      { staffId }
    );
  } catch (error: any) {
    handlePrismaError(error);
    throw error;
  }
}


/**
 * Create a new user under an existing hotel
 */
export async function createUserService(hotelId: string, userData: User) {
  try {

    // Check for conflict in userName or userEmail
    const conflict = await userConflict(
      userData.userName as string,
      userData.email as string,
      userData.id as string,
      hotelId
    );
    if (conflict.status === "conflict") throw new HttpError(409, conflict.message);

    const password = generatePassword(8);
    userData.password = await hashPassword(password);

    // ✅ Encrypt sensitive fields
    const fieldsToEncrypt: (keyof User)[] = getEncryptedFields("user");
    const encryptedData: Record<string, any> = { ...userData };

    for (const field of fieldsToEncrypt) {
      const value = encryptedData[field];
      if (typeof value === "string" && value.trim() !== "") {
        encryptedData[field] = encrypt(value);
      }
    }

    // get hotelId if is self register user
    let foundHotelId = "";
    if (!hotelId && encryptedData.subdomain) {
      const subdomain = encryptedData.subdomain;
      const hotel = await storage.findOne<Hotel>(storage.prisma.hotel, { subdomain });
      if (!hotel) throw new HttpError(404, "Hotel not found.");
      foundHotelId = hotel.id;
    }

    // Create user in DB
    return await storage.prisma.$transaction(async (tx) => {
      const user = await storage.prisma.user.create({
        data: {
          id: encryptedData.id,
          // staffId: encryptedData.staffId,
          hotelId: hotelId ?? foundHotelId,
          firstName: encryptedData.firstName,
          middleName: encryptedData.middleName,
          lastName: encryptedData.lastName,
          email: encryptedData.email,
          userName: encryptedData.userName,
          role: encryptedData.role,
          phone: encryptedData.phone,
          gender: encryptedData.gender,
          address: encryptedData.address,
          state: encryptedData.state,
          nationality: encryptedData.nationality,
          bank: encryptedData.bank,
          accountNo: encryptedData.accountNo,
          salary: parseFloat(encryptedData.salary),
          startDate: encryptedData.startDate,
          portfolio:
            encryptedData?.portfolio?.toLowerCase()?.trim(),
          nokName: encryptedData.nokName,
          nokRelation: encryptedData.nokRelation,
          nokPhone: encryptedData.nokPhone,
          nokEmail: encryptedData.nokEmail,
          nokAddress: encryptedData.nokAddress,
          password: encryptedData.password,
          leaveQuota: encryptedData.leaveQuota
        },
      });

      await createDefaultPermissions(user.id, user.role as "admin" | "staff", tx);
      await createDefaultUserSettings(user.id, tx);

      return {
        statusCode: 200,
        message: "User successfully created.",
        data: {
          firstName: user.firstName,
          lastName: user.lastName,
          userName: user.userName,
          email: user.email, password
        }
      }
    });
  } catch (error: any) {
    handlePrismaError(error);
    throw error;
  }
}


/**
 * Update an existing user
 */
export async function updateUserService(userId: string, hotelId: string, updateData: Partial<User>) {
  try {
    const dataToUpdate: Record<string, any> = { ...updateData };

    // ✅ Hash password if provided
    if (dataToUpdate.password) {
      dataToUpdate.password = await hashPassword(dataToUpdate.password);
    }
    const conflict = await userConflict(
      updateData.userName as string, updateData.email as string, userId, hotelId
    );
    if (conflict.status === "conflict") throw new HttpError(409, conflict.message);

    const user = await storage.findOne(storage.prisma.user, { id: userId });
    if (!user) throw new HttpError(404, "User not found.");

    // ✅ Encrypt sensitive fields if present
    const fieldsToEncrypt: (keyof User)[] = getEncryptedFields("user");
    for (const field of fieldsToEncrypt) {
      const value = dataToUpdate[field];
      if (typeof value === "string" && value.trim() !== "") {
        dataToUpdate[field] = encrypt(value);
      }
    }

    if (dataToUpdate.subdomain) delete dataToUpdate.subdomain;
    // ✅ Update user in DB
    const updatedUser = await storage.prisma.user.updateMany({
      where: { id: userId, hotelId },
      data: {
        ...dataToUpdate,
        leaveQuota: parseInt(dataToUpdate.leaveQuota),
      }
    });

    return updatedUser;
  } catch (error: any) {
    handlePrismaError(error);
    throw error;
  }
}


/**
 * Activate or De-activate a existing user
 */
export async function activateDeactivateService(
  userId: string, hotelId: string, isDelete: boolean
) {
  try {
    const user = storage.findOne(storage.prisma.user, { id: userId, hotelId });
    if (!user) throw new HttpError(404, "User not found.");
    await storage.update<User>(
      storage.prisma.user,
      { id: userId, hotelId },
      {
        isDelete,
        ...isDelete
          ? { isActive: false } : {},
      }
    );
  } catch (error: any) {
    throw error;
  }
}

/**
 * Delete an existing user
 */
export async function deleteUserService(
  userId: string, hotelId: string,
) {
  try {
    const user = await storage.findOne(storage.prisma.user, { id: userId, hotelId });
    if (!user) throw new HttpError(404, "User not found.");
    await storage.delete<User>(
      storage.prisma.user, { id: userId, hotelId },
    );
  } catch (error: any) {
    throw error;
  }
}


/**
 * Fetch all user of an hotel.
 */
export async function fetchUserService(hotelId: string) {
  const allUser = await storage.prisma.user.findMany({
    where: {
      hotelId,
      role: { not: "superAdmin" },
      // OR: [
      //   { role: "staff", },
      //   { role: "admin" },
      //   { role: "superAdmin" },
      // ],
    },
    orderBy: {
      firstName: "asc",
    },
    include: {
      permissions: true,
    },

  });

  const encrptFields = getEncryptedFields("user");
  const decrptUsers: User[] = [];
  for (const user of allUser) {
    decrptUsers.push(decryptObject(user, encrptFields));
  }
  return decrptUsers;
}


export const sendEmailService = async (
  hotelId: string, email: string, type: string, extraData?: any
) => {

  const appPassword = process.env.ZOHO_MAIL_PASSWORD as string;

  if (!appPassword) {
    throw new HttpError(500, 'Please set the ZOHO_MAIL_PASSWORD environment variable.');
  }

  const hotel = await storage.prisma.hotel.findUnique({ where: { id: hotelId } });

  if (hotel) {

    const data = { fileName: "", userName: "", extra: {}, subject: "" };
    const hotelName = hotel.name;
    const subdomain = hotel.subdomain;
    const user = await storage.findOne<User>(storage.prisma.user, { email });

    let payslipFileContent = "";
    if (type === "invite") {

      // Generate JWT token with 5hours expiry
      const expiryTime = '5hr';
      const token = generateJwtToken({ userId: "newUser" }, expiryTime);
      const inviteLink = (
        `${baseUrl(subdomain)}/invite/verify?token=${token}`
      );

      data.extra = { inviteLink };
      data.fileName = "staff-invite.html";
      data.userName = "there";
      data.subject = `You’re Invited to Join ${hotelName} Staff Portal`;
    } else if (type === "loginDetails") {
      const loginLink = `${baseUrl(subdomain)}/login`;

      data.userName = user?.userName ?? "there";
      data.fileName = "login-details.html";
      data.subject = `${hotelName} Staff Account Details`;
      data.extra = { email, tempPassword: extraData.tempPassword, loginLink };
    } else if (type === "birthday") {
      data.fileName = "birthday-mail.html";
      data.userName = `${user?.firstName} ${user?.lastName}`;
      const surpriseLink =
        `${baseUrl(subdomain)}/celebration` +
        `?staffName=${encodeURIComponent(user?.firstName ?? "")}` +
        `&hotelName=${encodeURIComponent(hotelName ?? "")}`;

      data.extra = { surpriseLink }
      data.subject = `Happy Birthday, ${user?.firstName}! 🎉 – From ${hotelName}`;

    } else if (type === "guestLink") {

      const guestName = capitalizeFirst(extraData.guestName);
      data.fileName = "guest-portal.html";
      const guestLink =
        `${baseUrl(subdomain)}/guests/dashboard?` +
        `?roomNumber=${encodeURIComponent(extraData.number)}` +
        `&passkey=${encodeURIComponent(extraData.passKey)}`;

      data.extra = {
        guestLink,
        passKey: extraData.passKey,
        roomNumber: extraData.number,
        guestName: guestName,
      }
      data.subject = `Welcome to ${hotelName} – Access Your Guest Portal`;

    } else if (type === "paySlip") {
      const currentMonth = new Date().toLocaleString("default", { month: "long", year: "numeric" })
      const user = await storage.findOne<User>(storage.prisma.user, { email });
      const name = user?.firstName + " " + user?.lastName;

      const payroll = user?.payroll as PayrollItems;

      // console.log(user?.payroll);
      const deductions = Object.entries(payroll?.deductions ?? {});
      const earnings = Object.entries(payroll?.earnings ?? { "basic salary": user?.salary ?? 0 });

      const calculateTotal = (pl: any) => {
        const total = pl.reduce(
          (sum: number, p: Record<string, number>) => sum + p[1], 0
        );
        return total;
      }

      const payRollList = (pl: any) => {
        return pl.map((e: any) => `
                      <tr class="border-b border-gray-200">
                      <td class="px-3 py-2 capitalize">${capitalizeFirst(e[0])}</td>
                      <td class="px-3 py-2 font-semibold">₦${formatNaira(e[1])}</td>
                      </tr>
                      `).join("");
      }

      const totalDeductions = calculateTotal(deductions);
      const totalEarnings = calculateTotal(earnings);

      data.userName = user?.userName ?? "there";
      // data.fileName = "payslip-cover-msg.html";
      data.fileName = "payslip.html";
      data.subject = `${currentMonth} Salary Statement – ${hotelName}`;
      data.extra = {
        email, employeeName: name,
        // employeeId: user?.staffId ?? "",
        totalDeductions: formatNaira(totalDeductions),
        totalEarnings: formatNaira(totalEarnings),
        earningsRows: payRollList(earnings),
        payslipMonth: currentMonth,
        companyName: hotel.name,
        netPay: formatNaira(totalEarnings - totalDeductions),
      };

      payslipFileContent = readHtmlTemplate("payslip.html", {
        employeeId: user?.staffId ?? "",
        employeeName: name,
        subdomain,
        companyName: hotel.name,
        portfolio: user?.portfolio ?? "",
        paymentDate: formatDate(new Date()),
        totalDeductions: formatNaira(totalDeductions),
        totalEarnings: formatNaira(totalEarnings),
        earningsRows: payRollList(earnings),
        payslipMonth: currentMonth,
        paymentMethod: "Bank Transfer",
        netPay: (totalEarnings - totalDeductions).toLocaleString(),
        deductionsRows: payRollList(deductions),
      });

      zohoSendEmail(
        NO_REPLY_MAIL, appPassword, email,
        data.subject,
        payslipFileContent,
        'html',
      )
      return;
    }

    const body = readHtmlTemplate(data.fileName, {
      hotelName: hotel.name,
      ...data.extra, subdomain,
      userName: data.userName,
      year: new Date().getFullYear(),
    });


    zohoSendEmail(
      NO_REPLY_MAIL, appPassword, email,
      data.subject,
      body,
      'html',
    )

  } else {
    throw new HttpError(404, "Hotel not found.");
  }
}

export async function permissionService(
  userId: string,
  hotelId: string,
  permissions: Permission[]
) {
  // Check if the user exists
  const user = await storage.prisma.user.findUnique({
    where: { id: userId, hotelId },
  });

  if (!user) {
    throw new HttpError(404, "User with given ID not found.");
  }

  // Default type mapping if not provided
  const ops = permissions.map((perm) => storage.prisma.permission.upsert({
    where: { userId_name: { userId, name: perm.name } },
    update: { value: perm.value },
    create: {
      userId,
      name: perm.name,
      value: perm.value,
      type: perm.type,
    },
  }));

  await storage.prisma.$transaction(ops);

  return { success: true, message: "Permissions updated successfully." };
}



export async function upsertSettingService(
  userId: string,
  hotelId: string,
  settings: { name: string, value: string }[]
) {
  // Check if the user exists
  const user = await storage.prisma.user.findUnique({
    where: { id: userId, hotelId },
  });

  if (!user) {
    throw new HttpError(404, "User with given ID not found.");
  }

  // Default type mapping if not provided
  const ops = settings.map((set) => storage.prisma.userSetting.upsert({
    where: { name_userId: { name: set.name, userId } },
    update: { value: set.value },
    create: {
      userId,
      name: set.name,
      value: set.value,
    },
  }));

  await storage.prisma.$transaction(ops);

  return { success: true, message: "Setting updated successfully." };
}
