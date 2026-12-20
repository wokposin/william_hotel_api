import {  Response } from 'express';
import { clearBillService, fetchGuestBillService } from '../services/clearBill';
import { badRequest, checkHotelId } from '../utils/validation';
import { AuthRequest } from '../middlewares/auth';
import { handleError } from '../errors/handle-error';


export const clearBill = async (req: AuthRequest, res: Response) => {
  const data = req.body;

  const requiredField: string[] = ["billType", "billId"];
  const errorMsg: { error: string } | null = badRequest(data, requiredField);
  if (errorMsg) return res.status(400).json(errorMsg);

  const hotelId = checkHotelId(req, res);
  if (!hotelId) return;

  const userId = req?.payload?.userId as string;
  const { billType, billId, isPaidByGuest } = data;

  try {
    const response = await clearBillService(billType, billId, hotelId, userId, !!isPaidByGuest);
    //const message: string = 'Room created successfully.';
    return res.status(200).json(response);
  } catch (err: any) {

    console.log(err)
    handleError(err, res);
  }
};



export const guestBill = async (
  req: AuthRequest, res: Response
) => {

  const billId = req.params.billId;
  if (!billId) res.status(400).json({ error: "Bill ID not provided in param" });
  
  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    const response = await fetchGuestBillService(hotelId, billId as string);
    return res.status(200).json(response);
  } catch (err: any) {
    console.log(err)
    handleError(err, res);
  }
}
