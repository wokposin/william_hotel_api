import { Response } from 'express';
import {
  createService, deleteItemService,
  fetchAvailableItems,
  updateItemService
} from '../services/service';
import { badRequest, checkHotelId, sanitizeInput } from '../utils/validation';
import { capitalizeFirst } from '../utils/string';
import { AuthRequest } from '../middlewares/auth';
import { ServiceType } from "../types/service";
import { handleError } from '../errors/handle-error';

const availableService: ServiceType[] = ["drink", "food", "game", "laundry"];

export const deleteItem = async (
  req: AuthRequest, res: Response
) => {
  const { type } = req.params;

  if (!availableService.includes(type as ServiceType)) {
    return res.status(400).json({
      error: `Invalid service type "${type}" provided in parameters.`,
    });
  }

  const id = req.query.id as string | undefined;
  if (!id) {
    return res.status(400).json({
      message: "Missing required query parameter: 'id'.",
    });
  }

  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;
    await deleteItemService(type as ServiceType, id, hotelId);
    const message: string = "Item deleted successfully."
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const createItem = async (req: AuthRequest, res: Response) => {
  const data = req.body;
  const errorMsg: { error: string } | null = badRequest(data, ["item", "category"]);
  if (errorMsg) return res.status(400).json(errorMsg);
  const hotelId = req?.payload?.hotelId as string;

  const { type } = req.params;
  if (!availableService.includes(type as ServiceType)) {
    return res.status(400).json({
      message: `Invalid service type "${type}" provided in parameters.`,
    });
  }

  try {
    await createService(type as ServiceType, hotelId, data);
    const message: string = (
      `${data.item.name} ${capitalizeFirst(data.category.name)} created successfully`
    );
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};

export const updateItem = async (req: AuthRequest, res: Response) => {
  const data = req.body;

  if (!data) return res.status(400).json({ error: "Request body cannot be empty." });

  const { type, itemId } = req.params;
  if (!availableService.includes(type as ServiceType)) {
    return res.status(400).json({
      message: `Invalid service type "${type}" provided in parameters.`,
    });
  } else if (!itemId) {
    return res.status(400).json({
      message: `Item ID not provided in parameters.`,
    });
  }

  const hotelId = req?.payload?.hotelId as string;

  try {
    await updateItemService(type as ServiceType, sanitizeInput(data), itemId as string, hotelId);
    const message: string = 'Item updated successfully.';
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};



export const fetchItemAvaialable = async (req: AuthRequest, res: Response) => {
  const hotelId = checkHotelId(req, res);
  if (!hotelId) return;

  try {

    const query = (req.query.type as string )?.trim();

  if (!query) {
    return res.status(400).json({ error: "Query parameter is required" });
  }
    const guests = await fetchAvailableItems(
      hotelId, query as "food" | "drink" | "room" | "laundry" | "game"
    )
    return res.json(guests);
  } catch (err) {
    console.log(err)
    handleError(err, res);
  }
};