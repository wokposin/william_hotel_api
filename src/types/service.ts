import { Prisma } from "@prisma/client";

export interface ServiceBody {
  item: {
    id: string;
    name: string;
    quantity: number;
    terminal: string;

    price?: number;
    openBar?: number;
    gameHouse?: number;
    vipLounge?: number;
    privateLounge?: number;
    clubHouse?: number;

    description?: string;
    isAvailable: boolean;
  },
  category: {
    id: string;
    name: string;
    terminal: string;
    isNew: boolean;
    //typetype: "food" | "drink" | "laundry" | "games"
  }
}

export type ServiceType = "food" | "drink" | "laundry" | "game";
