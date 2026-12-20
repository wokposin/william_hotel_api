import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function main() {
  // ✅ Read drinks.json dynamically
  const filePath = path.join(__dirname, 'drinks.json');
  const fileContent = fs.readFileSync(filePath, 'utf-8');
  const drinksData = JSON.parse(fileContent);

  // ✅ Fetch hotel by subdomain
  const subdomain = "app";
  const hotel = await prisma.hotel.findFirst({ where: { subdomain } });
  if (!hotel) {
    console.error(`No hotel found with subdomain: ${subdomain}. Please create a hotel first.`);
    return;
  }

  console.log(`Seeding drinks for hotel: ${hotel.name}`);

  // ✅ Wrap everything inside a transaction
  await prisma.$transaction(async (tx) => {
    for (const categoryData of drinksData) {
      console.log(`Adding ${categoryData.drinks.length} items under category: ${categoryData.category}`);

      // Check if category already exists to prevent duplicates
      let category = await tx.drinkCategory.findFirst({
        where: { name: categoryData.category, hotelId: hotel.id },
      });

      if (!category) {
        category = await tx.drinkCategory.create({
          data: {
            name: categoryData.category,
            hotelId: hotel.id,
	    terminal: "t1",
          },
        });
      }

      // Insert all drinks for this category
      for (const drink of categoryData.drinks) {
        await tx.drink.create({
          data: {
            name: drink.name,
            cashPrice: drink.cashPrice,
	    terminal: "t1",
            //creditPrice: drink.creditPrice,
            quantity: 50,
            hotelId: hotel.id,
            drinkCategoryId: category.id,
          },
        });
      }
    }
  });

  console.log('✅ Drinks and categories seeded successfully.');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

