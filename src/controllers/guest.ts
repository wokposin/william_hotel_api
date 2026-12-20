import { Response, Request } from 'express';
import { AuthRequest } from '../middlewares/auth';
import {
  updateGuestService, searchGuestService,
  fetchGuestService, deleteGuestService,
  loginService,
  fetchGuestBillService,
  createGuestReviewService,
  fetchReviewService,
  deleteGuestReviewService,
  updateGuestReviewService
} from '../services/guest';
import { badRequest, checkHotelId } from '../utils/validation';
import { handleError } from '../errors/handle-error';


export const updateGuest = async (
  req: AuthRequest, res: Response
) => {
  const data = req.body;

  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;
    await updateGuestService(hotelId, data);
    res.status(200).json({ message: "Guest data updated successfully." });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const searchGuest = async (req: AuthRequest, res: Response) => {
  const query = (req.query.query as string)?.trim();

  if (!query) {
    return res.status(400).json({ error: "Query parameter is required" });
  }
  const hotelId = checkHotelId(req, res);
  if (!hotelId) return;

  try {
    const guests = await searchGuestService(hotelId, query);
    return res.json(guests);
  } catch (err) {
    handleError(err, res);
  }
};


export const fetchGuest = async (req: AuthRequest, res: Response) => {
  const hotelId = checkHotelId(req, res);
  if (!hotelId) return;

  try {
    const guests = await fetchGuestService(hotelId);
    return res.json(guests);
  } catch (err) {
    handleError(err, res);
  }
};


export const deleteGuest = async (
  req: AuthRequest, res: Response
) => {

  const userId = req.params.id;
  if (!userId) res.status(400).json({ error: "Guest ID not provided in param" });

  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    await deleteGuestService(userId as string, hotelId);
    const message = "Guest deleted successfully.";
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
}

export const guestLogin = async (
  req: Request,
  res: Response
): Promise<void> => {

  const data = req.body as any;
  const requiredField: string[] = ["subdomain", "roomNumber", "passKey"];
  const errorMsg: { error: string } | null = badRequest(data, requiredField);

  if (errorMsg) {
    res.status(400).json(errorMsg);
    return;
  }

  const { subdomain, roomNumber, passKey } = data;

  try {
    const response = await loginService(subdomain, roomNumber, passKey);
    res.status(200).json(response);
  } catch (err: any) {
    console.log(err);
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

    const passKey = req?.payload?.passKey;

    const response = await fetchGuestBillService(hotelId, billId as string, passKey);
    return res.status(200).json(response);
  } catch (err: any) {
    console.log(err)
    handleError(err, res);
  }
}


export const createGuestReview = async (
  req: AuthRequest, res: Response
) => {
  const data = req.body;

  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;
     const passKey = req?.payload?.passKey as string;
    await createGuestReviewService(hotelId, passKey, data);
    res.status(200).json({ message: "Guest review created successfully." });
  } catch (err: any) {
    console.log(err);
    handleError(err, res);
  }
};


export const fetchGuestReview = async (
  req: AuthRequest, res: Response
) => {
  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    const response = await fetchReviewService(hotelId);
    return res.status(200).json(response);
  } catch (err: any) {
    console.log(err);
    handleError(err, res);
  }
};

export const deleteReveiew = async (req: AuthRequest, res: Response) => {
  const hotelId = req?.payload?.hotelId as string;
  const { id } = req.params;
  if (!id) {
    return res.status(400).json({
      message: "Review ID not provided in parameters.",
    });
  }

  try {
    await deleteGuestReviewService(id as string, hotelId);
    const message = "Review Deleted successfully.";
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};

export const updateReveiew = async (req: AuthRequest, res: Response) => {

  const data = req.body;

  const hotelId = req?.payload?.hotelId as string;
  const { id } = req.params;
  if (!id) {
    return res.status(400).json({
      message: "Review ID not provided in parameters.",
    });
  }

  try {
    await updateGuestReviewService(id as string, hotelId, data);
    const message = "Review Resolved successfully.";
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};