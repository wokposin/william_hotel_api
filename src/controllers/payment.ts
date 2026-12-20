import { Request, Response } from "express";
import { initiatePayment, verifyTransactionService } from "../services/payment";
import { badRequest } from "../utils/validation";

export const startPayment = async (req: Request, res: Response) => {
  try {

      const data = req.body;
 
      const requiredField: string[] = ["amount", "email", "callback_url"];
      const errorMsg: { error: string } | null = badRequest(data, requiredField);
      if (errorMsg) return res.status(400).json(errorMsg);

    const { amount, email, callback_url } = req.body;

    const payment = await initiatePayment({
      amount,
      email,
      callback_url
    });

    return res.json({
      success: true,
      data: payment,
    });

  } catch (error: any) {
    console.log(error)
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


export const verifyTransaction = async (req: Request, res: Response) => {
  try {
    const { reference } = req.params;

    if (!reference) {
      return res.status(400).json({ message: "Reference is required" });
    }

    const data = await verifyTransactionService(reference as string);

    return res.status(200).json(data);

  } catch (error: any) {
    return res.status(500).json(error);
  }
};