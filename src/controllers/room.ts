import { Response, } from 'express';
import {
  createRoomService, updateRoomService, checkoutRoomService,
  bookRoomService, deleteRoomService,
  fetchRoomService,
  availableRoomService,
  checkBookingConflictService,
} from '../services/room';
import { badRequest, checkHotelId } from '../utils/validation';
import { AuthRequest } from '../middlewares/auth';
import { handleError } from '../errors/handle-error';

export const createRoom = async (req: AuthRequest, res: Response) => {
  const data = req.body;

  const requiredField: string[] = ["name", "cashPrice", "number"];
  const errorMsg: { error: string } | null = badRequest(data, requiredField);
  if (errorMsg) return res.status(400).json(errorMsg);

  const hotelId = checkHotelId(req, res);
  if (!hotelId) return;

  try {
    const response = await createRoomService({ ...data, hotelId });
    //const message: string = 'Room created successfully.';
    return res.status(200).json(response);
  } catch (err: any) {
    handleError(err, res);;
  }
};


export const updateRoom = async (req: AuthRequest, res: Response) => {
  const data = req.body;
  // const requiredField: string[] = ["name", "cashPrice", "number",];
  // const errorMsg: { error: string } | null = badRequest(data, requiredField);
  // console.log(errorMsg)
  // if (errorMsg) return res.status(400).json(errorMsg);

  const hotelId = checkHotelId(req, res);
  if (!hotelId) return;
  const { id } = req.params;
  // console.log(id)
  if (!id) {
    return res.status(400).json({
      message: `Item ID not provided in parameters.`,
    });
  }

  try {
    await updateRoomService(id as string, hotelId, data);
    const message: string = 'Room updated successfully.';
    return res.status(200).json({ message });
  } catch (err: any) {
    console.log(err);
    handleError(err, res);
  }
};



export const bookRoom = async (req: AuthRequest, res: Response) => {
  const data = req.body;

  const requiredField: string[] = [
    "guestData", "bookingData", "bookedRoomData", "billData"
  ];
  
  const errorMsg: { error: string } | null = badRequest(data, requiredField);
  if (errorMsg) return res.status(400).json(errorMsg);

  const hotelId = checkHotelId(req, res);
  if (!hotelId) return;

  const userId = req?.payload?.userId as string;

  try {
    const message = "Room booked successfully.";
    await bookRoomService(userId, hotelId, data);
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const checkOut = async (req: AuthRequest, res: Response) => {

  const hotelId = req?.payload?.hotelId as string;
  const userId = req?.payload?.userId as string;
  const { id } = req.params;
  if (!id) {
    return res.status(400).json({
      message: "Room ID not provided in parameters.",
    });
  }

  try {
    await checkoutRoomService(userId, id as string, hotelId);
    const message = "Guest checkout successfully.";
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const deleteRoom = async (req: AuthRequest, res: Response) => {
  const hotelId = req?.payload?.hotelId as string;
  const { id } = req.params;
  if (!id) {
    return res.status(400).json({
      message: "Room ID not provided in parameters.",
    });
  }

  try {
    await deleteRoomService(id as string, hotelId);
    const message = "Room Deleted successfully.";
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const fetchRoom = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  if (!id) {
    return res.status(400).json({
      message: "Room ID not provided in parameters.",
    });
  }

  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;
    const room = await fetchRoomService(id as string, hotelId);
    return res.status(200).json(room);
  } catch (err: any) {
    handleError(err, res);
  }
};


export const fetchAvailableRoom = async (req: AuthRequest, res: Response) => {
  const { checkIn, checkOut, subdomain } = req.query;
  if (!checkIn) {
    return res.status(400).json({
      message: "checkIn not provided in parameters.",
    });
  } else if (!checkOut) {
     return res.status(400).json({
      message: "CheckOut not provided in parameters.",
    });
  } else if (!subdomain) {
     return res.status(400).json({
      message: "Subdomain not provided in parameters.",
    });
  }

  try {
    const availableRooms = await availableRoomService(
      checkIn as string,
      checkOut as string,
      subdomain as string
    );
    return res.status(200).json(availableRooms);
  } catch (err: any) {
    console.log(err)
    handleError(err, res);
  }
};


export const checkRoomConflict = async (req: AuthRequest, res: Response) => {
  const data = req.body;

   const { id } = req.params;
  if (!id) {
    return res.status(400).json({
      message: "Room ID not provided in parameters.",
    });
  }

  const requiredField: string[] = ["checkInDate", "checkOutDate", 'bookingId'
  ];
  const errorMsg: { error: string } | null = badRequest(data, requiredField);
  if (errorMsg) return res.status(400).json(errorMsg);

  const {
    bookingId,
    checkInDate,
    checkOutDate,
  } = data;

  try {

    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    await checkBookingConflictService(
      bookingId,
      hotelId,
      id as string,
      checkInDate,
      checkOutDate,
    );

    const message = "Room Available";
    return res.status(200).json({ message });
  } catch (err: any) {
    console.log(err)
    handleError(err, res);
  }
};