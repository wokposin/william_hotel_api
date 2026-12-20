import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth';
import {
  checkHotelId, validateRequestType
} from "../utils/validation";
import {
  staffRequestDecisionService, deleteStaffRequestService,
  staffRequestService, fetchRequestService, fetchUserRequests,
} from '../services/staff-requests';
import { RequestType } from "../types/user";
import { handleError } from '../errors/handle-error';


export const staffRequest = async (
  req: AuthRequest, res: Response
) => {
  const data = req.body;

  // ✅ Validate user data
  /*
     const errorMsg = badRequest(data, ["amount", "month"]);
     if (errorMsg) res.status(400).json({ statusCode: 400, error: errorMsg.error });
   */

  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;
    const userId = req?.payload?.userId as string;

    const { type } = req.params;
    validateRequestType(type as string, ["loan", "leave"]);

    const response = await staffRequestService(
      userId, hotelId, type as RequestType, data
    );
    return res.status(200).json(response);
  } catch (err: any) {
    console.log(err)
    handleError(err, res);
  }
};


export const fetchAllRequest = async (
  req: AuthRequest, res: Response
) => {

  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    const { type } = req.params;
    validateRequestType(type as string, ["loan", "leave"]);

    const response = await fetchRequestService(hotelId, type as RequestType);
    return res.status(200).json(response);
  } catch (err: any) {
    handleError(err, res);
  }
};


export const requestDecision = async (
  req: AuthRequest, res: Response
) => {

  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    const { type, action } = req.params;

    validateRequestType(type as string, ["loan", "leave"]);
    validateRequestType(action as string, ["approve", "reject"]);

    const { requestId } = req.params;
    if (!requestId) return res.status(400).json({ error: "Missing  Id in param " });

    const userId = req?.payload?.userId as string;

    type ActionType = "approve" | "reject";
    const response = await staffRequestDecisionService(
      userId, requestId as string, hotelId, type as RequestType, action as ActionType
    );

    return res.status(200).json(response);
  } catch (err: any) {
	  console.log(err);
    handleError(err, res);
  }
};


export const deleteRequest = async (req: AuthRequest, res: Response) => {
  try {
    const { type, requestId } = req.params;

    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    validateRequestType(type as string, ["loan", "leave"]);

    const response = await deleteStaffRequestService(
      type as RequestType, requestId as string, hotelId
    );
    return res.status(200).json(response);
  } catch (err: any) {
    handleError(err, res);
  }
};


export const fetchUserRequest = async (req: AuthRequest, res: Response) => {
  try {
    const { type, requestId } = req.params;

    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;
    const userId = req?.payload?.userId as string;

    validateRequestType(type as string, ["loan", "leave"]);

    const response = await fetchUserRequests(userId, hotelId, type as RequestType);
    return res.status(200).json(response);
  } catch (err: any) {
    handleError(err, res);
  }
};
