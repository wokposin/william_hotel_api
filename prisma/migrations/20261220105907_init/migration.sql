/*
  Warnings:

  - You are about to drop the column `decidedById` on the `leave` table. All the data in the column will be lost.
  - You are about to drop the column `decisionDate` on the `leave` table. All the data in the column will be lost.
  - You are about to drop the column `status` on the `leave` table. All the data in the column will be lost.
  - You are about to drop the column `decidedById` on the `loan` table. All the data in the column will be lost.
  - You are about to drop the column `decisionDate` on the `loan` table. All the data in the column will be lost.
  - You are about to drop the column `status` on the `loan` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE `leave` DROP FOREIGN KEY `Leave_decidedById_fkey`;

-- DropForeignKey
ALTER TABLE `loan` DROP FOREIGN KEY `Loan_decidedById_fkey`;

-- DropIndex
DROP INDEX `Leave_decidedById_fkey` ON `leave`;

-- DropIndex
DROP INDEX `Loan_decidedById_fkey` ON `loan`;

-- AlterTable
ALTER TABLE `bill` MODIFY `paymentMethod` ENUM('pos', 'transfer', 'cash', 'online') NULL;

-- AlterTable
ALTER TABLE `bookedroom` MODIFY `paymentMethod` ENUM('pos', 'transfer', 'cash', 'online') NOT NULL;

-- AlterTable
ALTER TABLE `leave` DROP COLUMN `decidedById`,
    DROP COLUMN `decisionDate`,
    DROP COLUMN `status`;

-- AlterTable
ALTER TABLE `loan` DROP COLUMN `decidedById`,
    DROP COLUMN `decisionDate`,
    DROP COLUMN `status`,
    ADD COLUMN `endMonth` VARCHAR(191) NULL,
    ADD COLUMN `monthlyDeduction` DOUBLE NULL,
    ADD COLUMN `startMonth` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `order` MODIFY `paymentMethod` ENUM('pos', 'transfer', 'cash', 'online') NOT NULL;

-- AlterTable
ALTER TABLE `user` ADD COLUMN `passkeyChallenge` VARCHAR(225) NULL;

-- CreateTable
CREATE TABLE `LeaveApproval` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `rank` INTEGER NOT NULL,
    `status` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    `approvedById` VARCHAR(191) NULL,
    `leaveId` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LoanApproval` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `rank` INTEGER NOT NULL,
    `status` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    `approvedById` VARCHAR(191) NULL,
    `loanId` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Maintenance` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `isResolved` BOOLEAN NOT NULL DEFAULT false,
    `title` VARCHAR(225) NOT NULL,
    `description` VARCHAR(191) NULL,
    `hotelId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NULL,

    INDEX `Maintenance_hotelId_idx`(`hotelId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Passkey` (
    `id` VARCHAR(191) NOT NULL,
    `credentialId` VARCHAR(512) NOT NULL,
    `publicKey` LONGBLOB NOT NULL,
    `counter` INTEGER NOT NULL DEFAULT 0,
    `transports` JSON NULL,
    `deviceName` VARCHAR(191) NULL,
    `deviceType` VARCHAR(191) NULL,
    `backedUp` BOOLEAN NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `lastUsedAt` DATETIME(3) NULL,
    `userId` VARCHAR(191) NOT NULL,
    `hotelId` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `Passkey_credentialId_key`(`credentialId`),
    INDEX `Passkey_userId_idx`(`userId`),
    INDEX `Passkey_hotelId_idx`(`hotelId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `LeaveApproval` ADD CONSTRAINT `LeaveApproval_approvedById_fkey` FOREIGN KEY (`approvedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LeaveApproval` ADD CONSTRAINT `LeaveApproval_leaveId_fkey` FOREIGN KEY (`leaveId`) REFERENCES `Leave`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LoanApproval` ADD CONSTRAINT `LoanApproval_approvedById_fkey` FOREIGN KEY (`approvedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LoanApproval` ADD CONSTRAINT `LoanApproval_loanId_fkey` FOREIGN KEY (`loanId`) REFERENCES `Loan`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Maintenance` ADD CONSTRAINT `Maintenance_hotelId_fkey` FOREIGN KEY (`hotelId`) REFERENCES `Hotel`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Maintenance` ADD CONSTRAINT `Maintenance_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Passkey` ADD CONSTRAINT `Passkey_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Passkey` ADD CONSTRAINT `Passkey_hotelId_fkey` FOREIGN KEY (`hotelId`) REFERENCES `Hotel`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
