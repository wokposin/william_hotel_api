import { Response } from 'express';
import { createCategoryService } from '../services/service-category';
import { badRequest } from '../utils/validation';
import { capitalizeFirst } from '../utils/string';
import { AuthRequest } from '../middlewares/auth';
import { handleError } from '../errors/handle-error';

export const createCategory = async (req: AuthRequest, res: Response) => {
  const data = req.body;
  const requiredFields: string[] = ['name', 'categoryType'];
  const errorMsg: { error: string } | null = badRequest(data, requiredFields);
  if (errorMsg) return res.status(400).json(errorMsg);
  const hotelId = req?.payload?.hotelId as string;
  data["hotelId"] = hotelId;

  try {
    const response = await createCategoryService(data);
    const message: string = (
      `${data.name} category for ${capitalizeFirst(data.categoryType)} created successfully`
    );
    return res.status(200).json({
      statusCode: 200,
      message,
      data: {
        ...response
      }
    });
  } catch (err: any) {
    handleError(err, res);
  }
};
