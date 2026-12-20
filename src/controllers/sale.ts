import Prisma from "@prisma/client";
import { Response } from "express";
import { AuthRequest } from "../middlewares/auth";
import { getSalesService, approveSaleService } from "../services/sale";
import { badRequest } from '../utils/validation';
import { checkHotelId } from "../utils/validation";
import { handleError } from "../errors/handle-error";


export const getSales = async (req: AuthRequest, res: Response) => {
  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    // Get optional query params for filtering
    const { startDate, endDate, terminal } = req.query as { startDate?: string; endDate?: string, terminal?: Prisma.$Enums.Terminal };

    // Call the service with optional date filter
    const sales = await getSalesService(hotelId, { startDate, endDate }, terminal);

    // Return the response
    return res.status(200).json(sales);
  } catch (err: any) {
    handleError(err, res);
  }
};


export const approveSale = async (req: AuthRequest, res: Response) => {
  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    const data = req.body;
    const errorMsg = badRequest(data, ["date"]);
    if (errorMsg) return res.status(400).json(errorMsg);

    const { date, terminal } = data;

    await approveSaleService(hotelId, date, terminal);

    const msg = "Sales approve successfully.";
    return res.status(200).json({ msg });
  } catch (err: any) {
    console.log(err);
    handleError(err, res);
  }
};
