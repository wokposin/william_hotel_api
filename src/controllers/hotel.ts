import { Request, response, Response } from 'express';
import { AuthRequest } from '../middlewares/auth';
import {
  createHotelService, hotelSettingService,
  getHotelSettingService, getHotelService,
  upsertHotelAdminPermissionService,
  guestBookRoomService,
} from '../services/hotel';
import storage from '../db/storage';
import { badRequest, checkHotelId, sanitizeInput } from '../utils/validation';
import { SettingCategory } from "@prisma/client";
import { handleError } from '../errors/handle-error';
import { getCustomer } from '../utils/helper-function';
import HttpError from '../errors/http-error';

export const createHotel = async (req: Request, res: Response) => {
  const data = req.body;

  const errorMsg: { error: string } | null = badRequest(data, ['hotel', 'admin']);
  if (errorMsg) return res.status(400).json(errorMsg);

  try {
    await createHotelService(data.hotel, data.admin);
    const message: string = 'Hotel & Amin user created successfully.';
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const upsertSetting = async (
  req: AuthRequest, res: Response
) => {
  const data = req.body;

  const category = req.params.category;
  if (!category) res.status(400).json({ error: "setting category not provided in param" });

  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    const response = await hotelSettingService(
      hotelId, category as SettingCategory, data
    );
    return res.status(200).json(response);
  } catch (err: any) {
    handleError(err, res);
  }
};


export const fetchHotelSetting = async (
  req: AuthRequest, res: Response
) => {

  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;
    const response = await getHotelSettingService(hotelId);
    return res.status(200).json(response);
  } catch (err: any) {
    handleError(err, res);
  }
};


export const fetchHotel = async (
  req: AuthRequest, res: Response
) => {
  const subdomain = req.params.subdomain as string;
  if (!subdomain) res.status(400).json({ error: "Subdomain not provided in param" });

  try {
    const response = await getHotelService(subdomain);
    return res.status(200).json(response);
  } catch (err: any) {
    handleError(err, res);
  }
};


export const upsertHotelAdminsPermission = async (
  req: AuthRequest, res: Response
) => {
  const data = req.body;

  // ✅ Validate user data
  const requiredField = ["name", "type"];
  const errorMsg = badRequest(data, requiredField);
  if (errorMsg) res.status(400).json({ statusCode: 400, error: errorMsg.error });

  try {

    await upsertHotelAdminPermissionService(data);
    const message = "Hotel admins permission upseted successfully.";
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};


// export const guestBookRoom = async (req: Request, res: Response) => {
//   const data = req.body;
//   const subdomain = req.params.subdomain as string;

//   if (!subdomain) {
//     return res.status(400).json({ error: "Subdomain ID not provided" });
//   }

//   try {
//     const hotel = await storage.prisma.hotel.findFirstOrThrow({
//       where: { subdomain },
//     });

//     const hotelId = hotel.id;

//     const { meta, terminals } = data;

//     if (!meta?.guestData || !meta?.billData) {
//       throw new HttpError(400, "Invalid booking payload");
//     }

//     if (!terminals || Object.keys(terminals).length === 0) {
//       throw new HttpError(400, "No booking data provided");
//     }

//     const guest = await getCustomer({
//       hotelId,
//       ...meta.guestData,
//     });

//     if (!guest) {
//       throw new HttpError(404, "Customer Not Found.");
//     }

    // const response = await storage.prisma.$transaction(
      // async (tx) => {
      //   // ✅ Upsert Bill
      //   const bill = await tx.bill.upsert({
      //     where: { id: meta.billData.id },
      //     update: {},
      //     create: {
      //       ...sanitizeInput(meta.billData),
      //       customerId: guest.id,
      //       hotelId,
      //     },
      //   });

//         // ✅ Process terminals safely
//         const results = await Promise.all(
//           Object.entries(terminals)
//             .filter(([_, value]: any) => value.bookedRoomData?.length > 0)
//             .map(([key, dt]: any) =>
//               guestBookRoomService(tx, hotelId, dt, guest, bill)
//             )
//         );

        // return {
        //   hotel: {
        //     website: hotel.website,
        //     name: hotel.name,
        //     phone: hotel.phone,
        //     email: hotel.email,
        //     subdomain: hotel.subdomain
        //   },
        //   billId: bill.id,
        //   guest: meta.guestData,
        //   bookings: results,
        // };
//       },
//       { timeout: 15000 }
//     );

//     return res.status(200).json({
//       success: true,
//       message: "Room booked successfully.",
//       data: response,
//     });

//   } catch (err: any) {
//     console.log(err);
//     return handleError(err, res);
//   }
// };



export const guestBookRoom = async (req: Request, res: Response) => {
  const data = req.body;
  const subdomain = req.params.subdomain as string;

  if (!subdomain) {
    return res.status(400).json({ error: "Subdomain ID not provided" });
  }

  const requiredFields = [
    "billData", "roomsData",
    "bookedRoomData", "guestData", 
  ];

  const errorMsg: { error: string } | null = badRequest(data, requiredFields);
  if (errorMsg) return res.status(400).json(errorMsg);

  try {
      
    const response = await guestBookRoomService(subdomain, data);
    // console.log(response);
    return res.status(200).json({
      success: true,
      message: "Room booked successfully.",
      data: response,
    });

  } catch (err: any) {
    console.log(err);
    return handleError(err, res);
  }
};