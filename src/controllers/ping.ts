import { Request, Response } from 'express';


/*  This is a simple ping controller to check if the server is running.  */
export const ping = async (req: Request, res: Response) => {
  return res.status(200).json("ok");
};