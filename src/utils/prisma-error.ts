import HttpError from '../errors/http-error';

/**
 * Handles known Prisma errors and throws a clean HttpError with a user-friendly message.
 *
 * Supported error codes:
 * - P2002 (Unique constraint failed): Returns 409 Conflict with the duplicate field name.
 * - P2003 (Foreign key constraint failed): Returns 400 Bad Request with the invalid FK field.
 * - P2025 (Record not found): Returns 404 Not Found.
 *
 * Example:
 * ```ts
 * try {
 *   await prisma.user.create({ data });
 * } catch (error) {
 *   handlePrismaError(error);
 * }
 * ```
 *
 * @param error - The error object thrown by Prisma.
 * @param customMessage - Optional override message for the error.
 * @throws {HttpError} A structured HTTP error with code and message.
 */
export function handlePrismaError(error: any, customMessage?: string) {
  if (!error?.code) throw error;

  switch (error.code) {
    case "P2002": {
      let duplicateTarget: string[] = [];

      if (Array.isArray(error.meta?.target)) {
        duplicateTarget = error.meta.target;
      } else if (typeof error.meta?.target === "string") {
        duplicateTarget = error.meta.target.split("_");
      }

      const model = duplicateTarget[0] ?? "Record";
      const field = duplicateTarget[1] ?? "field";

      throw new HttpError(
        409,
        customMessage ||
          `A ${model.toLowerCase()} with this ${field.toLowerCase()} already exists.`
      );
    }

    case "P2025": {
      const field = error.meta?.field_name || "foreign key";
      throw new HttpError(
        404,
        customMessage ||
          `Foreign key constraint failed: no matching record found for "${field}".`
      );
    }
  }
  throw error;
}
