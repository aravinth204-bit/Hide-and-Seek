import { Quaternion, Vector3, type Material, type Mesh, type Object3D } from 'three';
import type { CharacterAnimState } from './types';

const materials = new WeakMap<Material, Material>();

/** The same material with green, sickly skin and faded clothes */
function zombieMaterial(base: Material): Material {
  let material = materials.get(base);
  if (!material) {
    material = base.clone();
    // Skin is found by its hue, so this works on every character's texture
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          vec3 c = sqrt(max(diffuseColor.rgb, 0.0));
          float top = max(c.r, max(c.g, c.b));
          float range = top - min(c.r, min(c.g, c.b));
          float saturation = range / max(top, 0.001);
          float hue = (c.g - c.b) / max(range, 0.001);
          // Pink (cartoon) to brown; bright red and magenta are clothes
          float skin = step(top, c.r)
            * smoothstep(-0.5, -0.3, hue) * (1.0 - smoothstep(0.75, 0.9, hue))
            * smoothstep(0.08, 0.16, saturation) * (1.0 - smoothstep(0.62, 0.78, saturation))
            * smoothstep(0.25, 0.45, top);
          float shade = dot(c, vec3(0.3, 0.59, 0.11));
          vec3 clothes = mix(c, vec3(shade), 0.35) * vec3(0.72, 0.85, 0.68);
          vec3 rotten = shade * vec3(0.58, 0.95, 0.42);
          c = mix(clothes, rotten, skin);
          diffuseColor.rgb = c * c;
        }`
      );
    };
    material.customProgramCacheKey = () => 'zombie';
    materials.set(base, material);
  }
  return material;
}

/** Turns a character into a zombie, or back */
export function paintZombie(model: Object3D, isZombie: boolean) {
  model.traverse((child) => {
    const mesh = child as Mesh;
    if (!mesh.isMesh) return;
    mesh.userData.healthy ??= mesh.material;
    const healthy = mesh.userData.healthy as Material | Material[];
    if (!isZombie) mesh.material = healthy;
    else mesh.material = Array.isArray(healthy) ? healthy.map(zombieMaterial) : zombieMaterial(healthy);
  });
}

const ARMS_OUT: CharacterAnimState[] = ['idle', 'walk', 'run'];
const world = new Quaternion();
const parent = new Quaternion();
const body = new Quaternion();
const turn = new Quaternion();
const from = new Vector3();
const to = new Vector3();

/** Points a bone (they all run along their own Y axis) in a direction seen from the body */
function aim(bone: Object3D, x: number, y: number, z: number, amount: number) {
  bone.parent!.getWorldQuaternion(parent);
  world.copy(parent).multiply(bone.quaternion);
  from.set(0, 1, 0).applyQuaternion(world);
  to.set(x, y, z).normalize().applyQuaternion(body);
  turn.setFromUnitVectors(from, to).multiply(world);
  bone.quaternion.slerp(parent.invert().multiply(turn), amount);
}

export interface ZombieBones {
  arms: [Object3D, Object3D, 1 | -1][];
  head: Object3D | undefined;
}

export function findZombieBones(model: Object3D): ZombieBones {
  const find = (name: string) => {
    let found: Object3D | undefined;
    model.traverse((o) => {
      if (o.name.startsWith('mixamorig') && o.name.replace(/^mixamorig\d*:?/, '') === name) found ??= o;
    });
    return found;
  };
  const arms: ZombieBones['arms'] = [];
  for (const [side, sign] of [['Left', 1], ['Right', -1]] as const) {
    const upper = find(`${side}Arm`);
    const lower = find(`${side}ForeArm`);
    if (upper && lower) arms.push([upper, lower, sign]);
  }
  return { arms, head: find('Head') };
}

/** After the animation of this frame: arms out in front, head lolling. Legs keep moving as they were. */
export function poseZombie(model: Object3D, bones: ZombieBones, anim: CharacterAnimState, time: number) {
  if (!ARMS_OUT.includes(anim)) return;
  model.getWorldQuaternion(body);
  for (const [upper, lower, sign] of bones.arms) {
    // One arm hangs a little lower, and both sway
    const lift = (sign > 0 ? 0.12 : -0.14) + Math.sin(time * 3 + sign) * 0.09;
    aim(upper, sign * 0.12, lift, 1, 0.92);
    aim(lower, sign * -0.05, lift + 0.12, 1, 0.92);
  }
  if (bones.head) bones.head.rotation.z += 0.35 + Math.sin(time * 1.7) * 0.12;
}
