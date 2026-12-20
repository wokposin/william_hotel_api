/*
  Warnings:

  - You are about to drop the column `partPayAmount` on the `booking` table. All the data in the column will be lost.
  - You are about to drop the column `partPayAmount` on the `order` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `booking` DROP COLUMN `partPayAmount`,
    ADD COLUMN `advance` DOUBLE NULL;

-- AlterTable
ALTER TABLE `order` DROP COLUMN `partPayAmount`,
    ADD COLUMN `advance` DOUBLE NULL;
