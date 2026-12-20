import storage from "../db/storage";
import Prisma, { Sale } from "@prisma/client";


type SalesFilter = {
  startDate?: string; // YYYY-MM-DD
  endDate?: string;   // YYYY-MM-DD
};

const getSaleId = (date: Date | string, terminal: string): string => {
  const formatDate = new Date(date).toLocaleDateString("en-CA").split("T")[0];
  return formatDate.replace(/-/g, "") + terminal;
}


export async function getSalesService(
  hotelId: string,
  filter?: SalesFilter,
  terminal?: Prisma.$Enums.Terminal,
) {
  // const dateFilter: any = {};

  const now = new Date();

  // Default: last 9 days
  let start = new Date(Date.now() - 9 * 24 * 60 * 60 * 1000);
  let end = new Date();

  // If filter has startDate / endDate, treat them as WAT
  if (filter?.startDate && filter?.endDate) {
    const WAT_OFFSET_MS = 60 * 60 * 1000; // UTC+1

    // Parse filter dates as local WAT
    const startLocal = new Date(filter.startDate);
    startLocal.setHours(0, 0, 0, 0); // start of day

    const endLocal = new Date(filter.endDate);
    endLocal.setHours(23, 59, 59, 999); // end of day

    // Convert WAT to UTC for DB queries
    start = new Date(startLocal.getTime() - WAT_OFFSET_MS);
    end = new Date(endLocal.getTime() - WAT_OFFSET_MS);
  } else {
    // If only one filter is present, handle individually
    if (filter?.startDate) {
      const WAT_OFFSET_MS = 60 * 60 * 1000;
      const startLocal = new Date(filter.startDate);
      startLocal.setHours(0, 0, 0, 0);
      start = new Date(startLocal.getTime() - WAT_OFFSET_MS);
    }

    if (filter?.endDate) {
      const WAT_OFFSET_MS = 60 * 60 * 1000;
      const endLocal = new Date(filter.endDate);
      endLocal.setHours(23, 59, 59, 999);
      end = new Date(endLocal.getTime() - WAT_OFFSET_MS);
    }
  }

  // FINAL FILTER
  const dateFilter = {
    gte: start,
    lte: end,
  };

  // Fetch orders from orderItem and bookedRooms with filtering
  const orderItems = await storage.prisma.orderItem.findMany({
    where: {
      hotelId,
      ...(terminal ? { terminal } : {}), // ✅ safe
      createdAt: {
        gte: dateFilter.gte,
        lte: dateFilter.lte,
      },
    },
    select: {
      createdAt: true,
      amount: true,
    },
    // take: 200,
  });

  // console.log(dateFilter)
  const bookedRooms = await storage.prisma.bookedRoom.findMany({
    where: {
      hotelId,
      ...(terminal ? { terminal } : {}), // ✅ safe
      createdAt: {
        gte: dateFilter.gte,
        lte: dateFilter.lte,
      },
    },
    select: {
      createdAt: true,
      amount: true,
    },
    //  take: 200,
  });

  // Merge both arraysbuild
  const allSales = [
    ...orderItems,
    ...bookedRooms,
  ];

  if (allSales.length === 0) return [];

  type SaleRow = { createdAt: string; amount: number; status: string };

  const grouped: Record<string, { amount: number; status: boolean }> = {};

  for (const sale of allSales) {
    // Group by WAT date (not raw UTC date)
    const localDate = new Date(sale.createdAt.getTime() + 60 * 60 * 1000);
    const createdAt = localDate.toISOString().split("T")[0];

    const saleId: string = getSaleId(sale.createdAt, terminal ?? "t1");

    if (!grouped[createdAt]) grouped[createdAt] = { amount: 0, status: false };

    grouped[createdAt].amount += sale.amount;

    const saleExists = await storage.prisma.sale.findUnique({
      where: { id: saleId },
    });

    grouped[createdAt].status = !!saleExists?.isApproved;
  }

  const salesByDate: SaleRow[] = Object.entries(grouped)
    .sort(
      (a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime()
    )
    .map(([createdAt, { amount, status }], sn) => ({
      sn: sn + 1,
      createdAt,
      amount,
      status: status ? "approved" : "pending",
    }));

  return { sales: salesByDate, date: { start, end } };
}



export async function approveSaleService(hotelId: string, date: string, terminal: string) {

  const id = getSaleId(date, terminal);

  const saleExists = await storage.prisma.sale.findUnique({
    where: { id },
  });

  if (!saleExists) {
    await storage.insert(
      storage.prisma.sale, {
      id, hotelId,
      isApproved: true,
    }
    );
  } else {
    await storage.update<Sale>(
      storage.prisma.sale, { id, },
      { isApproved: true, }
    );
  }
}