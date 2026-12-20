import { Response } from 'express';
import { AuthRequest } from "../middlewares/auth";
import { badRequest, checkHotelId } from "../utils/validation";
import { handleError } from '../errors/handle-error';
import { 
    createMaintenanceService, 
    deleteMaintenanceService,
    getMaintenanceService, 
    updateMaintenanceService 
} from '../services/maintenance';


export const createMaintenance = async (req: AuthRequest, res: Response) => {
    const data = req.body;
    const errorMsg: { error: string } | null = badRequest(data, ["title", "description"]);
    if (errorMsg) return res.status(400).json(errorMsg);

    try {
        const hotelId = checkHotelId(req, res);
        if (!hotelId) return;
        const userId = req?.payload?.userId as string;
        await createMaintenanceService(userId, hotelId, data);
        const message = "Maintenance created successfully";
        return res.status(200).json({ message });
    } catch (err: any) {
        handleError(err, res);
    }
};


export const getMaintenance = async (req: AuthRequest, res: Response) => {
    try {
        const hotelId = checkHotelId(req, res);
        if (!hotelId) return;

        const response = await getMaintenanceService(hotelId);
        return res.status(200).json(response);
    } catch (err: any) {
        console.log(err)
        handleError(err, res);
    }
};


export const deleteMaintenance = async (req: AuthRequest, res: Response) => {
    try {
        const hotelId = checkHotelId(req, res);
        if (!hotelId) return;

        const maintenanceId = req.params.id;

        if (!maintenanceId) {
            return res.status(400).json({ message: "Maintenance ID is required." });
        }

        const response = await deleteMaintenanceService(hotelId, maintenanceId as string);

        return res.status(200).json(response);
    } catch (err: any) {
        handleError(err, res);
    }
};



export const updateMaintenance = async (req: AuthRequest, res: Response) => {
    try {
        const hotelId = checkHotelId(req, res);
        if (!hotelId) return;

        const maintenanceId = req.params.id;

        if (!maintenanceId) {
            return res.status(400).json({ message: "Maintenance ID is required." });
        }

        const data = req.body;

        await updateMaintenanceService(hotelId, maintenanceId as string, data);

        return res.status(200).json({
            message: "Expenditure updated successfully.",
        });
    } catch (err: any) {
        handleError(err, res);
    }
};
