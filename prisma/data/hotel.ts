import { User, Prisma, PrismaClient } from "@prisma/client";
import { v4 as uuidv4 } from "uuid";
import { hashPassword } from "../../src/utils/password";
import { Gender, Role } from "@prisma/client";
import { createDefaultPermissions } from '../../src/utils/helper-function';
import { encrypt, getEncryptedFields } from "../../src/utils/encryption";


const prisma = new PrismaClient();

async function main() {
  const hotelId = uuidv4();

  const hotelData = {
    id: hotelId,
    name: "Williams Court Hotel & Suites",
    address: "1, David Akinpelu Street, Ifelodun-Ilupeju Estate, Camp, Odeda LGA, Abeokuta, Ogun State.",
    phone: "+234 901 837 4127",
    //altPhone: "",
    email: "info@williamscourthotel.com",
    subdomain: "app",
    isActive: true,
    endDate: new Date("2050-12-30"),
  };

  // hash password
  const password = "12345aA@";
  const hashedPassword = await hashPassword(password);

  const adminData = {
    id: uuidv4(),
    hotelId,
    password: hashedPassword,
    userName: "david",
    firstName: "David",
    lastName: "Akinpelu",
    role: "superAdmin" as Role,
    portfolio: "CEO",
    email: "info@williamscourthotel.com",
    gender: "male" as Gender,
    phone: "08032350435",
    forceReset: false,
  };


  // Encrypt sensitive fields
  const fieldsToEncrypt: (keyof User)[] = getEncryptedFields("user");
  const encryptedData: Record<string, any> = { ...adminData };

  for (const field of fieldsToEncrypt) {
    const value = encryptedData[field];
    if (typeof value === "string" && value.trim() !== "") {
      encryptedData[field] = encrypt(value) as any;
    }
  }

  try {
    // ✅ Create hotel with super admin in one transaction
    const created = await prisma.$transaction(async (tx) => {
      const hotel = await tx.hotel.create({
        data: hotelData,
      });

      const admin = await tx.user.create({
        data: {
	 ...encryptedData as User,
	  payroll: Prisma.JsonNull,
	}
      });

      // Assign default permissions
      await createDefaultPermissions(admin.id, "admin", tx);

      return { hotel, admin };
    });

    console.log("✅ Hotel and Super Admin created successfully!");
    console.log("Hotel:", created.hotel.name);
    console.log("Admin:", `${created.admin.firstName} ${created.admin.lastName}`);
  } catch (err) {
    console.error("❌ Error creating hotel and admin:", err);
  } finally {
    await prisma.$disconnect();
  }
}

main();

