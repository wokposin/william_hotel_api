import { PrismaClient } from "@prisma/client";

interface FindManyOptions {
  filter?: Record<string, any>;
  sort?: string;
  take?: number;
  order?: "asc" | "desc";
  include?: Record<string, boolean | object>; // for related models
}

const prisma = new PrismaClient();

export class Storage {
  public prisma: PrismaClient;

  constructor() {
    this.prisma = prisma;
  }

  /**
   * Fetch a single record from a Prisma model using a filter.
   * @param model - Prisma model delegate (e.g., prisma.user)
   * @param filter - Partial object to filter
   */

  async findOne<T>(model: any, filter: any): Promise<T | null> {
    return await model.findFirst({
      where: filter,
    });
  }


  /**
   * Fetch multiple records from a Prisma model with optional filter, sort, and relations.
   *
   * @template T - Model type
   * @param {any} model - Prisma model delegate (e.g., prisma.user)
   * @param {Object} [options] - Optional parameters
   * @param {Record<string, any>} [options.filter={}] - Filter conditions
   * @param {string} [options.sort] - Field to sort by
   * @param {"asc"|"desc"} [options.order="asc"] - Sort order
   * @param {Record<string, boolean>} [options.include] - Related models to include
   * @returns {Promise<T[]>} Array of matching records
   * @throws {Error} If sort field does not exist
   */
  async findMany<T>(model: any, options: FindManyOptions = {}): Promise<T[]> {
    const { filter = {}, sort, order = "asc", include } = options;

    const query: any = { where: filter };

    if (sort) query.orderBy = { [sort]: order };
    if (include) query.include = include;
    return await model.findMany(query);
  }

  /**
   * Count records in a Prisma model based on a filter.
   * @param model - Prisma model delegate (e.g., prisma.user)
   * @param filter - Filter to apply when counting
   * @returns The number of matching records
   */
  async count<T>(model: any, filter: Partial<T>): Promise<number> {
    return await model.count({
      where: filter,
    });
  }


  /**
   * Insert a record into a Prisma model.
   * @param model - Prisma model delegate (e.g., prisma.user)
   * @param data - Data to insert
   */
  async insert<T>(model: any, data: any): Promise<T> {
    return await model.create({
      data,
    });
  }

  /**
   * Update records in a Prisma model.
   * @param model - Prisma model delegate (e.g., prisma.user)
   * @param filter - Filter to select records
   * @param data - Data to update
   */
  async update<T>(model: any, filter: Partial<T>, data: Partial<T>): Promise<any> {
    return await model.updateMany({
      where: filter,
      data,
    });
  }

  /**
   * Update multiple records in a Prisma model.
   * @param model - Prisma model delegate (e.g., prisma.user)
   * @param ids - Array of record IDs to update
   * @param data - Data to update
   */
  async updateMany<T>(
    model: any,
    ids: (number | string)[],
    data: Partial<T>
  ): Promise<any> {
    return await model.updateMany({
      where: {
        id: { in: ids },
      },
      data,
    });
  }

  /**
   * Delete records in a Prisma model.
   * @param model - Prisma model delegate (e.g., prisma.user)
   * @param filter - Filter to select records
   */
  async delete<T>(model: any, filter: Partial<T>): Promise<any> {
    return await model.deleteMany({
      where: filter,
    });
  }

  /**
   * Bulk upsert function with a single transaction for all items
   * @param model - Prisma model delegate (e.g., prisma.item)
   * @param items - array of objects to upsert
   * @param uniqueKey - unique field used for upsert (e.g., 'id' or 'email')
   * @param fieldsToUpdate - array of fields to update if record exists
   */
  async bulkUpsert<T>(
    model: any,
    items: T[],
    uniqueKey: keyof T,
    fieldsToUpdate: (keyof T)[]
  ) {
    const upsertPromises = items.map(item => {
      const updateData: Partial<T> = {};
      fieldsToUpdate.forEach(field => {
        updateData[field] = item[field];
      });

      return model.upsert({
        where: { [uniqueKey]: item[uniqueKey] },
        update: updateData,
        create: item as any, // ✅ bypass relation-aware validation, use unchecked
      });

    });

    // Run all upserts in a single transaction
    await prisma.$transaction(upsertPromises);
  }
}

export default new Storage();