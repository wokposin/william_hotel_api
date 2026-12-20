import { Response } from 'express';
import { User } from "@prisma/client";
import { AuthRequest } from '../middlewares/auth';
import {
  checkHotelId, badRequest, sanitizeInput, validateRequestType,
} from "../utils/validation";
import {
  rosterService, getRosterService, getUserRosterService
} from '../services/roster';
import { handleError } from '../errors/handle-error';


export const upsertRoster = async (
  req: AuthRequest, res: Response
) => {
  const data = req.body;

  // ✅ Validate user data
  const errorMsg = badRequest(data, ["rosterSchedule"]);
  if (errorMsg) res.status(400).json({ statusCode: 400, error: errorMsg.error });
  const userId = req.params.id as string;
  if (!userId) res.status(400).json({ error: "User ID not provided in param" });

  const { rosterSchedule } = data;
  try {
    const hotelId = checkHotelId(req, res);
    if (!hotelId) return;
    await rosterService(userId, hotelId, rosterSchedule);
    const message = "User roster schedule upserted successfully.";
    return res.status(200).json({ message });
  } catch (err: any) {
	  console.log(err);
    handleError(err, res);
  }
};


export const fetchRoster = async (
  req: AuthRequest, res: Response
) => {
  const data = req.body;
  const hotelId = checkHotelId(req, res);
  if (!hotelId) return;

  try {
    const response = await getRosterService(hotelId);
    return res.status(200).json(response);
  } catch (err: any) {
    handleError(err, res);
  }
};



export const getUserRoster = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;

  if (!id) return res.status(400).json({
    error: "No user ID provided in query"
  });

  try {
    const roster = await getUserRosterService(id as string);
    //if (!roster) return res.status(404).json({ error: "Roster not found" });

    res.json(roster);
  } catch (err: any) {
    handleError(err, res);
  }
};
