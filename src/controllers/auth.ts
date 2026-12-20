import { Request, Response, } from 'express';
import { badRequest, passwordStrength } from '../utils/validation';
import {
  loginService, logoutService, changePasswordService, sendResetLinkService,
  verifyTokenService, verifySubdomainService,
} from '../services/auth';
import { AuthRequest } from '../middlewares/auth';
import { handleError } from '../errors/handle-error';

export const login = async (req: Request, res: Response) => {
  const data = req.body;
  
  try {
    const response = await loginService(data);
    return res.status(200).json(response);
  } catch (err: any) {
    console.log(err)
    handleError(err, res);
  }
};


export const requestResetPassword = async (req: Request, res: Response) => {
  const data = req.body;

  const requiredField: string[] = ["email"];
  const errorMsg: { error: string } | null = badRequest(data, requiredField);
  if (errorMsg) return res.status(400).json(errorMsg);

  try {
    const { email } = data;
    const { resetLink } = await sendResetLinkService(email);

    return res.status(200).json({
      success: true,
      message: "Password reset link sent successfully.",
      resetLink,
    });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const logout = async (req: AuthRequest, res: Response) => {
  const data = req.body;
  /*
     const errorMsg: { error: string } | null = badRequest(data, ["userId"]);
     if (errorMsg) return res.status(400).json(errorMsg);
   */

  const hotelId = req?.payload?.hotelId as string;
  const userId = req?.payload?.userId as string;

  try {
    const response = await logoutService(userId, hotelId);
    res.status(200).json(response);
  } catch (err: any) {
    handleError(err, res);
  }
};


export const changePassword = async (req: AuthRequest, res: Response) => {
  const data = req.body;

  // Validat data.
  const errorMsg = badRequest(data, ["newPassword"]);
  if (errorMsg) res.status(400).json({ statusCode: 400, error: errorMsg.error });

  const { newPassword } = data;

  const message: string | null = passwordStrength(newPassword);
  if (message) res.status(400).json(message);

  const hotelId = req?.payload?.hotelId as string;
  const userId = req?.payload?.userId as string;

  try {
    await changePasswordService(userId, hotelId, newPassword);
    res.status(200).json({ message: "Password reset successfully." });
  } catch (err: any) {
    handleError(err, res);
  }
};


export const verifyToken = async (req: AuthRequest, res: Response) => {
  const token = req.query.token as string;
  //const hotelId = req?.payload?.hotelId as string;
  if (!token) return res.status(400).json({
    error: "No Token Provided in URL."
  });

  try {
    const response = await verifyTokenService(token);
    return res.status(200).json(response);
  } catch (err: any) {
    handleError(err, res);
  }
};


export const verifySubdomain = async (
  req: Request,
  res: Response,
) => {
  try {
    const data = req.body;
    const errorMsg = badRequest(data, ["subdomain"]);
    if (errorMsg) return res.status(400).json(errorMsg);

    const { subdomain } = data;
    const AVAILABLE_BUSINESS = ["hotel", /*"supermarket", "pharmacy"*/];

    const parts = subdomain.split("-");
    if (parts.length < 2) {
      return res.status(400).json({ error: "Invalid subdomain format." });
    }

    const businessType = parts[1];
    if (!AVAILABLE_BUSINESS.includes(businessType)) {
      return res
        .status(400)
        .json({ error: `Business type "${businessType}" not recognized.` });
    }

    await verifySubdomainService(businessType, subdomain);
    return res.status(200).json({ message: "Subdomain verified successfully." });

  } catch (err: any) {
    handleError(err, res);
  }
};