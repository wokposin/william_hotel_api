import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function main() {
  const filePath = path.join(__dirname, 'vendors.json');
  const fileContent = fs.readFileSync(filePath, 'utf-8');
  const vendorsData = JSON.parse(fileContent);

  console.log('Vendors to seed:', vendorsData.length);

  // Fetch hotel by subdomain
  const subdomain = "app";
  const hotel = await prisma.hotel.findFirst({ where: { subdomain } });
  if (!hotel) {
    console.error(`No hotel found with subdomain: ${subdomain}`);
    return;
  }

  console.log(`Seeding vendors for hotel: ${hotel.name}`);

  // Transaction
  await prisma.$transaction(async (tx) => {
    for (const vd of vendorsData) {
      await tx.vendor.create({
        data: {
          name: vd.name,
          phone: vd.number,
          service: vd.portfolio,
          hotelId: hotel.id,
        },
      });
    }
  });

  console.log('✅ Vendors seeded successfully.');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });