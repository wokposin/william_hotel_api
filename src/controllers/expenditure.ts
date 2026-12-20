import { Response } from 'express';
import { AuthRequest } from "../middlewares/auth";
import { badRequest, checkHotelId } from "../utils/validation";
import { createExpenditureService, deleteExpenditureService, deleteExpenseCategoryService, getExpenditureService, updateExpenditureService } from '../services/expenditures';
import { handleError } from '../errors/handle-error';


export const createExpenditure = async (req: AuthRequest, res: Response) => {
  const data = req.body;
  const errorMsg: { error: string } | null = badRequest(data, ["expense", "isNew", "category"]);
  if (errorMsg) return res.status(400).json(errorMsg);

  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;
    const userId = req?.payload?.userId as string;
    await createExpenditureService(userId, hotelId, data);
    const message = "Expenditure created successfully";
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const getExpenditures = async (req: AuthRequest, res: Response) => {
  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    // Extract start and end date from query parameters
    const { start, end } = req.query;
    const { terminal } = req.query;

    const date = { start: start as string, end: end as string };

    const response = await getExpenditureService(hotelId, terminal as string, date);
    return res.status(200).json(response);
  } catch (err: any) {
    console.log(err)
    handleError(err, res);
  }
};


export const deleteExpenditure = async (req: AuthRequest, res: Response) => {
  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    const expenditureId = req.params.id;

    if (!expenditureId) {
      return res.status(400).json({ message: "Expenditure ID is required." });
    }

    await deleteExpenditureService(hotelId, expenditureId as string);

    return res.status(200).json({ message: "Expenditure deleted successfully." });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const deleteExpenseCategory = async (req: AuthRequest, res: Response) => {
  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    const expenditureId = req.params.id;

    if (!expenditureId) {
      return res.status(400).json({ message: "Expenditure Category ID is required." });
    }

    await deleteExpenseCategoryService(hotelId, expenditureId as string);

    return res.status(200).json({ message: "Expenditure category deleted successfully." });
  } catch (err: any) {
    console.log(err)
    handleError(err, res);
  }
};


export const updateExpenditure = async (req: AuthRequest, res: Response) => {
  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    const userId = req.payload?.userId as string;

    const expenditureId = req.params.id;

    if (!expenditureId) {
      return res.status(400).json({ message: "Expenditure ID is required." });
    }

    const data = req.body;

    const updated = await updateExpenditureService(
      userId, hotelId, expenditureId as string, data
    );

    return res.status(200).json({
      message: "Expenditure updated successfully.",
      expenditure: updated.expenditure,
    });
  } catch (err: any) {
    handleError(err, res);
  }
};
