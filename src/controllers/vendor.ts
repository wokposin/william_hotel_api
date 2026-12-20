import { Response, } from 'express';
import {
  createVendorService, deleteVendorService, fetchVendorService,
  updateVendorService
} from '../services/vendor';
import { badRequest, checkHotelId } from '../utils/validation';
import { AuthRequest } from '../middlewares/auth';
import { handleError } from '../errors/handle-error';

export const createVendor = async (req: AuthRequest, res: Response) => {
  const data = req.body;

  const requiredField: string[] = ["name", "phone", "service"];
  const errorMsg: { error: string } | null = badRequest(data, requiredField);
  if (errorMsg) return res.status(400).json(errorMsg);

  const hotelId = checkHotelId(req, res);
  if (!hotelId) return;

  try {
    const response = await createVendorService({ ...data, hotelId });
    //const message: string = 'Room created successfully.';
    return res.status(200).json(response);
  } catch (err: any) {
    handleError(err, res);;
  }
};


export const fetchVendor = async (req: AuthRequest, res: Response) => {
  const hotelId = checkHotelId(req, res);
  if (!hotelId) return;

  try {
    const vendors = await fetchVendorService(hotelId);
    return res.json(vendors);
  } catch (err) {
    handleError(err, res);
  }
};


export const updateVendor = async (
  req: AuthRequest, res: Response
) => {
  const data = req.body;

  try {
    const vendorId = req.params.id as string;
  if (!vendorId) res.status(400).json({ error: "Vendor ID not provided in param" });

    await updateVendorService(vendorId, data);
    res.status(200).json({ message: "Vendor data updated successfully." });
  } catch (err: any) {
    console.log(err);
    handleError(err, res);
  }
};


export const deleteVendor = async (req: AuthRequest, res: Response) => {
  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    const vendorId = req.params.id as string;

    if (!vendorId) {
      return res.status(400).json({ message: "Vendor ID is required." });
    }

    await deleteVendorService(hotelId, vendorId as string);

    return res.status(200).json({ message: "Vendor deleted successfully." });
  } catch (err: any) {
    console.log(err)
    handleError(err, res);
  }
};
