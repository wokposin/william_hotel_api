import { Response } from "express";
import  HttpError from "../errors/http-error";


/**
 * Centralized error handling function.
 * @param err - The error object to handle.
 * @param res - The Express response object.
 */
export function handleError(err: unknown, res: Response) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }

  if (err instanceof Error) {
    return res.status(500).json({ error: err.message });
  }

  // If it's not an Error object, rethrow or convert
  throw err;
}
