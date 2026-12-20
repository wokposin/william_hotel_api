import HttpError from "../errors/http-error";
import storage from "../db/storage";
import type { RosterSchedule, Day } from "../types/user";



export async function rosterService(
  userId: string,
  hotelId: string,
  rosterSchedule: RosterSchedule
) {
  // ✅ 1. Check if user exists within that hotel
  const user = await storage.prisma.user.findUnique({
    where: { id: userId, hotelId },
  });

  if (!user) {
    throw new HttpError(404, "User with given ID not found for this hotel.");
  }

  // ✅ 2. Prepare upsert operations for each day
  const ops = (Object.keys(rosterSchedule) as Day[]).map((day) => {
    const { shift, branch } = rosterSchedule[day];

    return storage.prisma.roster.upsert({
      where: { userId_day: { userId, day } },
      update: { shift, branch },
      create: { userId, day, shift, branch },
    });
  });

  // ✅ 3. Run all operations in a transaction
  await storage.prisma.$transaction(ops);

  return { success: true, message: "Roster updated successfully." };
}


export async function getRosterService(hotelId: string) {
  const include = {
    user: {
      select: {
        id: true,
        firstName: true,
        lastName: true,
        portfolio: true,
        hotelId: true,
      },
    },
  };

  // ✅ Fetch all rosters including users, then filter by hotelId
  const rosters = await storage.prisma.roster.findMany({
    include,
    where: {
      user: {
        hotelId,
        isDelete: false,
      },
    },
  });

  // ✅ Group by user
  const grouped = rosters.reduce((acc: any, r: any) => {
    if (!r.user) return acc;

    const userId = r.user.id;

    if (!acc[userId]) {
      acc[userId] = {
        name: `${r.user.firstName} ${r.user.lastName}`,
        role: r.user.portfolio,
        schedule: {
          monday: "",
          tuesday: "",
          wednesday: "",
          thursday: "",
          friday: "",
          saturday: "",
          sunday: "",
        },
      };
    }

    acc[userId].schedule[r.day] = { day: r.shift || "", branch: r.branch };
    return acc;
  }, {});

  return Object.values(grouped);
}


export async function getUserRosterService(userId: string) {
  // Fetch all roster entries for this user, including basic user info
  /*
  const include = {
    user: {
      select: {
        id: true,
        firstName: true,
        lastName: true,
        portfolio: true,
        hotelId: true,
      },
    },
  };*/

  const rosters = await storage.prisma.roster.findMany({
    where: { userId },
    //include,
  });


  //const user = rosters[0].user;

  // Build schedule
  const schedule = {
    monday: { shift: "day", branch: "t1" },
    tuesday: { shift: "day", branch: "t1" },
    wednesday: { shift: "day", branch: "t1" },
    thursday: { shift: "day", branch: "t1" },
    friday: { shift: "day", branch: "t1" },
    saturday: { shift: "day", branch: "t1" },
    sunday: { shift: "day", branch: "t1" },
  };

  rosters.forEach((r) => {
    schedule[r.day] = { shift: r.shift || "", branch: r.branch || "" };
  });

  return {
    //name: `${user?.firstName} ${user?.lastName}`,
    //role: user?.portfolio,
    schedule,
  };
}