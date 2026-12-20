import storage from "../db/storage";
import { Vendor } from "@prisma/client"
import HttpError from "../errors/http-error";
import { handlePrismaError } from "../utils/prisma-error";


const vendorModel = storage.prisma.vendor;



export async function fetchVendorService(
    hotelId: string
) {
    // ✅ 1. Check if user exists within that hotel
    const hotel = await storage.prisma.hotel.findUnique({
        where: { id: hotelId },
        include: {
            vendors: {
            }
        }
    });
    if (!hotel) {
        throw new HttpError(404, "Hotel with given ID not found.");
    }
    return hotel.vendors;
}


/**
 * Add new vednor.
 */
export const createVendorService = async (data: Vendor) => {

    try {
        const vendor: Vendor = await storage.insert(vendorModel, {
            ...data,
        });

        return {
            message: "Room Created Success",
            statusCode: 200,
            data: vendor,
        };
    } catch (error: any) {
        handlePrismaError(error);
        throw error;
    }
};



/**
 * Update vendor for a given hotel.
 */
export async function updateVendorService(vendorId: string, data: Vendor) {

    // Perform the update
    await storage.prisma.vendor.update({
        where: { id: vendorId },
        data: { ...data },
    });

    return {
        success: true,
        message: "Vendor updated successfully.",
    };
}


/**
 * Delete a vendor.
 */
export async function deleteVendorService(
    hotelId: string, vendorId: string,
) {
    try {
        const vendor = await storage.findOne(vendorModel, { id: vendorId, hotelId });

        if (!vendor) throw new HttpError(404, "Vendor not found.");


        // Delete the expenditure
        await storage.prisma.vendor.delete({
            where: { id: vendorId, hotelId },
        });

        return { success: true, message: "Vendor deleted successfully." };

    } catch (error: any) {
        throw error;
    }
}