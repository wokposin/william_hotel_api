export interface PayRoll {
  title: string;
  amount: number;
}

export type PayrollItems = {
  earnings: Record<string, number>,
  deductions: Record<string, number>,
  totalDeductions: number,
  totalEarnings: number,
  netPay: number,
}

export type ShiftType = "day" | "night" | "leave";
export type RequestType = "loan" | "leave";
export type Day =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export type RosterSchedule = Record<
  Day,
  {
    shift: ShiftType;
    branch?: string;
  }
>;
