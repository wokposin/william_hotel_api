import fs from 'fs';
import path from 'path';
import { PrismaClient, Prisma, User } from "@prisma/client";
import { hashPassword } from "../../../src/utils/password";
import { createDefaultPermissions } from "../../../src/utils/helper-function";
import { encrypt, getEncryptedFields } from "../../../src/utils/encryption";

const prisma = new PrismaClient();

async function main() {
  // ✅ Read users.json dynamically
  const filePath = path.join(__dirname, 'users.json');
  if (!fs.existsSync(filePath)) {
    console.error("users.json not found! Please place it in the same folder as this script.");
    return;
  }

  const fileContent = fs.readFileSync(filePath, 'utf-8');
  const usersData = JSON.parse(fileContent);

  // ✅ Fetch hotel by subdomain
  const subdomain = "app"; // adjust if needed
  const hotel = await prisma.hotel.findFirst({ where: { subdomain } });
  if (!hotel) {
    console.error(`No hotel found with subdomain: ${subdomain}. Please create a hotel first.`);
    return;
  }

  console.log(`Seeding users for hotel: ${hotel.name}`);

  const fieldsToEncrypt: (keyof User)[] = getEncryptedFields("user");

  for (const user of usersData) {
    try {
      // ✅ Hash password
      const hashedPassword = await hashPassword(user.password || "12345");

      // ✅ Prepare encrypted fields
      const encryptedData: Record<string, any> = { ...user, password: hashedPassword, hotelId: hotel.id };

      for (const field of fieldsToEncrypt) {
        const value = encryptedData[field];
        if (typeof value === "string" && value.trim() !== "") {
          encryptedData[field] = encrypt(value) as any;
        }
      }

      function parseDateSafe(dateStr: string | undefined | null): Date | null {
	        if (!dateStr) return null;
		  const d = new Date(dateStr);
		    return isNaN(d.getTime()) ? null : d;
      }


      // ✅ Create user
      const createdUser = await prisma.user.create({
        data: {
          ...encryptedData as User,
	  createdAt: new Date(encryptedData.createdAt),
	  updatedAt: new Date(encryptedData.updatedAt),
	   dob: parseDateSafe(encryptedData.dob),
	  startDate: new Date(encryptedData.startDate),
          payroll: Prisma.JsonNull,
        },
      });

      // ✅ Assign default permissions if role is staff/admin
      if (user.role === "staff" || user.role === "admin") {
        await createDefaultPermissions(createdUser.id, user.role, prisma);
      }

      console.log(`✅ Created user: ${user.firstName} ${user.lastName}`);
    } catch (err) {
      console.error(`❌ Error creating user ${user.firstName} ${user.lastName}:`, err);
    }
  }
}

main()
  .catch((e) => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });

