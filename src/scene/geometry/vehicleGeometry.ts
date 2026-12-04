import * as THREE from "three";

export type VehicleType = "car" | "urbanBus" | "articulatedBus";

export const VEHICLE_FORWARD_AXIS = "+Z" as const;

export interface VehicleSpecs {
  label: string;
  prototypeNotice?: string;
  length: number;
  width: number;
  height: number;
  color: string;
}

export const VEHICLE_SPECS: Record<VehicleType, VehicleSpecs> = {
  car: {
    label: "Automóvil ligero",
    length: 4.4,
    width: 1.8,
    height: 1.45,
    color: "#2563eb", // Azul urbano
  },
  urbanBus: {
    label: "Autobús urbano estándar",
    prototypeNotice: "Prototipo conceptual de autobús urbano; no representa modelo oficial ni flota Megabús",
    length: 11.5,
    width: 2.55,
    height: 3.2,
    color: "#059669", // Verde estándar
  },
  articulatedBus: {
    label: "Autobús articulado BRT",
    prototypeNotice: "Prototipo conceptual de autobús articulado BRT; no representa modelo oficial ni flota Megabús",
    length: 18.2,
    width: 2.55,
    height: 3.2,
    color: "#dc2626", // Rojo troncal
  },
};

/** Reusable shared materials for vehicle components */
export const VEHICLE_MATERIALS = {
  glass: new THREE.MeshLambertMaterial({ color: "#1e293b" }),
  wheel: new THREE.MeshLambertMaterial({ color: "#18181b" }),
  headlight: new THREE.MeshLambertMaterial({ color: "#fef08a", emissive: "#fef08a", emissiveIntensity: 0.4 }),
  taillight: new THREE.MeshLambertMaterial({ color: "#ef4444", emissive: "#ef4444", emissiveIntensity: 0.4 }),
  bellows: new THREE.MeshLambertMaterial({ color: "#27272a" }),
};

export class VehicleModel extends THREE.Group {
  constructor(public readonly vehicleType: VehicleType) {
    super();
  }

  dispose(): void {
    this.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.geometry?.dispose();
        // Disponer sólo materiales propios que no sean los compartidos
        if (mesh.material && !Object.values(VEHICLE_MATERIALS).includes(mesh.material as THREE.MeshLambertMaterial)) {
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      }
    });
  }
}

