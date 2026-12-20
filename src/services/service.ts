import HttpError from "../errors/http-error";
import storage from "../db/storage";
import { capitalizeFirst } from "../utils/string";
import { handlePrismaError } from "../utils/prisma-error";
import { ServiceBody, ServiceType } from "../types/service";
import { createStockItemId } from "../utils/helper-function";

const prisma = storage.prisma;

const modelMap = {
  food: prisma.food,
  drink: prisma.drink,
  laundry: prisma.laundry,
  game: prisma.game,
} as const;

const categoryModelMap = {
  food: prisma.foodCategory,
  drink: prisma.drinkCategory,
  laundry: prisma.laundryCategory,
  game: prisma.gameCategory,
} as const;


async function updateDailyStock(
  tx: any,
  type: "food" | "drink",
  itemId: string,
  hotelId: string,
  oldQty: number,
  newQty: number
) {
  const stockModel = type === "food" ? tx.foodStock : tx.drinkStock;
  const todayId = createStockItemId(itemId);

  const difference = newQty - oldQty;

  // Determine direction
  const stockIn = difference > 0 ? difference : 0;
  const stockOut = difference < 0 ? Math.abs(difference) : 0;

  // Upsert daily stock record
  await stockModel.upsert({
    where: { id: todayId },
    update: {
      stockIn: { increment: stockIn },
      stockOut: { increment: stockOut },
    },
    create: {
      id: todayId,
      /*
         [`${type}Stock`]: { connect: { id: itemId } },
         hotel: { connect: { id: hotelId } },
       */
      hotelId,
      [`${type}Id`]: itemId,
      opening: 0,
      stockIn,
      stockOut,
    },
  });
}


/**
 * Create a new service item (and category if new)
 */
export const createService = async (
  type: ServiceType,
  hotelId: string,
  data: ServiceBody
): Promise<void> => {
  const { item, category } = data;

  // Runtime validation
  if (!modelMap[type] || !categoryModelMap[type]) {
    throw new HttpError(404, `Invalid service type: "${type}".`);
  }

  // ✅ Type-safe delegates (with explicit any cast to break the union)
  const model = modelMap[type] as any;
  const categoryModel = categoryModelMap[type] as any;

  // ✅ Prepare item
  item.name = capitalizeFirst(item.name);
  const relationKey = `${type}Category`;

  const mappedItem = {
    id: item.id,
    name: item.name,
    cashPrice: item.price ?? 0,
    description: item.description || null,
    ...(type === "food" || type === "drink"
      ? {
        quantity: item.quantity,
        openBar: item.openBar ?? 0,
        gameHouse: item.gameHouse ?? 0,
        vipLounge: item.vipLounge ?? 0,
        privateLounge: item.privateLounge ?? 0,
        clubHouse: item.clubHouse ?? 0,
        terminal: item.terminal as string,
      }
      : { isAvailable: item.isAvailable }),
  };

  try {
    await prisma.$transaction(async (tx) => {
      const txModel = (tx as any)[type];
      const txCategory = (tx as any)[`${type}Category`];

      let categoryId = category.id;

      if (category.isNew) {
        const createdCategory = await txCategory.create({
          data: {
            id: category.id,
            name: capitalizeFirst(category.name),
            terminal: category.terminal as string,
            hotel: { connect: { id: hotelId } },
          },
        });
        categoryId = createdCategory.id;
      }

      await txModel.create({
        data: {
          ...mappedItem,
          hotel: { connect: { id: hotelId } },
          [relationKey]: { connect: { id: categoryId } },
        },
      });
    });
  } catch (error: any) {
    console.log(error);
    handlePrismaError(error);
    throw new HttpError(500, "Failed to create service item.");
  }
};


export async function deleteItemService(type: ServiceType, id: string, hotelId: string) {
  const model = (modelMap as any)[type];
  const categoryModel = (categoryModelMap as any)[type];

  if (!model || !categoryModel) {
    throw new Error(`Invalid service type "${type}"`);
  }

  // ✅ Check if item exists
  const existingItem = await model.findUnique({ where: { id, hotelId } });
  if (!existingItem) {
    return { status: 404, message: `No ${type} item found with ID ${id}` };
  }

  // ✅ Delete item
  await model.delete({ where: { id } });

  // ✅ Check if category is now empty
  const categoryId = existingItem[`${type}CategoryId`];
  const remainingItems = await model.findMany({
    where: { [`${type}CategoryId`]: categoryId },
  });

  if (remainingItems.length === 0) {
    await categoryModel.delete({ where: { id: categoryId } });
  }

  return { status: 200, message: `${type} item deleted successfully` };
}


export async function updateItemService(
  type: ServiceType,
  data: any,
  id: string,
  hotelId: string
) {
  const model = (modelMap as any)[type];
  const categoryModel = (categoryModelMap as any)[type];

  if (!model || !categoryModel) {
    throw new Error(`Invalid service type "${type}"`);
  }

  // Check if item exists
  const existingItem = await model.findUnique({ where: { id, hotelId } });
  if (!existingItem) {
    return { status: 404, message: `No ${type} item found with ID ${id}` };
  }

  // Prevent duplicate names (ignore self)
  const duplicateItem = await model.findFirst({
    where: {
      name: data.name,
      hotelId,
      NOT: { id }
    }
  });

  if (duplicateItem) {
    return {
      status: 409,
      message: `Another ${type} with this name already exists.`
    };
  }

  return await storage.prisma.$transaction(async (tx) => {
    //. Update item
    const updatedItem = await (tx as any)[type].update({
      where: { id, hotelId },
      data: {
        name: data.name,
        cashPrice: data.price,
        ...(type === "drink" || type === "food")
          ? { quantity: data.quantity }
          : { isAvailable: data.isAvailable },
      }
    });


    // Record opening stock.
    const stockModel: any = (
      type === "food" ? tx.foodStock : tx.drinkStock
    );

    // Record stockIn / StockOut
    if (type === "drink" || type === "food") {
      await updateDailyStock(
        tx,
        type,
        updatedItem.id,
        hotelId,
        existingItem.quantity,
        data.quantity,
      );
    }

    return {
      status: 200,
      message: `${type.slice(0, -1)} updated successfully`,
      data: updatedItem
    };
  });
}



/**
 * Fetch only available items.
 */
export async function fetchAvailableItems(
  hotelId: string,
  type: "food" | "drink" | "room" | "laundry" | "game"
) {
  const model = {
    food: storage.prisma.food,
    drink: storage.prisma.drink,
    game: storage.prisma.game,
    laundry: storage.prisma.laundry,
    room: storage.prisma.room,
  };

  let where: any = { hotelId, };

  if (type === "food" || type === "drink") {
    where.quantity = { gt: 0 };
  }

  if (type === "game" || type === "laundry") {
    where.isAvailable = true;
  }

  if (type === "room") {
    where.isOccupied = false;
  }

  const category = `${type}Category`;
  const items = await (model[type] as any).findMany({
    where,
    orderBy: type !== "room" ? {
      name: "asc",
    } : { number: "asc" },
    include:
      type !== "room"
        ? { [category]: true }
        : undefined,
  });

  const mappedItems = items.map((item: any) => ({
    ...item,
    name: type !== "room" ? item.name : item.number,
    category: type !== "room" ? item[category].name : item.name,

  }));

  return mappedItems;

}