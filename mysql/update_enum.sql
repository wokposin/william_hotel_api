ALTER TABLE BookedRoom
MODIFY COLUMN paymentMethod 
ENUM('pos','transfer','cash','online') NOT NULL;