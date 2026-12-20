import { Response, } from 'express';
import {
  deleteBookingService, extendBookingService,
  deleteBookedRoomService, checkinBookedRoomService,
  updateBookedRoomService,
  updateBookingService,
} from '../services/booking';
import { badRequest, checkHotelId } from '../utils/validation';
import { AuthRequest } from '../middlewares/auth';
import { sanitizeInput } from '../utils/validation';
import { handleError } from '../errors/handle-error';


export const updateBookedRoom = async (req: AuthRequest, res: Response) => {
  const data = req.body;

  const requiredField: string[] = ["booking", "room"];
  const errorMsg: { error: string } | null = badRequest(data, requiredField);
  if (errorMsg) return res.status(400).json(errorMsg);

  const hotelId = req?.payload?.hotelId as string;
  const userId = req?.payload?.userId as string;

  const { id } = req.params;
  if (!id) {
    return res.status(400).json({
      message: "Booking ID not provided in parameters.",
    });
  }

  const { booking, room } = data;

  try {
    await updateBookedRoomService(
      booking, userId, room, hotelId, id as string
    );
    const message: string = 'Booking updated successfully.';
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};

export const updateBooking = async (req: AuthRequest, res: Response) => {
  const data = req.body;


  const userId = req?.payload?.userId as string;

  if (!userId) {
    const error = "Session Time out";
    return res.status(401).json({ error });
  }

  const { id } = req.params;
  if (!id) {
    return res.status(400).json({
      message: "Booking ID not provided in parameters.",
    });
  }

  try {
    await updateBookingService(id as string, userId, data);
    const message: string = 'Booking updated successfully.';
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const deleteBookedRoom = async (req: AuthRequest, res: Response) => {
  const hotelId = req?.payload?.hotelId as string;
  const userId = req?.payload?.userId as string;
  const { id } = req.params;
  if (!id) {
    return res.status(400).json({
      message: "Booking ID not provided in parameters.",
    });
  }

  try {
    await deleteBookedRoomService(userId, id as string, hotelId);
    const message = "Booking Deleted successfully.";
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const deleteBooking = async (req: AuthRequest, res: Response) => {
  const hotelId = req?.payload?.hotelId as string;
  const userId = req?.payload?.userId as string;
  const { id } = req.params;
  if (!id) {
    return res.status(400).json({
      message: "Booking ID not provided in parameters.",
    });
  }

  try {
    await deleteBookingService(id as string, userId, hotelId);
    const message = "Booking Deleted successfully.";
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const checkinGuest = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  if (!id) {
    return res.status(400).json({
      message: "Booking ID not provided in parameters.",
    });
  }

  const hotelId = req?.payload?.hotelId as string;
  const userId = req?.payload?.userId as string;

  try {
    await checkinBookedRoomService(id as string, hotelId, userId);
    const message = "Guest Check-in successfully.";
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const extendBooking = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  if (!id) {
    return res.status(400).json({
      message: "Booking ID not provided in parameters.",
    });
  }

  const data = req.body;
  const requiredField: string[] = [
    "roomId", "checkInDate", "checkOutDate",
    "duration", "amount", "isPaid", "paymentMethod",
  ];
  const errorMsg: { error: string } | null = badRequest(data, requiredField);
  if (errorMsg) return res.status(400).json(errorMsg);

  const hotelId = req?.payload?.hotelId as string;
  //const userId = req?.payload?.userId as string;

  try {
    await extendBookingService(id as string, hotelId, sanitizeInput(data));
    const message = "Guest extended successfully.";
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};