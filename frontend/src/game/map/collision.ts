export interface ColliderBox {
  id: string;
  /** Center X, Z in world units */
  x: number;
  z: number;
  /** Half-extents along X and Z */
  halfW: number;
  halfD: number;
  /** Top height of the collider (world Y) */
  topY: number;
}

export function resolveHorizontalCollisions(
  x: number,
  y: number,
  z: number,
  radius: number,
  colliders: ColliderBox[]
): { x: number; z: number; hitX: boolean; hitZ: boolean } {
  let nextX = x;
  let nextZ = z;
  let hitX = false;
  let hitZ = false;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (y >= c.topY - 0.15) continue;

    const minDistX = c.halfW + radius;
    const minDistZ = c.halfD + radius;
    const dx = nextX - c.x;
    const dz = nextZ - c.z;

    if (Math.abs(dx) < minDistX && Math.abs(dz) < minDistZ) {
      const overlapX = minDistX - Math.abs(dx);
      const overlapZ = minDistZ - Math.abs(dz);
      if (overlapX < overlapZ) {
        nextX += dx >= 0 ? overlapX : -overlapX;
        hitX = true;
      } else {
        nextZ += dz >= 0 ? overlapZ : -overlapZ;
        hitZ = true;
      }
    }
  }

  return { x: nextX, z: nextZ, hitX, hitZ };
}

export function clampToBounds(
  x: number,
  z: number,
  limit: number
): { x: number; z: number } {
  return {
    x: Math.max(-limit, Math.min(limit, x)),
    z: Math.max(-limit, Math.min(limit, z)),
  };
}
