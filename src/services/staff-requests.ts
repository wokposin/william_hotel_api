import {
  User, Hotel,
  RequestStatus
} from '@prisma/client';
import HttpError from '../errors/http-error';
import storage from '../db/storage';
import { DateDuration, formatDate } from '../utils/date';
import { capitalizeFirst } from '../utils/string';
import { sanitizeInput } from '../utils/validation';
import { decryptObject, getEncryptedFields } from "../utils/encryption";
import { zohoSendEmail, readHtmlTemplate } from '../utils/email';
import { baseUrl, getUsedLeaveDays } from '../utils/helper-function';
import { RequestType } from "../types/user";
import { MAXIMUM_ALLOWED_LEAVE, NO_REPLY_MAIL } from "../constants";


const modelMap: Record<RequestType, any> = {
  loan: storage.prisma.loan,
  leave: storage.prisma.leave,
};

function formatStatus(action: string) {
  if (action === "reject") return "rejected";
  if (action === "approve") return "approved";
  if (action === "delete") return "deleted";
  return action;
}


/**
 * Fetch all user loans.
 */
export async function fetchRequestService(hotelId: string, type: RequestType) {
  const filter = { hotelId, };
  const sort = "createdAt";
  const res = await storage.findMany(modelMap[type], {
    filter,
    include: {
      user: {
        select: {
          firstName: true,
          lastName: true,
          staffId: true,
          role: true,
          portfolio: true
        }
      },
      [`${type}Approvals`]: {
        select: {
          status: true,
          updatedAt: true,
          approveBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              role: true,
              portfolio: true,
            }
          }
        },
        orderBy: {
          rank: "asc"
        }
      }
    },
    sort,
    order: "desc",
    take: 20
  });
  return res;
}


export const staffRequestDecisionService = async (
  userId: string,
  requestId: string,
  hotelId: string,
  type: RequestType,
  action: "approve" | "reject"
) => {
  const hotel = await storage.findOne<Hotel>(storage.prisma.hotel, { id: hotelId });
  if (!hotel) throw new HttpError(404, "Hotel not found.");

  const approver = await storage.prisma.user.findFirst({
    where: {
      OR: [
        { id: userId, isDelete: false },
        {
          permissions: {
            some: {
              type: "action",
              name: `${type}s_approve_reject`,
              value: true,
            },
          },
        },
        { role: "admin", isDelete: false  },
        { role: "superAdmin", isDelete: false  }
      ],
    },
  });

  if (!approver) throw new HttpError(403, "Access Restricted.");

  // Find request record (loan or leave)
  const request = await storage.findOne<any>(modelMap[type], { id: requestId });
  if (!request) {
    throw new HttpError(404, `${capitalizeFirst(type)} request not found.`);
  } else if (request.decidedById) {
    throw new HttpError(409, `Decision has already been made on this ${type}`);
  }

  // await storage.insert<Expenditure>(storage.prisma.expenditure, { })

  // Retrieve the staff who made the request
  const staff = await storage.findOne<User>(storage.prisma.user, { id: request.userId });
  if (!staff) throw new HttpError(404, "Staff record not found.");

  if (type === "leave") {

    const usedDays = await getUsedLeaveDays({
      hotelId,
      userId: staff.id,
    });

    const leaveQuota = staff.leaveQuota ?? MAXIMUM_ALLOWED_LEAVE;
    const requestedDays = DateDuration(request.start, request.end) + 1;
    const remainingDays = leaveQuota - usedDays;

    if (requestedDays > remainingDays && action === "approve") {
      // "Leave exceed yearly quota."
      throw new HttpError(422, JSON.stringify({
        requestedDays, usedDays,
        remainingDays: remainingDays < 0 ? 0 : remainingDays,
      }));
    }
  }

  await (
    storage.prisma[`${type}Approval` as "loanApproval"
    | "leaveApproval"] as any
  ).findMany({
    where: {
      [`${type}Id`]: requestId,
      approvedById: userId,
    },
  });


  // Aproved staff request by Admin
  await (
    storage.prisma[`${type}Approval` as "loanApproval"
    | "leaveApproval"] as any
  ).updateMany({
    where: {
      [`${type}Id`]: requestId,
      approvedById: userId,
    },
    data: {
      status: formatStatus(action) as RequestStatus,
    },
  });
  const decisionWord = action === "approve" ? "approved" : "rejected";
  const remark = request.remark
    ? `<p><strong>Remarks:</strong>${request.remark}</p>` : "";
  const repayment = (
    type === "loan"
      ? `<p>
          <strong>Repayment Period:</strong> ${request.month} Month
          </p>`
      : ""
  );

  // Build email template
  const fileName = action === "approve"
    ? "approve-request.html" : "reject-request.html";
  const body = readHtmlTemplate(fileName, {
    userName: staff?.userName ?? "There", remark,
    applicationType: capitalizeFirst(type), repayment,
    reviewLink: `${baseUrl(hotel.subdomain)}/profile`,
    hotelName: hotel.name,
    amountOrLeaveDates:
      type === "loan"
        ? `₦${request.amount.toLocaleString()}`
        : `${formatDate(request.start)} to ${formatDate(request.end)}`,
    requestTypeDetail: type === "loan" ? "Amount" : "Leave Dates",
  });

  const appPassword = process.env.ZOHO_MAIL_PASSWORD as string;
  if (!appPassword)
    throw new HttpError(
      500,
      "Please set the ZOHO_MAIL_PASSWORD environment variable."
    );
  const subject =
    action === "approve"
      ? `Hooray! Your ${capitalizeFirst(type)} Request is Approved 🎉`
      : `Update: Your ${capitalizeFirst(type)} Request Was Not Approved ❌`;


  const approvers = await storage.prisma.leaveApproval.findMany({
    where: {
      leaveId: requestId
    },
  });


  const isSendMail = approvers.every(mg => mg.status === "approved");

  if (isSendMail || action === "reject")
    zohoSendEmail(NO_REPLY_MAIL, appPassword, staff.email, subject, body, 'html');

  return {
    message: `${capitalizeFirst(type)} request ${decisionWord} successfully.`,
  };
};


