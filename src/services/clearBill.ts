import HttpError from "../errors/http-error";
import storage from "../db/storage";
import { capitalizeFirst } from "../utils/string";
import { decryptObject } from "../utils/encryption";
import { Customer } from "@prisma/client";

export const clearBillService = async (
  billType: "bookedRoom" | "order" | "bill",
  billId: string,
  hotelId: string,
  userId: string,
  isPaidByGuest: boolean
) => {
  const modelMap = {
    bill: storage.prisma.bill,
    order: storage.prisma.order,
    bookedRoom: storage.prisma.bookedRoom,
  };

  const orderBookingRel = {
    clearedBy: { select: { firstName: true, lastName: true } },
  }

  const relation = {
    bill: {
      orders: { select: { isPaid: true, id: true, }, },
      bookings: {
        include: {
          bookedRooms: { select: { isPaid: true, id: true, }, },
        },
      },
    },
    bookedRoom: orderBookingRel, order: orderBookingRel
  };

  const model = modelMap[billType];
  if (!model) throw new HttpError(400, 'Bill to be cleared must be "booking" or "order"');
  const bill = await (model as any).findFirst({
    where: { id: billId, hotelId },
    include: relation[billType],
  });

  if (!bill) {
    throw new HttpError(404, `${capitalizeFirst(billType)} with the provided ID was not found.`);
  }

  // Handle booking or order bill.
  if (bill.isPaid && billType !== "bill") {
    const clearedByName = bill.clearedBy
      ? `${bill.clearedBy.firstName} ${bill.clearedBy.lastName}`
      : "a former staff member";
    throw new HttpError(
      409,
      `This order bill has already been cleared by ${clearedByName}.`
    );
  } else if (billType !== "bill") {
    await (model as any).update({
      where: { id: billId },
      data: { isPaid: true, clearedById: userId },
    });

    return { message: `${capitalizeFirst(billType)} bill has been successfully cleared.` };
  }

  // Handle clearing all bill
  if (billType === "bill") {
    return await storage.prisma.$transaction(async (tx) => {
      // Clear all order bill
      for (const order of bill.orders) {
        if (!order.isPaid) {
          await tx.order.update({
            where: { id: order.id },
            data: {
              isPaid: true,
              clearedById: userId,
              isPaidByGuest,
            },
          });
        }
      }

      // Cleared Booking Bill.
      for (const booking of bill.bookings) {
        for (const bk of booking.bookedRooms) {
          if (!bk.isPaid) {
            await tx.bookedRoom.update({
              where: { id: bk.id },
              data: {
                isPaid: true,
                clearedById: userId,
                isPaidByGuest,
              },
            });
          }
        }
      }
    });
  }
};




/**
 * Fetch all customer bill of an hotel.
 */
export async function fetchGuestBillService(hotelId: string, billId: string, passKey?: string) {
  const bill = await storage.prisma.bill.findUnique({
    where: {
      hotelId,
      id: billId
    },
    include: {
      bookings: {
        include: {
          bookedRooms: {
            include: {
              room: {
                select: {
                  number: true,
                  name: true,
                  passKey: true,
                }
              }
            }
          },
          customer: {
            select: {
              name: true,
              email: true,
              phone: true,
            }
          }
        },
      },
      orders: {
        include: {
          orderItems: true,
        },
      },
    },
  });


  const mappedBookings = bill?.bookings.flatMap(bk => (
    {

      bookingNumber: bk.bookingNo,
      bookedRooms: bk.bookedRooms.map(br => ({
        ...br,
        roomNumber: br.room?.number,
        roomName: br.room?.name
      }))
    })
  );
  const mappedOrders = bill?.orders.map(od => ({
    isPaid: od.isPaid,
    orderNo: od.orderNo,
    orderItems: od.orderItems
  }));

  return {
    orders: mappedOrders,
    bookings: mappedBookings,
    guest: decryptObject(
      bill?.bookings[0]?.customer as Customer,
      ["phone", "email"]
    )

  };
}
