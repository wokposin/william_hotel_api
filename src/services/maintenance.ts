import { Expenditure, Maintenance } from "@prisma/client";
import storage from "../db/storage";
import HttpError from "../errors/http-error";
import { readHtmlTemplate, zohoSendEmail } from "../utils/email";
import { NO_REPLY_MAIL } from "../constants";
import { formatDateTime } from "../utils/date";
import { baseUrl } from "../utils/helper-function";


/**
 * Create a new maintenance record.
 */
export const createMaintenanceService = async (
    userId: string,
    hotelId: string,
    data: Maintenance
): Promise<void> => {

    await storage.prisma.maintenance.create({
        data: { ...data, userId, hotelId }
    });

    const user = await storage.prisma.user.findUnique({
        where: { id: userId },
        include: { hotel: true },
    });

    const admins = await storage.prisma.user.findMany({
        where: { role: { not: "staff" }, isDelete: false }
    });

    if (user?.hotel) {
        const maintenanceLink = `${baseUrl(user?.hotel?.subdomain)}/maintenances`;
        const subject = `🔧 [${user?.hotel?.name}] New Maintenance Request Logged`;
        const body = `<div style="font-family: Arial, sans-serif; color: #333;">
  <h2>New Maintenance Request</h2>
  <p>Hello Team,</p>
  <p>A new maintenance request has been created and requires attention.</p>
  <ul>
    <li><strong>Title:</strong> ${data.title}</li>
    <li><strong>Status:</strong> Pending</li>
    <li><strong>Created By:</strong> ${user?.firstName} ${user?.lastName} (${user?.portfolio})</li>
    <li><strong>Date:</strong> ${formatDateTime(new Date())}</li>
  </ul>
  <p style="margin-top: 20px;">
    <a href="${maintenanceLink}" 
       style="background-color: #1D4ED8; color: white; padding: 10px 20px; text-decoration: none; border-radius: 8px;">
       View Maintenance Request
    </a>
  </p>
</div>`

        const appPassword = process.env.ZOHO_MAIL_PASSWORD as string;

        if (!appPassword) {
            throw new HttpError(500, 'Please set the ZOHO_MAIL_PASSWORD environment variable.');
        }

        for (const admin of admins) {
            const email = admin.email;
            if (email) zohoSendEmail(NO_REPLY_MAIL, appPassword, email, subject, body, "html")
        }
    }
};


/**
 * Fetch all maintenance of a hotel with optional date range filtering.
 */
export async function getMaintenanceService(
    hotelId: string,
) {
    const maintenance = await storage.prisma.maintenance.findMany({
        where: { hotelId },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
            user: {
                select: { id: true, firstName: true, lastName: true, portfolio: true },
            },
        },
    });

    return maintenance;
}


/**
 * Update an existing maintenance for a given hotel.
 */
export async function updateMaintenanceService(
    hotelId: string,
    maintenanceId: string,
    data: Maintenance
) {
    // Check if expenditure exists & belongs to this hotel
    const maintenance = await storage.prisma.maintenance.findUnique({
        where: {
            id: maintenanceId,
            hotelId,
        },
    });

    if (!maintenance) {
        const err = "Maintenance not found or does not belong to this hotel.";
        throw new HttpError(404, err);
    }

    // Perform the update
    await storage.prisma.maintenance.update({
        where: { id: maintenanceId, hotelId },
        data: {
            isResolved: data.isResolved,
        },
    });
}


/**
 * Delete maintenance by ID for a given hotel.
 */
export async function deleteMaintenanceService(hotelId: string, maintenanceId: string) {
    // Delete the maintenances
    await storage.prisma.maintenance.delete({
        where: { id: maintenanceId, hotelId },
    });

    return { success: true, message: "Maintenance deleted successfully." };
}