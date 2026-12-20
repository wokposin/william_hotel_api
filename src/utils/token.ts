import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config()

const JWT_SECRET: string = process.env.JWT_SECRET as string;
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET is not defined in environment variables');
}

/**
 * Generate a numeric token with a specified length.
 * @param length: The number of digits (default 6).
 * @return Numeric string token (e.g., "234645")
 */
export function generateNumericToken(length: number = 6): string {
  let token: string = '';
  for (let i = 0; i < length; i++) {
    token += Math.floor(Math.random() * 10).toString();
  }
  return token;
}

/**
 * Generate a JWT token with optional expiry.
 * @param payload - The object payload to encode in token (e.g., { id: 1 })
 * @param expiresIn - The expiry time of token (e.g., 2h, 1m, 2s etc)
 * @return signed JWT token string with payload.
 */
export function generateJwtToken(payload: object, expiresIn?: string): string {
  const options: object = expiresIn ? { expiresIn } : {};
  return jwt.sign(payload, JWT_SECRET, options);
}

/**
 * Verify a token and return it decoded payload.
 * @param token - The JWT token to verify.
 * @return Decoded payload for valid token or null
 */
export function verifyJwtToken<T = object>(token: string): T | null {
  try {
    return jwt.verify(token, JWT_SECRET) as T;
  } catch(error) {
    return null;
  }
}