/** Merges an array of BoxGeometries into a single BufferGeometry with exact bounds. */
function mergeBoxes(
  boxes: Array<{ width: number; height: number; depth: number; x: number; y: number; z: number }>
): THREE.BufferGeometry {
  let totalVertices = 0;
  let totalIndices = 0;

  const geometries = boxes.map((b) => {
    const geom = new THREE.BoxGeometry(b.width, b.height, b.depth);
    geom.translate(b.x, b.y, b.z);
    totalVertices += geom.attributes.position.count;
    totalIndices += geom.index ? geom.index.count : 0;
    return geom;
  });

  const positions = new Float32Array(totalVertices * 3);
  const normals = new Float32Array(totalVertices * 3);
  const indices = new Uint32Array(totalIndices);

  let vertexOffset = 0;
  let indexOffset = 0;

  geometries.forEach((geom) => {
    const pos = geom.attributes.position;
    const norm = geom.attributes.normal;
    const idx = geom.index;

    positions.set(pos.array, vertexOffset * 3);
    normals.set(norm.array, vertexOffset * 3);

    if (idx) {
      for (let i = 0; i < idx.count; i++) {
        indices[indexOffset + i] = idx.getX(i) + vertexOffset;
      }
      indexOffset += idx.count;
    }

    vertexOffset += pos.count;
    geom.dispose();
  });

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

/**
 * Builds a single unified BufferGeometry for collision, bounding or instanced drawing.
 * Exact bounds: X in [-width/2, width/2], Y in [0, height], Z in [-length/2, length/2].
 * Forward direction (+Z) is the vehicle's front.
 */
export function buildVehicleGeometry(type: VehicleType): THREE.BufferGeometry {
  const spec = VEHICLE_SPECS[type];
  const { width, height, length } = spec;

  if (type === "car") {
    // Carrocería compuesta: chasis bajo + cabina superior
    return mergeBoxes([
      // Chasis inferior de parachoques a parachoques
      { width, height: height * 0.55, depth: length, x: 0, y: height * 0.275, z: 0 },
      // Cabina / techo
      { width: width * 0.88, height: height * 0.45, depth: length * 0.52, x: 0, y: height * 0.775, z: -length * 0.05 },
    ]);
  }

  if (type === "urbanBus") {
    // Carrocería de autobús de un solo cuerpo
    return mergeBoxes([
      { width, height, depth: length, x: 0, y: height / 2, z: 0 },
    ]);
  }

  // articulatedBus: cuerpo frontal, fuelle central y cuerpo trasero
  const segLength = (length - 1.2) / 2;
  return mergeBoxes([
    // Cuerpo delantero (+Z)
    { width, height, depth: segLength, x: 0, y: height / 2, z: segLength / 2 + 0.6 },
    // Fuelle / acordeón articulado central
    { width: width * 0.94, height: height * 0.96, depth: 1.2, x: 0, y: height / 2, z: 0 },
    // Cuerpo trasero (-Z)
    { width, height, depth: segLength, x: 0, y: height / 2, z: -(segLength / 2 + 0.6) },
  ]);
}

/**
 * Creates an assembled, structured 3D vehicle model with realistic details:
 * body, glass, wheels, headlights (+Z) and taillights (-Z).
 */
export function createVehicleModel(type: VehicleType): VehicleModel {
  const spec = VEHICLE_SPECS[type];
  const group = new VehicleModel(type);
  const bodyMaterial = new THREE.MeshLambertMaterial({ color: spec.color });

  const { width, height, length } = spec;

  const addWheel = (x: number, radius: number, wheelWidth: number, z: number) => {
    const geom = new THREE.CylinderGeometry(radius, radius, wheelWidth, 10);
    geom.rotateZ(Math.PI / 2);
    const wheel = new THREE.Mesh(geom, VEHICLE_MATERIALS.wheel);
    wheel.name = "wheel";
    wheel.position.set(x, radius, z);
    group.add(wheel);
  };

  if (type === "car") {
    // 1. Chasis
    const lowerH = height * 0.55;
    const lowerBody = new THREE.Mesh(
      new THREE.BoxGeometry(width, lowerH, length),
      bodyMaterial
    );
    lowerBody.position.set(0, lowerH * 0.62, 0);
    group.add(lowerBody);

    // 2. Cabina
    const cabinH = height * 0.45;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.88, cabinH, length * 0.52),
      VEHICLE_MATERIALS.glass
    );
    cabin.position.set(0, lowerH * 0.62 + lowerH / 2 + cabinH / 2 - 0.05, -length * 0.05);
    group.add(cabin);

    // 3. Ruedas (4)
    const wheelR = 0.31;
    const wheelW = 0.22;
    for (const side of [-1, 1]) {
      for (const zOff of [-length * 0.3, length * 0.3]) {
        addWheel(side * (width * 0.46), wheelR, wheelW, zOff);
      }
    }

    // 4. Faros delanteros (+Z)
    const hlW = width * 0.22;
    const hlH = lowerH * 0.25;
    const hlL = new THREE.Mesh(new THREE.BoxGeometry(hlW, hlH, 0.05), VEHICLE_MATERIALS.headlight);
    hlL.position.set(-width * 0.32, lowerH * 0.65, length / 2);
    const hlR = new THREE.Mesh(new THREE.BoxGeometry(hlW, hlH, 0.05), VEHICLE_MATERIALS.headlight);
    hlR.position.set(width * 0.32, lowerH * 0.65, length / 2);
    group.add(hlL, hlR);

    // 5. Luces traseras (-Z)
    const tlL = new THREE.Mesh(new THREE.BoxGeometry(hlW, hlH, 0.05), VEHICLE_MATERIALS.taillight);
    tlL.position.set(-width * 0.32, lowerH * 0.65, -length / 2);
    const tlR = new THREE.Mesh(new THREE.BoxGeometry(hlW, hlH, 0.05), VEHICLE_MATERIALS.taillight);
    tlR.position.set(width * 0.32, lowerH * 0.65, -length / 2);
    group.add(tlL, tlR);
  } else if (type === "urbanBus") {
    // 1. Carrocería principal
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, height * 0.88, length), bodyMaterial);
    body.position.set(0, height * 0.54, 0);
    group.add(body);

    // 2. Franja de lunas / ventanas
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(width * 1.01, height * 0.38, length * 0.88),
      VEHICLE_MATERIALS.glass
    );
    glass.position.set(0, height * 0.64, length * 0.03);
    group.add(glass);

    // 3. Parabrisas frontal (+Z)
    const frontWindshield = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.92, height * 0.45, 0.08),
      VEHICLE_MATERIALS.glass
    );
    frontWindshield.position.set(0, height * 0.60, length / 2);
    group.add(frontWindshield);

    // 4. Ruedas (4)
    const wheelR = 0.48;
    const wheelW = 0.3;
    for (const side of [-1, 1]) {
      for (const zOff of [-length * 0.3, length * 0.3]) {
        addWheel(side * (width * 0.46), wheelR, wheelW, zOff);
      }
    }

    // 5. Faros (+Z) y luces traseras (-Z)
    const hl = new THREE.Mesh(new THREE.BoxGeometry(width * 0.8, height * 0.1, 0.05), VEHICLE_MATERIALS.headlight);
    hl.position.set(0, height * 0.24, length / 2);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(width * 0.8, height * 0.1, 0.05), VEHICLE_MATERIALS.taillight);
    tl.position.set(0, height * 0.24, -length / 2);
    group.add(hl, tl);
  } else {
    // articulatedBus
    const segLength = (length - 1.2) / 2;

    // Cuerpo frontal (+Z)
    const frontBody = new THREE.Mesh(new THREE.BoxGeometry(width, height * 0.88, segLength), bodyMaterial);
    frontBody.position.set(0, height * 0.54, segLength / 2 + 0.6);
    const frontGlass = new THREE.Mesh(
      new THREE.BoxGeometry(width * 1.01, height * 0.38, segLength * 0.82),
      VEHICLE_MATERIALS.glass
    );
    frontGlass.position.set(0, height * 0.64, segLength / 2 + 0.6);

    // Fuelle articulado central
    const bellows = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.94, height * 0.86, 1.2),
      VEHICLE_MATERIALS.bellows
    );
    bellows.position.set(0, height * 0.54, 0);

    // Cuerpo trasero (-Z)
    const rearBody = new THREE.Mesh(new THREE.BoxGeometry(width, height * 0.88, segLength), bodyMaterial);
    rearBody.position.set(0, height * 0.54, -(segLength / 2 + 0.6));
    const rearGlass = new THREE.Mesh(
      new THREE.BoxGeometry(width * 1.01, height * 0.38, segLength * 0.82),
      VEHICLE_MATERIALS.glass
    );
    rearGlass.position.set(0, height * 0.64, -(segLength / 2 + 0.6));

    // Ruedas (6: 2 ejes delanteros, 1 eje trasero)
    const wheelR = 0.48;
    const wheelW = 0.3;
    for (const side of [-1, 1]) {
      for (const zOff of [-length * 0.36, -length * 0.08, length * 0.34]) {
        addWheel(side * (width * 0.46), wheelR, wheelW, zOff);
      }
    }

    // Luces
    const hl = new THREE.Mesh(new THREE.BoxGeometry(width * 0.8, height * 0.1, 0.05), VEHICLE_MATERIALS.headlight);
    hl.position.set(0, height * 0.24, length / 2);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(width * 0.8, height * 0.1, 0.05), VEHICLE_MATERIALS.taillight);
    tl.position.set(0, height * 0.24, -length / 2);

    group.add(frontBody, frontGlass, bellows, rearBody, rearGlass, hl, tl);
  }

  return group;
}
