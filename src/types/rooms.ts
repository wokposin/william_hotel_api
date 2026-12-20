import { Room } from '@prisma/client';

export interface createRoomResponse {
  message: string;
  statusCode: 200;
  data: Room;
}
