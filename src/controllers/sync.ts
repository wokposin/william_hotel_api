import { Response } from 'express';
import {
  syncBillService,
  syncItemService
} from '../services/sync';
import { AuthRequest } from '../middlewares/auth';
import { handleError } from '../errors/handle-error';

export const syncItem = async (req: AuthRequest, res: Response) => {
  const data = req.body;
  if (data === null || data.constructor !== Object) {
    const errorMsg = 'Invalid request: expected a JSON objectin request body';
    return res.status(400).json(errorMsg);
  }

  // Check if service is available.
  const availableService: string[] = [
    "foods", "drinks", "games", "laundries", "rooms"
  ];
  for (const service of Object.keys(data)) {
    if (!availableService.includes(service)) {
      return res.status(404).json(`${service} service not available.`);
    }
  }

  const hotelId: string | undefined = req?.payload?.hotelId;
  if (!hotelId) return res.status(401).json("Unauthorised Access");

  const terminal =
    typeof req.query.terminal === "string"
      ? req.query.terminal
      : undefined;

  try {
    const result = await syncItemService(data, hotelId, terminal);
    return res.status(200).json(result);
  } catch (err: any) {
    console.log(err)
    handleError(err, res);
  }
};


export const syncBill = async (req: AuthRequest, res: Response) => {
  const data = req.body;
  if (data === null || data.constructor !== Object) {
    const errorMsg = 'Invalid request: expected a JSON objectin request body';
    return res.status(400).json(errorMsg);
  }

  const { date, ...restItems } = data;
  // Check if service is available.
  const availableService: string[] = ["orders", "bookings", "bookedRooms"];
  for (const service of Object.keys(restItems)) {
    if (!availableService.includes(service)) {
      return res.status(404).json(`${service} not available.`);
    }
  }

  const hotelId: string | undefined = req?.payload?.hotelId;
  if (!hotelId) return res.status(401).json("Unauthorised Access");

  try {
    const terminal = req.query.terminal as string;
    const search = req.query.search as string;

    const result = await syncBillService(restItems, hotelId, date, terminal, search);
    //console.log(result);
    return res.status(200).json(result);
  } catch (err: any) {
    console.log(err)
    handleError(err, res);
  }
};
