import { Response } from 'express';
import { User } from "@prisma/client";
import { AuthRequest } from '../middlewares/auth';
import {
  checkHotelId, badRequest, sanitizeInput, validateRequestType,
} from "../utils/validation";
import {
  createUserService, fetchUserService, deleteUserService,
  updateUserService, activateDeactivateService, permissionService,
  sendEmailService, upsertSettingService,
  asignStaffId
} from '../services/user';
import { handleError } from '../errors/handle-error';


export const assignStaffId = async (
  req: AuthRequest, res: Response
) => {
  const data = req.body;

  // ✅ Validate user data
  const errorMsg = badRequest(data, ["staffId", "staffEmail"]);
  if (errorMsg) res.status(400).json({ statusCode: 400, error: errorMsg.error });

  const { staffId, staffEmail } = data;

  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;
    const response = await asignStaffId(staffId, staffEmail);
    return res.status(200).json(response);
  } catch (err: any) {
    // console.log(err)
    handleError(err, res);
  }
};


export const createUser = async (
  req: AuthRequest, res: Response
) => {
  const data = req.body;

  // ✅ Required fields
  const userRequiredFields = [
    "firstName", "lastName", "email",
    "role", "gender", "phone", //"portfolio",
  ];

  // ✅ Validate user data
  const errorMsg = badRequest(data, userRequiredFields);
  if (errorMsg) res.status(400).json({ statusCode: 400, error: errorMsg.error });

  const sanitizeData = sanitizeInput(data) as User;

  try {
    //const hotelId = checkHotelId(req, res);
    //if (!hotelId) return;
    const hotelId = req?.payload?.hotelId as string;
    const response = await createUserService(hotelId, sanitizeData);
    return res.status(200).json(response);
  } catch (err: any) {
    handleError(err, res);
  }
};


export const fetchUser = async (
  req: AuthRequest, res: Response
) => {
  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;
    const response = await fetchUserService(hotelId);
    return res.status(200).json(response);
  } catch (err: any) {
    handleError(err, res);
  }
};


export const updateUser = async (
  req: AuthRequest, res: Response
) => {
  const data = req.body;

  // ✅ Required fields
  const userRequiredFields = ["staffId", "staffNewData"];

  // ✅ Validate user data
  const errorMsg = badRequest(data, userRequiredFields);
  if (errorMsg) res.status(400).json({ statusCode: 400, error: errorMsg.error });

  const { staffId, staffNewData } = data;

  const sanitizeData = sanitizeInput(staffNewData) as User;

  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;
    await updateUserService(staffId, hotelId, sanitizeData);
    return res.status(200).json({ message: "User updated successfully." });
  } catch (err: any) {
    console.log(err)
    handleError(err, res);
  }
};


export const activateDeactivateUser = async (
  req: AuthRequest, res: Response
) => {

  const userId = req.params.id;
  if (!userId) res.status(400).json({ error: "User ID not provided in param" });

  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    const { action } = req.params;
    validateRequestType(action as string, ["activate", "deactivate"]);

    const isDelete = action === "deactivate";
    const response = await activateDeactivateService(userId as string, hotelId, isDelete);
    return res.status(200).json(response);
  } catch (err: any) {
    handleError(err, res);
  }
};


export const deleteUser = async (
  req: AuthRequest, res: Response
) => {
  const userId = req.params.id;
  if (!userId) res.status(400).json({ error: "User ID not provided in param" });

  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    await deleteUserService(userId as string, hotelId);
    const message = "User deleted successfully.";
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const upsertPermission = async (
  req: AuthRequest, res: Response
) => {
  const data = req.body;

  // ✅ Validate user data
  const errorMsg = badRequest(data, ["permissions"]);
  if (errorMsg) res.status(400).json({ statusCode: 400, error: errorMsg.error });
  const userId = req.params.id;
  if (!userId) res.status(400).json({ error: "User ID not provided in param" });

  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;
    await permissionService(userId as string, hotelId, data.permissions);
    const message = "User permission upseted successfully.";
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const upsertSetting = async (
  req: AuthRequest, res: Response
) => {
  const data = req.body;

  // ✅ Validate user data
  const errorMsg = badRequest(data, ["settings"]);
  if (errorMsg) res.status(400).json({ statusCode: 400, error: errorMsg.error });

  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;

    const userId = req?.payload?.userId as string;
    await upsertSettingService(userId, hotelId, data.settings);
    const message = "User settings upserted successfully.";
    return res.status(200).json({ message });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const sendMail = async (req: AuthRequest, res: Response) => {
  const response = req.body;

  const requiredField: string[] = ["email", "type"];
  const errorMsg: { error: string } | null = badRequest(response, requiredField);
  if (errorMsg) return res.status(400).json(errorMsg);

  const hotelId = checkHotelId(req, res);
  if (!hotelId) return;

  try {
    const { email, type, data } = response;
    if (!["invite", "loginDetails"].includes(type)) {
      return res.status(400).json({
        error: `The email type "${type}" was not found.`
      });
    }
    await sendEmailService(hotelId, email, type, data);

    return res.status(200).json({
      success: true,
      message: "Staff invite link sent successfully.",
    });
  } catch (err: any) {
    handleError(err, res);
  }
};