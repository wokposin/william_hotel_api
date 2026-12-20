import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function main() {
  // ✅ Read laundries.json dynamically
  const filePath = path.join(__dirname, 'laundries.json');
  const fileContent = fs.readFileSync(filePath, 'utf-8');
  const laundriesData = JSON.parse(fileContent);

  // ✅ Fetch the hotel by subdomain
  const subdomain = 'app';
  const hotel = await prisma.hotel.findFirst({ where: { subdomain } });
  if (!hotel) {
    console.error(
      `No hotel found with subdomain "${subdomain}". Please create a hotel first.`
    );
    return;
  }

  console.log(`Seeding laundries for hotel: ${hotel.name}`);

  // ✅ Run everything in a transaction
  await prisma.$transaction(async (tx) => {
    for (const categoryData of laundriesData) {
      console.log(`Adding ${categoryData.items.length} items under category: ${categoryData.category}`);

      // ✅ Upsert each laundry category (avoid duplicates)
      const category = await tx.laundryCategory.upsert({
        where: {
          hotelId_name: {
            hotelId: hotel.id,
            name: categoryData.category,
          },
        },
        update: {}, // no updates needed
        create: {
          name: categoryData.category,
          hotelId: hotel.id,
        },
      });

      // ✅ Prepare all laundry items for bulk creation
      const laundryItems = categoryData.items.map((laundry: any) => ({
        name: laundry.name,
        cashPrice: laundry.price,
        hotelId: hotel.id,
        laundryCategoryId: category.id,
      }));

      // ✅ Bulk insert all laundries under this category
      await tx.laundry.createMany({
        data: laundryItems,
        skipDuplicates: true, // prevent duplicate name crash
      });
    }
  });

  console.log('✅ Laundries and categories seeded successfully.');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding laundries:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