export const staffRequestService = async (
  userId: string, hotelId: string, type: RequestType, data: any
) => {

  const hotelModel = storage.prisma.hotel;
  const userModel = storage.prisma.user;
  // const leaveModel = storage.prisma.leave;
  const hotel = await storage.findOne<Hotel>(hotelModel, { id: hotelId });
  if (!hotel) throw new HttpError(404, "Hotel not found.");

  let user = await storage.findOne<User>(userModel, { id: userId });
  if (!user) throw new HttpError(404, "Staff not found.");

  if (type === "leave") {
    const usedDays = await getUsedLeaveDays({
      hotelId,
      userId: user.id,
    });

    const leaveQuota = user.leaveQuota ?? MAXIMUM_ALLOWED_LEAVE;
    const requestedDays = DateDuration(data.start, data.end) || + 1;
    const remainingDays = leaveQuota - usedDays;

    if (requestedDays > remainingDays) {
      // "Leave exceed yearly quota."
      throw new HttpError(422, JSON.stringify({
        requestedDays, usedDays,
        remainingDays: remainingDays < 0 ? 0 : remainingDays,
      }));
    }
  }
  
  const encrptFields = getEncryptedFields("user");
  user = decryptObject(user, encrptFields) as User;

  const sanitizeData = sanitizeInput(data);

  await storage.insert(modelMap[type], { ...sanitizeData, hotelId, userId });

  // Create list of approvals
  const managements = await storage.prisma.user.findMany({
    where: {
      isDelete: false,
      role: {
        in: ["admin", "superAdmin"],
      }, email: {
        notIn: [
          "emmanuelsojobi@williamscourthotel.com",
          type === "leave" ? "finance@williamscourthotel.com" : ""
        ]
      }
      // portfolio: 
    },
    select: {
      id: true,
      portfolio: true,
    },
  });

  const approvals = managements
    .filter((mg) => {
      const portfolio = mg.portfolio?.toLowerCase();

      if (type !== "loan" && portfolio === "accountant") {
        return false;
      }

      if (user.role === "staff" && portfolio === "ceo") {
        return false;
      }

      return true;
    });


  const adminRank = (jobRole: string) => {
    const portfolio = jobRole?.toLocaleLowerCase()?.trim();

    const hr = "human resources manager";

    if (portfolio === "ceo") return 1;

    if (type === "leave") {
      if (portfolio === hr) return 2;
      if (portfolio === "manager") return 3;
    } else if (type === "loan") {
      if (portfolio === "manager") return 2;
      else if (portfolio === "finance" || portfolio === "accountant") return 3;
      else if (portfolio === hr) return 4;
    }
    return 5;
  }

  if (type === "loan") {
    await storage.prisma.loanApproval.createMany({
      data: approvals.map((mg) => ({
        approvedById: mg.id,
        loanId: sanitizeData.id,
        rank: adminRank(mg.portfolio ?? "")
      }))
    });
  } else {
    await storage.prisma.leaveApproval.createMany({
      data: approvals.map((mg) => ({
        approvedById: mg.id,
        leaveId: sanitizeData.id,
        rank: adminRank(mg.portfolio ?? "")
      }))
    });
  }

  const repayment = (
    type === "loan"
      ? `<p>
        <strong>Repayment Period:</strong> ${data.month} Month
        </p>`
      : ""
  );

  const staffName = user.firstName + " " + user.lastName;
  const fileName = "staff-request.html";

  const body = readHtmlTemplate(fileName, {
    staffName,
    staffEmail: user.email,
    staffPhone: user.phone,
    department: user?.portfolio ?? "",
    amountOrLeaveDates:
      type === "loan"
        ? `₦${data?.amount?.toLocaleString()}`
        : `${formatDate(data.start)} to ${formatDate(data.end)}`,
    approvalLink: `${baseUrl(hotel.subdomain)}/staffs`,
    reason: data.reason ?? "",
    applicationType: capitalizeFirst(type),
    requestTypeDetail:
      type === "loan" ? "Amount" : "Leave Dates",
    repayment,
  });

  const appPassword = process.env.ZOHO_MAIL_PASSWORD as string;
  if (!appPassword) {
    throw new HttpError(
      500, 'Please set the ZOHO_MAIL_PASSWORD environment variable.'
    );
  }

  const approvers = await storage.prisma.user.findMany({
    where: {
      permissions: {
        some: {
          type: "action",
          name: `${type}s_approve_reject`,
          value: true,
        },
      },
    },
  });

  const subject = `${capitalizeFirst(type)} Request from ${staffName} – Awaiting Approval`;
  for (const user of approvers) {
    zohoSendEmail(NO_REPLY_MAIL, appPassword, user.email, subject, body, 'html');
  }
};


export async function deleteStaffRequestService(
  type: RequestType,
  requestId: string,
  hotelId: string,
): Promise<{ message: string }> {

  const model = modelMap[type];
  const existing = await storage.findOne(model, { id: requestId, hotelId });
  if (!existing) {
    throw new HttpError(404, `${capitalizeFirst(type)} request not found.`);
  }

  await storage.delete(model, { id: requestId });

  return { message: `${capitalizeFirst(type)} request deleted successfully.` };
}


export async function fetchUserRequests(
  userId: string, hotelId: string, type: RequestType
) {
  // Check if user exists
  const user = await storage.prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new HttpError(404, "User not found.");

  const model = modelMap[type];

  const req = await model.findMany({
    where: { userId, hotelId },
    orderBy: { createdAt: "desc" },
    include: {
      user: {
        select: {
          firstName: true,
          lastName: true,
          staffId: true
        }
      },
      [`${type}Approvals`]: {
        select: {
          status: true,
          updatedAt: true,
          approveBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              role: true,
              portfolio: true,
            }
          }
        }
      }
    },
  });
  return req;
}
