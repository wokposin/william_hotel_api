import HttpError from '../errors/http-error';
import storage from '../db/storage';
import { capitalizeFirst } from '../utils/string';
import { handlePrismaError } from '../utils/prisma-error';
import { createCategoryInterface } from '../types/category-types';


/**
 * Add new service category.
 */
export const createCategoryService = async (
  data: createCategoryInterface
): Promise<{ id: string, name: string, description: string }> => {

  const categoryType: string = data.categoryType as string;
  const categoryMap: Record<string, any> = {
    food: storage.prisma.foodCategory,
    drink: storage.prisma.drinkCategory,
    game: storage.prisma.gameCategory,
    laundry: storage.prisma.laundryCategory,
  };

  const categoryModel = categoryMap[categoryType.toLowerCase()];

  if (!categoryModel) {
    throw new HttpError(404, `The category "${categoryType}" does not exist.`);
  }

  data.name = capitalizeFirst(data.name);
  const category = {
    name: data.name,
    description: data?.description,
    hotelId: data.hotelId
  };

  try {
    const categoryObj = await storage.insert(categoryModel, {
      ...category,
      //hotel: { connect: { id: data.hotelId } },
    }) as { id: string, name: string, description: string };
    return {
      id: categoryObj.id,
      name: categoryObj.name,
      description: categoryObj.description
    };
  } catch (error: any) {
    handlePrismaError(error);
    throw error;
  }
}
