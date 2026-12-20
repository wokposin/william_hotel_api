import type { User, Hotel } from '@prisma/client';

/**
 * @interface LoginInterface
 * @description Represents the return value of a successful login operation.
 *
 * @property {string} token - JWT token generated for the authenticated user.
 * @property {string} message - A success message confirming the login.
 * @property {User} user - The user object corresponding to the authenticated account.
 */
export interface LoginInterface {
  message: string;
  success: boolean,
  data: {
    user: Partial<User>;
    hotel: Partial<Hotel>,
    token: string;
  }
}
