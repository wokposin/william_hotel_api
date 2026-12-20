// birthdayNotifier.ts
import { PrismaClient } from "@prisma/client";
import fs from "fs/promises";
import path from "path";
import nodemailer from "nodemailer";
import { sendEmailService } from "../src/services/user";

const prisma = new PrismaClient();


async function sendBirthdayEmails() {
  const today = new Date();
  const todayStr = `${String(today.getMonth() + 1).padStart(2, "0")}-${String(
    today.getDate()
  ).padStart(2, "0")}`;

  const users = await prisma.user.findMany({
    where: {
      dob: {
        not: null,
      },
    },
  });

//   console.log(users);
//   console.log(users.length)

  for (const user of users) {
    if (!user.dob) continue;

    const dob = new Date(user.dob);
    const dobStr = `${String(dob.getMonth() + 1).padStart(2, "0")}-${String(dob.getDate()).padStart(2, "0")}`;

    if (dobStr === todayStr) {
    //   console.log(`Happy Birthday, ${user.firstName} ${user.lastName}!`);

      await sendEmailService (user.hotelId, user.email, "birthday");
    //   const htmlContent = await readHtmlFile(emailFile, placeholders);

    //   await transporter.sendMail({
    //     from: '"William\'s Court Hotel" <no-reply@wcourt.com>',
    //     to: `${user.firstName} ${user.lastName} <${user.email}>`,
    //     subject: "[William's Court Hotel] 🎉 Happy Birthday!",
    //     html: htmlContent,
    //   });
    }
  }

  // Write log
  await fs.writeFile("cron_test.log", "I execute\n", { flag: "a" });
  console.log("Birthday emails processed and logged.");
}

// Run
sendBirthdayEmails()
  .catch(console.error)
  .finally(() => prisma.$disconnect());