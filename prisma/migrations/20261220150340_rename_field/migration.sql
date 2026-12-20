/*
  Warnings:

  - You are about to drop the column `advance` on the `booking` table. All the data in the column will be lost.
  - You are about to drop the column `advance` on the `order` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `booking` DROP COLUMN `advance`,
    ADD COLUMN `amountPaid` DOUBLE NULL;

-- AlterTable
ALTER TABLE `order` DROP COLUMN `advance`,
    ADD COLUMN `amountPaid` DOUBLE NULL;
