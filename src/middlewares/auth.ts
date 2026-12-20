import { Request, Response, NextFunction } from 'express';
import { verifyJwtToken } from '../utils/token';

export interface AuthRequest extends Request {
  payload?: { userId: string; hotelId: string; userRole: string, passKey?: string };
}

export const authenticate = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'No token provided' });
  }

  const token = authHeader.split(' ')[1];
  const decoded = verifyJwtToken<{ userId: string; hotelId: string; userRole: string }>(token);

  if (!decoded) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }

  // Safe to assign now
  (req as AuthRequest).payload = decoded;

  next();
};

