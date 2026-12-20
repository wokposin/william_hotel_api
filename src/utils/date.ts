/**
 * Calculate the number of nights between two dates.
 *
 * @param {string | Date} startDate - The date the guest checks into the hotel.
 * @param {string | Date} endDate - The date the guest checks out of the hotel.
 *
 * @returns {number} The total number of nights stayed.
 *
 * @example
 * DateDuration("2025-08-01", "2025-08-05"); // 4
 */
export const DateDuration = (startDate: Date, endDate: Date): number => {
  const diffInTime: number = new Date(endDate).getTime() - new Date(startDate).getTime();
  const duration = diffInTime / (1000 * 60 * 60 * 24);
  return Math.ceil(duration);
};


/**
 * Returns the start and end Date objects representing the full range of the current day.
 * 
 * Useful for filtering records (e.g., bookings, bills, logs) that occurred within today.
 *
 * @returns {{ start: Date, end: Date }} An object containing:
 * - `start`: The beginning of the day (00:00:00.000)
 * - `end`: The end of the day (23:59:59.999)
 */
export function getTodayRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  return { start, end };
}

/**
 * Format a date string or Date object into a human-readable format.
 * @param {string | Date} dateString - The input date.
 * @returns {string} - Formatted date (e.g., "25 Mar 2024").
 */
export const formatDate = (dateString: string | Date): string => {
  const date = new Date(dateString);
  return date.toLocaleDateString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};


/**
 * Get month and year from a date string or Date object.
 * @param {string | Date} dateString - The input date.
 * @returns {string} - Formatted month and year (e.g., "March 2024").
 */
export const getMonthYear = (dateString: string | Date): { month: string, year: number } => {
  const date = new Date(dateString);

  // Array of month names
  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const month = monthNames[date.getMonth()]; // 0-based index
  const year = date.getFullYear();

  return { month, year };
};

export const getTimeZone = () => {
  return "Africa/Lago";
}

/**
 * formatDateTime
 * -----------------
 * Converts a date string or Date object into a human-readable format
 * including both the date and time in 12-hour format.
 *
 * @param dateString - The input date, either as a string or a Date object.
 * @returns A formatted string in the format: "Sep 24, 2025, 2:30 PM"
 *
 * @example
 * formatDateTime("2025-09-24T14:30:00Z");
 * // Returns: "Sep 24, 2025, 2:30 PM"
 *
 * formatDateTime(new Date());
 * // Returns current date and time in the same format
 */
export const formatDateTime = (dateString: string | Date): string => {
  const date = new Date(dateString);
  return date.toLocaleString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};