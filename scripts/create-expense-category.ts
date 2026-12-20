import { PrismaClient } from "@prisma/client";
import readline from "readline/promises";
import { stdin as input, stdout as output } from "process";


const prisma = new PrismaClient();


const hotelId = "89375b8e-bb73-4ab5-a3e2-fe515c24bc15";

async function main() {
    const rl = readline.createInterface({ input, output });

    const title = await rl.question("Enter an Expenditure Category: ");

    await prisma.expenditureCategory.create({
        data: {
            hotelId,
            title,
        }
    });

    console.log(`${title} Category Added Successfully`);

    rl.close();
}

main();
