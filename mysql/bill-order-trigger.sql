DELIMITER //
CREATE TRIGGER set_bill_no
BEFORE INSERT ON Bill
FOR EACH ROW
BEGIN
  DECLARE nextNo INT;
  SELECT IFNULL(MAX(billNo), 0) + 1
  INTO nextNo
  FROM Bill
  WHERE hotelId = NEW.hotelId;
  SET NEW.billNo = nextNo;
END;
//
DELIMITER ;


DELIMITER //
CREATE TRIGGER set_order_no
BEFORE INSERT ON `Order`
FOR EACH ROW
BEGIN
  DECLARE nextNo INT;
  SELECT IFNULL(MAX(orderNo), 0) + 1
  INTO nextNo
  FROM `Order`
  WHERE hotelId = NEW.hotelId;
  SET NEW.orderNo = nextNo;
END;
//
DELIMITER ;


DELIMITER //
CREATE TRIGGER set_booking_no
BEFORE INSERT ON `Booking`
FOR EACH ROW
BEGIN
  DECLARE nextNo INT;
  SELECT IFNULL(MAX(bookingNo), 0) + 1
  INTO nextNo
  FROM `Booking`
  WHERE hotelId = NEW.hotelId;
  SET NEW.bookingNo = nextNo;
END;
//
DELIMITER ;
