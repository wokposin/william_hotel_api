import { User, Payroll } from "@prisma/client";
import storage from "../db/storage";
import HttpError from "../errors/http-error";
import { PayRoll, PayrollItems } from "../types/user";
import { isEmptyObject } from "../utils/validation";
import { sendEmailService } from "./user";
import { getMonthYear } from "../utils/date";
import { decryptObject, getEncryptedFields } from "../utils/encryption";
import { DateRange } from "../types/date-range";


const userModel = storage.prisma.user;
const payRollModel = storage.prisma.payroll;


export async function upsertPayRollService(
    userId: string,
    hotelId: string,
    data: {
        deductions: PayRoll[],
        earnings: PayRoll[]
    }
) {
    // ✅ 1. Check if user exists within that hotel
    const user = await storage.prisma.user.findUnique({
        where: { id: userId, hotelId },
    });

    if (!user) {
        throw new HttpError(404, "User with given ID not found for this hotel.");
    }

    const { deductions, earnings } = data;

    const deductionsMap: Record<string, number> = {};
    const earningsMap: Record<string, number> = {};

    for (const d of deductions) {
        const title = d.title;
        deductionsMap[title] = d.amount;
    }

    for (const e of earnings) {
        const title = e.title;
        earningsMap[title] = e.amount;

        if (title.toLowerCase() === "basic salary") {
            await storage.update<User>(userModel, { id: userId }, { salary: e.amount })
        }
    }

    const payroll = (
        isEmptyObject(deductionsMap) && isEmptyObject(earningsMap)
            ? null
            : {
                earnings: earningsMap,
                deductions: deductionsMap,
            }
    );

    await storage.update<User>(
        userModel, { id: userId }, { payroll }
    );

    return { success: true, message: "Payroll updated successfully." };
}


export async function sharePayslipService(
    hotelId: string,
    userIds: string[],
) {
    // Fetch users and their payroll data
    const users = await storage.prisma.user.findMany({
        where: {
            id: { in: userIds },
            hotelId, isDelete: false
        },
        select: {
            id: true, email: true,
            payroll: true, salary: true
        }
    });

    if (users.length === 0) {
        return { success: false, message: "No users found." };
    }

    // Helper to generate monthly ID
    function makeMonthlyId(userId: string): string {
        const now = new Date();
        const { month, year } = getMonthYear(now);
        return `${userId}_${month}_${year}`;
    }

    const calculateTotal = (pl: any) => {
        const total = pl.reduce(
            (sum: number, p: Record<string, number>) => sum + p[1], 0
        );
        return total;
    }

    // Prepare payroll data
    const usersWithPayrollData = users.map(user => {
        const payrollId = makeMonthlyId(user.id);

        const payroll = user?.payroll as PayrollItems;
        const deductions = Object.entries(payroll?.deductions || {});
        const earnings = Object.entries(payroll?.earnings || { "basic salary": user.salary });

        const totalDeductions = calculateTotal(deductions);
        const totalEarnings = calculateTotal(earnings);
        const netPay = totalEarnings - totalDeductions;

        return {
            ...user,
            payrollId,
            payrollData: {
                id: payrollId,
                hotelId,
                userId: user.id,
                items: {
                    ...payroll,
                    totalDeductions,
                    totalEarnings,
                    netPay,
                },
            }
        };
    });

    // console.log(usersWithPayrollData)
    // Step 1: Upsert all payrolls inside a transaction
    await storage.prisma.$transaction(
        usersWithPayrollData.map(user =>
            storage.prisma.payroll.upsert({
                where: { id: user.payrollId },
                update: user.payrollData,
                create: user.payrollData,
            })
        )
    );

    // Step 2: Fire-and-forget emails (no await, no concurrency limit)
    usersWithPayrollData.forEach(user => {
        sendEmailService(hotelId, user.email, "paySlip")
            .catch(err => console.error("Email failed for", user.email, err));
    });

    // Return immediately
    return { success: true, message: "Payslip share triggered successfully." };
}


export async function getPayRollService(
    hotelId: string,
    date?: DateRange,
) {
    const { month, year } = getMonthYear(date?.start ?? "");
    const payrolls = await storage.prisma.payroll.findMany({
        where: {
            hotelId,
            id: {
                contains: `${month}_${year}`
            }
        },
        include: {
            user: {
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    portfolio: true,
                    accountNo: true
                }
            }
        },
        orderBy: {
            user: {
                firstName: "asc",
            },
        },
    });

    const encrptFields = getEncryptedFields("user");

    return payrolls.map(pl => {
        const payroll = pl.items as PayrollItems;

        return {
            id: pl.id,
            createdAt: pl.createdAt,
            updatedAt: pl.updatedAt,
            user: decryptObject(pl.user as any, encrptFields),
            netPay: payroll.netPay,
            deductions: payroll.deductions,
            earnings: payroll.earnings,
            totalEarnings: payroll.totalEarnings,
            totalDeductions: payroll.totalDeductions,
        }
    });
}


export async function getUserPayRollService(
    userId: string, hotelId: string
) {
    const filter = { userId, hotelId };
    const sort = "createdAt";
    const payrolls = await storage.findMany<Payroll>(payRollModel, { filter, sort, take: 200 });
    return payrolls.map(pl => {
        const payroll = pl.items as PayrollItems;
        return {
            id: pl.id,
            createdAt: pl.createdAt,
            updatedAt: pl.updatedAt,
            netPay: payroll.netPay,
            deductions: payroll.deductions,
            earnings: payroll.earnings,
            totalEarnings: payroll.totalEarnings,
            totalDeductions: payroll.totalEarnings,
        }
    });
}


export async function deletePayrollService(payrollId: string, hotelId: string) {
    const payRoll = storage.findOne(payRollModel, { id: payrollId, hotelId });
    if (!payRoll) throw new HttpError(404, "Payroll with given ID not found.");

    await storage.delete(payRollModel, { id: payrollId })
} 
