import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function main() {
  // ✅ Read foods.json dynamically
  const filePath = path.join(__dirname, 'foods.json');
  const fileContent = fs.readFileSync(filePath, 'utf-8');
  const foodsData = JSON.parse(fileContent);

  // ✅ Fetch hotel by subdomain
  const subdomain = "app";
  const hotel = await prisma.hotel.findFirst({ where: { subdomain } });
  if (!hotel) {
    console.error(`❌ No hotel found with subdomain: ${subdomain}. Please create a hotel first.`);
    return;
  }

  console.log(`🍽️ Seeding foods dsr hotel: ${hotel.name}`);

  // ✅ Wrap inside transaction
  await prisma.$transaction(async (tx) => {
    for (const categoryData of foodsData) {
      console.log(`Adding ${categoryData.foods.length} items under category: ${categoryData.category}`);

      // Check if category already exists
      let category = await tx.foodCategory.findFirst({
        where: { name: categoryData.category, hotelId: hotel.id },
      });

      if (!category) {
        category = await tx.foodCategory.create({
          data: {
            name: categoryData.category,
            hotelId: hotel.id,
	    terminal: "t1",
          },
        });
      }

      // Insert all foods for this category
      for (const food of categoryData.foods) {
        await tx.food.create({
          data: {
            name: food.name,
            cashPrice: food.price,
            description: food.description || null,
	    terminal: "t1",
            quantity: 50,
            hotelId: hotel.id,
            foodCategoryId: category.id,
          },
        });
      }
    }
  });

  console.log('✅ Foods and categories seeded successfully.');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

