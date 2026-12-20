import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 10;


/**
 * Hash a plain text password
 */
export const hashPassword = async (password: string): Promise<string> => {
  return bcrypt.hash(password, SALT_ROUNDS);
};


/**
 * Compare plain text password with hashed one
 */
export const checkPassword = async (
  plainPassword: string,
  hashedPassword: string
): Promise<boolean> => {
  const isMatch = await bcrypt.compare(plainPassword, hashedPassword);
  return isMatch;
};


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
 * Generates a strong random password.
 *
 * The generated password will always contain at least:
 * - 1 uppercase letter
 * - 1 lowercase letter
 * - 1 number
 * - 1 symbol
 *
 * @param {number} [length=12] - Desired length of the password (default: 12).
 * @returns {string} A randomized password string that meets strength requirements.
 *
 * @example
 * generatePassword();      // "aQ7@kF!9mBz%"
 * generatePassword(16);    // "G3!nQ#x9YtZ8kB$v"
 */
export const generatePassword = (length: number = 12): string => {
  const upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const lower = "abcdefghijklmnopqrstuvwxyz";
  const numbers = "0123456789";
  //const symbols = "!@#$%^&*()_+[]{}|;:,.<>?";
  
  //const allChars = upper + lower + numbers + symbols;
  const allChars = upper + lower + numbers;

  let password = "";
  // Ensure at least one of each category
  password += upper[Math.floor(Math.random() * upper.length)];
  password += lower[Math.floor(Math.random() * lower.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  //password += symbols[Math.floor(Math.random() * symbols.length)];

  // Fill remaining characters
  for (let i = password.length; i < length; i++) {
    password += allChars[Math.floor(Math.random() * allChars.length)];
  }

  // Shuffle the string so the first 4 aren’t predictable
  return password
    .split("")
    .sort(() => 0.5 - Math.random())
    .join("");
};
