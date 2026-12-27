import { CAR, HITBOX_FORGIVENESS, PLAYER, TRUCK } from './config';
import { vehicleS, vehicleX, type Vehicle } from './motion';

export const hitsVehicle = (
  playerX: number,
  playerS: number,
  vehicle: Vehicle,
  time: number,
): boolean => {
  const width = vehicle.kind === 'car' ? CAR.width : TRUCK.width;
  const reachX = (PLAYER.width + width) / 2 - HITBOX_FORGIVENESS * 2;
  const reachS = (PLAYER.length + vehicle.length) / 2 - HITBOX_FORGIVENESS * 2;
  return (
    Math.abs(vehicleX(vehicle, time) - playerX) < reachX &&
    Math.abs(vehicleS(vehicle, time) - playerS) < reachS
  );
};
