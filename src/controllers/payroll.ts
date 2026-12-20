import { Response } from 'express';
import { AuthRequest } from "../middlewares/auth";
import { deletePayrollService, getPayRollService, getUserPayRollService, sharePayslipService, upsertPayRollService } from "../services/payroll";
import { badRequest, checkHotelId } from '../utils/validation';
import { handleError } from '../errors/handle-error';

export const upsertPayroll = async (
  req: AuthRequest, res: Response, next: Function
) => {
  const data = req.body;

  const errorMsg = badRequest(data, ["deductions", "earnings"]);
  if (errorMsg) res.status(400).json({ statusCode: 400, error: errorMsg.error });

  try {
    const userId = req.params.id;
    if (!userId) res.status(400).json({ error: "Staff ID not provided in param" });

    const hotelId = req?.payload?.hotelId as string;
    await upsertPayRollService(userId as string, hotelId, data);
    res.status(200).json({ message: "Staff payroll updated successfully." });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const sharePayslip = async (
  req: AuthRequest, res: Response
) => {
  const data = req.body;
  const errorMsg = badRequest(data, ["userIds"]);
   if (errorMsg) res.status(400).json({ statusCode: 400, error: errorMsg.error });

  try {
    const userIds = data.userIds;
    const hotelId = req?.payload?.hotelId as string;
    await sharePayslipService(hotelId, userIds);
    res.status(200).json({ message: "Staff payslip shared successfully." });
  } catch (err: any) {
    console.log(err);
    handleError(err, res);
  }
};


export const getPayRoll = async (
  req: AuthRequest, res: Response,
) => {
  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    // Extract start and end date from query parameters
    const { start, end } = req.query;

    const date = { start: start as string, end: end as string };
    const response = await getPayRollService(hotelId, date);
    res.status(200).json(response);
  } catch (err: any) {
    console.log(err)
    handleError(err, res);
  }
};


export const getUserPayroll = async (
  req: AuthRequest, res: Response,
) => {
  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    const userId = req.payload?.userId as string;
    const response = await getUserPayRollService(userId, hotelId);
    res.status(200).json(response);
  } catch (err: any) {
    handleError(err, res);
  }
};


export const deletePayRoll = async (
  req: AuthRequest, res: Response,
) => {
  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;
    const payrollId = req.params.id;
    if (!payrollId) res.status(400).json({ error: "Payroll ID not provided in param" });
    await deletePayrollService(payrollId as string, hotelId);
    const message = "Payroll deleted successsfully.";
    res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};