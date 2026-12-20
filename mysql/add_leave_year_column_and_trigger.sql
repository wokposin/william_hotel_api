/*
 * File: add_leave_year_column_and_trigger.sql
 * Description: Adds a 'year' column to the 'Leave' table and creates a trigger
 *              to automatically populate it with the current year (as a string)
 *              if no value is provided during insert.
 * Author: Your Name
 * Date: 2026-03-29
 */

-- Step 1: Add 'year' column as a string (VARCHAR(4))
ALTER TABLE `Leave`
ADD COLUMN year VARCHAR(4);

-- Step 2: Create trigger to auto-fill 'year' on insert if NULL
DELIMITER $$

CREATE TRIGGER leave_year_default
BEFORE INSERT ON `Leave`
FOR EACH ROW
BEGIN
    -- If the 'year' is not provided, set it to current year
    IF NEW.year IS NULL THEN
        SET NEW.year = YEAR(CURDATE());
    END IF;
END$$

DELIMITER ;

-- Usage Example:
-- INSERT INTO `Leave` (employeeId, days) VALUES (1, 10);
-- This will automatically set `year` = '2026' if no year is provided.