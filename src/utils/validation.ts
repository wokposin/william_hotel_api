import { Response } from "express";


/**
 * Checks if a password meets basic strength requirements:
 * - Minimum 8 characters
 * - At least one lowercase, one uppercase, one number, and one special character
 *
 * @param password - The password string to validate
 * @returns An error message if invalid, or null if valid
 */
export const passwordStrength = (password: string): string | null => {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long';
  }

  if (!/[a-z]/.test(password)) {
    return 'Password must contain at least one lowercase letter';
  }

  if (!/[A-Z]/.test(password)) {
    return 'Password must contain at least one uppercase letter';
  }

  if (!/[0-9]/.test(password)) {
    return 'Password must contain at least one number';
  }

  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    return 'Password must contain at least one special character';
  }

  return null; // valid password
};

/**
 * Checks if a given value is an empty plain object.
 * @param obj - The value to check.
 * @return True if value is an empty plain object, otherwise false.
 */
export const isEmptyObject = (obj: unknown): boolean => {
  if (!obj) {
    return true;
  }
  return obj.constructor === Object && Object.keys(obj).length === 0;
}

/**
 * Checks for missing required fields in the data object.
 *
 * @param data - The data object to validate.
 * @param requiredFields - List of fields required in the data.
 * @returns Returns an error object if missing field or empty data; otherwise null.
 */
export const badRequest = (
  data: Record<string, any>,
  requiredFields?: string[]
): { error: string } | null => {
  // Check if body is empty
  const isEmpty: boolean = isEmptyObject(data);
  if (isEmpty) {
    return { error: "The request body cannot be empty" };
  }

  // Validate required fields
  if (requiredFields) {
    for (const field of requiredFields) {
      const value = data[field];

      // Check for undefined, null, or empty string
      if (
        value === undefined ||
        value === null ||
      (typeof value === "string" && value.trim() === "")
      ) {
        return { error: `${field} is required` };
      }
    }
  }

  return null; // ✅ No missing fields
};


export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(email);
}


export function sanitizeInput<T extends object>(
  data: T,
  dateFields: any = [
    'checkOutDate', 'dob', 'startDate', 'start',
    'createdAt', 'updatedAt', 'checkInDate', 'end',
  ]
): Partial<T> {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => {
      // Only convert strings to Date if the key is in the dateFields whitelist
      if (dateFields.includes(key as keyof T) && typeof value === "string" && !isNaN(Date.parse(value))) {
        return [key, new Date(value)];
      }
      // Convert empty strings to null
      return [key, value !== "" ? value : null];
    })
  ) as Partial<T>;
}


export function checkHotelId(req: any, res: Response): string | null {
  const hotelId = req?.payload?.hotelId;

  if (!hotelId) {
    res.status(401).json({
      success: false,
      message: "Unauthorized: missing hotel ID in token.",
    });
    return null;
  }

  return hotelId;
}


/**
 * Validates that a given type string is included in a list of valid types.
 *
 * @param {string} type - The type string to validate.
 * @param {string[]} validTypes - An array of valid type strings.
 * @returns {string} - Returns the validated type if it is valid.
 * @throws {Error} - Throws an error if the type is not included in the validTypes array.
 *
 * @example
 * validateRequestType("loan", ["loan", "leave"]); // returns "loan"
 * validateRequestType("approve", ["loan", "leave"]); 
 * // throws Error: Invalid request type "approve" provided. Expected one of: loan, leave.
 */
export function validateRequestType(type: string, validTypes: string[]): string {
  if (!validTypes.includes(type)) {
    throw new Error(
      `Invalid request type "${type}" provided. Expected one of: ${validTypes.join(", ")}.`
    );
  }
  return type;
}

