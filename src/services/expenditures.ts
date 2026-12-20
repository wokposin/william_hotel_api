import { Expenditure, ExpenditureCategory, User } from "@prisma/client";
import storage from "../db/storage";
import { handlePrismaError } from "../utils/prisma-error";
// import { getEncryptedFields, decryptObject } from '../utils/encryption';
import HttpError from "../errors/http-error";
import { DateRange } from "../types/date-range";


/**
 * Create a new expenditure record.
 */
export const createExpenditureService = async (
  userId: string,
  hotelId: string,
  data: {
    isNew: boolean
    expense: Expenditure,
    category: ExpenditureCategory,
  }
): Promise<void> => {
  const { expense, category, isNew } = data;

  try {
    await storage.prisma.$transaction(async (tx) => {
      if (isNew) {
        const createdCategory = await tx.expenditureCategory.create({
          data: {
            id: category.id,
            title: category.title,
            // terminal: category.terminal,
            hotelId,
          },
        });
      }

      await tx.expenditure.create({
        data: {
          ...expense,
          terminal: expense.terminal,
          userId, hotelId
        }
      });
    });
  } catch (error: any) {
    handlePrismaError(error);
    throw error;
  }
};


/**
 * Fetch all expenditures of a hotel with optional date range filtering.
 */
export async function getExpenditureService(
  hotelId: string,
  terminal: string,
  date?: DateRange,
) {
  const where: any = { hotelId };
  const dateFilter: any = {};

  if (date?.start || date?.end) {
    const WAT_OFFSET_MS = 60 * 60 * 1000; // UTC+1

    if (date.start) {
      const startLocal = new Date(date.start);
      startLocal.setHours(0, 0, 0, 0);
      dateFilter.gte = new Date(startLocal.getTime() - WAT_OFFSET_MS);
    }

    if (date.end) {
      const endLocal = new Date(date.end);
      endLocal.setHours(23, 59, 59, 999);
      dateFilter.lte = new Date(endLocal.getTime() - WAT_OFFSET_MS);
    }
  } else {
    const now = new Date();

    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    dateFilter.gte  = startOfMonth;
    dateFilter.lte = startOfNextMonth;

    
  }

  where.createdAt = dateFilter;
  where.terminal = terminal;

  const [expenditures, category] = await Promise.all([
    storage.prisma.expenditure.findMany({
      where,
      orderBy: { createdAt: "desc" },
      // take: 200,
      include: {
        recordBy: {
          select: { firstName: true, lastName: true },
        },
      },
    }),

    storage.prisma.expenditureCategory.findMany({
      where: { hotelId },
    }),
  ]);

  return { expenditures, category };
}


/**
 * Delete a single expenditure by ID for a given hotel.
 */
export async function deleteExpenditureService(hotelId: string, expenditureId: string) {
  // Optional: check if expenditure exists and belongs to this hotel
  const expenditure = await storage.prisma.expenditure.findFirst({
    where: {
      id: expenditureId,
      hotelId,
    },
  });

  if (!expenditure) {
    throw new Error("Expenditure not found or does not belong to this hotel.");
  }

  // Delete the expenditure
  await storage.prisma.expenditure.delete({
    where: { id: expenditureId },
  });

  return { success: true, message: "Expenditure deleted successfully." };
}


/**
 * Delete a single expenditure by ID for a given hotel.
 */
export async function deleteExpenseCategoryService(hotelId: string, categoryId: string) {
  // Optional: check if expenditure exists and belongs to this hotel
  const expenditure = await storage.prisma.expenditureCategory.findFirst({
    where: {
      id: categoryId,
      hotelId,
    },
  });

  if (!expenditure) {
    throw new Error("Expenditure category not found or does not belong to this hotel.");
  }

  // Delete the expenditure
  await storage.prisma.expenditureCategory.delete({
    where: { id: categoryId },
  });

  return { success: true, message: "Expenditure Category deleted successfully." };
}


/**
 * Update an existing expenditure for a given hotel.
 */
export async function updateExpenditureService(
  userId: string,
  hotelId: string,
  expenditureId: string,
  data: Expenditure
) {
  // Check if expenditure exists & belongs to this hotel
  const expenditure = await storage.prisma.expenditure.findFirst({
    where: {
      id: expenditureId,
      hotelId,
    },
  });

  if (!expenditure) {
    const err = "Expenditure not found or does not belong to this hotel.";
    throw new HttpError(404, err);
  }

  // Perform the update
  const updated = await storage.prisma.expenditure.update({
    where: { id: expenditureId },
    data: {
      title: data.title,
      amount: data.amount, userId,
      description: data.description,
      expenditureCategoryId: data.expenditureCategoryId,
    },
  });

  return {
    success: true,
    message: "Expenditure updated successfully.",
    expenditure: updated,
  };
}
