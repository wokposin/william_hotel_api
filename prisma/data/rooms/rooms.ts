import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

async function main() {
  // Build path to rooms.json
  const filePath = path.join(__dirname, "rooms.json");

  // Read file
  const fileData = fs.readFileSync(filePath, "utf-8");
  const roomsData = JSON.parse(fileData);

  // ✅ Fetch hotel by subdomain
  const subdomain = "app";
  const hotel = await prisma.hotel.findFirst({ where: { subdomain } });
  if (!hotel) {
    console.error(`❌ No hotel found with subdomain: ${subdomain}. Please create ahotel first.`);
    return;
  }
  console.log(`Seeding rooms: ${hotel.name}`);

  // Seed rooms
  for (const rm of roomsData) {
      await prisma.room.create({
        data: {
          name: rm.name,
          cashPrice: rm.cashPrice,
          hotelId: hotel.id,
          number: rm.number,
	  terminal: rm.terminal,
        },
      });
    }

  console.log("✅ Rooms seeded successfully from rooms.json");
}

main()
.catch((e) => {
  console.error(e);
  process.exit(1);
})
.finally(async () => {
  await prisma.$disconnect();
});

