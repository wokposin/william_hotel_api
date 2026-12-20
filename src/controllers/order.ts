import { Response } from "express";
import { badRequest, checkHotelId } from '../utils/validation';
import {
  createNewOrderService, addToExistingOrder,
  deleteOrderService,
} from "../services/order";
import { AuthRequest } from '../middlewares/auth';
import { handleError } from "../errors/handle-error";
import { io } from "../server";

export const createOrder = async (
  req: AuthRequest,
  res: Response,
) => {

  const data = req.body;

  // ✅ Validate required fields
  const requiredFields = ["identifier", "order", "items", "bill"];
  const errorMsg = badRequest(data, requiredFields);
  if (errorMsg) return res.status(400).json(errorMsg);

  const hotelId = checkHotelId(req, res);
  if (!hotelId) return;

  const { identifier, order, items, bill } = data;

  try {
    // ✅ Extract the key of identifier (e.g., "name", "roomNumber", "orderNumber")
    const identifierKey = Object.keys(identifier)[0] as
      | "customerName"
      | "bookedRoomId"
      | "orderNumber";

    let response = null;

    switch (identifierKey) {
      case "customerName":
      case "bookedRoomId":
        // Standard order creation
        response = await createNewOrderService(bill, identifier, order, items, hotelId);
        break;

      case "orderNumber":
        response = await addToExistingOrder(identifier.orderNumber, items, hotelId);
        break;

      default:
        return res.status(400).json({
          error:
            "Invalid order identifier. Must be one of: name, roomNumber, or orderNumber.",
        });
    }

    io.to(hotelId).emit("order_created", response);

    return res
      .status(200)
      .json(response ?? { message: "Customer Order created successfully." });
  } catch (err: any) {

    handleError(err, res);
  }
};


export const removeOrderItem = async (req: AuthRequest, res: Response) => {
  const data = req.body;

  const errorMsg: { error: string } | null = badRequest(data, ["itemIds"]);
  if (errorMsg) return res.status(400).json(errorMsg);

  const orderId = req.params.id as string;

  const hotelId = checkHotelId(req, res);
  if (!hotelId) return;

  const userId = req?.payload?.userId as string;

  try {
    await deleteOrderService(userId, orderId, data.itemIds, hotelId);
    const message: string = 'Order Items deleted successfully.';
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};
