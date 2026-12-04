import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Quaternion,
  Shape,
  SphereGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Each landmark has one mesh, with colour baked into the vertices of its parts. */
function sculpture() {
  const parts: BufferGeometry[] = [];
  const add = (source: BufferGeometry, color: string, x = 0, y = 0, z = 0) => {
    const geometry = source.index ? source.toNonIndexed() : source;
    if (geometry !== source) source.dispose();
    geometry.translate(x, y, z);
    geometry.deleteAttribute("uv");
    geometry.computeVertexNormals();
    const count = geometry.getAttribute("position").count;
    const colors = new Float32Array(count * 3);
    const tint = new Color(color);
    for (let i = 0; i < count; i++) colors.set([tint.r, tint.g, tint.b], i * 3);
    geometry.setAttribute("color", new BufferAttribute(colors, 3));
    parts.push(geometry);
  };
  const box = (color: string, x: number, y: number, z: number, w: number, h: number, d: number) =>
    add(new BoxGeometry(w, h, d), color, x, y, z);
  const ball = (color: string, x: number, y: number, z: number, w: number, h: number, d: number) =>
    add(new SphereGeometry(1, 10, 7).scale(w, h, d), color, x, y, z);
  const link = (color: string, a: number[], b: number[], base: number, tip = base, radialSegments = 8) => {
    const start = new Vector3(...a);
    const end = new Vector3(...b);
    const axis = end.clone().sub(start);
    const rotation = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis.clone().normalize());
    const center = start.add(end).multiplyScalar(0.5);
    add(
      new CylinderGeometry(tip, base, axis.length(), radialSegments).applyQuaternion(rotation),
      color,
      center.x,
      center.y,
      center.z
    );
  };
  const finish = () => {
    const geometry = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    return geometry;
  };
  return { add, box, ball, link, finish };
}

/**
 * Bolívar Desnudo (Rodrigo Arenas Betancourt & Guillermo González Zuleta, 1963).
 * Local +X is the gallop direction; `BOLIVAR_MONUMENT_SPEC.rotationDeg` orients it on the plaza axis.
 */
export function buildBolivarGeometry(): BufferGeometry {
  const { box, ball, link, add, finish } = sculpture();
  const darkStone = "#7a8280";
  const midStone = "#97a09d";
  const lightStone = "#b8c0bd";
  const warmStone = "#c7c3b8";
  const bronzeDark = "#3f5247";
  const bronzeMid = "#536b5d";
  const bronzePatina = "#6b8777";
  const bronzeHighlight = "#83a18f";
  const flameGold = "#d8a243";
  const flameBright = "#ecc165";

  // 1. Stepped granite and concrete platform (matches BOLIVAR_MONUMENT_SPEC 9.6m x 4.8m footprint)
  box(darkStone, 0, -0.25, 0, 9.6, 0.5, 4.8);
  box(darkStone, 0, 0.16, 0, 9.6, 0.32, 4.8);
  box(midStone, 0, 0.44, 0, 8.5, 0.24, 4.1);
  box(lightStone, 0, 0.68, 0, 7.4, 0.24, 3.4);

  // 2. Cantilevered concrete pedestal wedge and upper bronze saddle plinth
  add(
    new CylinderGeometry(1.42, 2.35, 3.65, 4).rotateY(Math.PI / 4).rotateZ(-0.19),
    warmStone,
    -0.35,
    2.58,
    0
  );
  box(lightStone, 0.02, 4.38, 0, 2.55, 0.24, 1.65);
  box(bronzeDark, 0.12, 4.58, 0, 2.2, 0.18, 1.32);

  // Commemorative bronze plaques inset cleanly on the vertical base plinth step
  for (const side of [-1, 1]) {
    box("#3b4440", -0.15, 0.72, side * 1.72, 2.2, 0.36, 0.08);
    box(bronzePatina, -0.15, 0.76, side * 1.76, 1.85, 0.08, 0.03);
    box(bronzePatina, -0.15, 0.66, side * 1.76, 1.5, 0.06, 0.03);
  }
  box("#3b4440", 1.82, 1.15, 0, 0.14, 0.56, 1.12);

  // 3. Structural bronze support struts rising from the plinth into the horse belly/hindquarters
  link(bronzeDark, [-0.55, 4.6, -0.26], [-0.2, 5.95, -0.2], 0.24, 0.18);
  link(bronzeDark, [-0.55, 4.6, 0.26], [-0.2, 5.95, 0.2], 0.24, 0.18);
  link(bronzeDark, [0.45, 4.6, 0], [0.65, 6.1, 0], 0.22, 0.16);

  // 4. Galloping horse in flying cantilever ("galope tendido")
  // Barrel chest, ribcage, and muscular croup
  add(new SphereGeometry(1, 12, 8).scale(2.45, 1.02, 0.78).rotateZ(0.36), bronzeMid, 0.15, 6.45, 0);
  ball(bronzePatina, 1.35, 6.95, 0, 1.05, 0.88, 0.72);
  ball(bronzeMid, -1.15, 6.02, 0, 0.98, 0.82, 0.68);

  // Arched neck, sculpted mane planes, head, and open muzzle
  link(bronzePatina, [1.15, 7.05, 0], [2.68, 9.18, 0], 0.78, 0.46);
  // Arenas Betancourt's characteristic jagged bronze mane fins along the neck
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const mx = 1.25 + t * 1.2;
    const my = 7.55 + t * 1.55;
    add(new BoxGeometry(0.58, 0.28, 0.12).rotateZ(0.65), bronzeHighlight, mx, my, 0);
  }
  ball(bronzePatina, 3.05, 9.32, 0, 0.86, 0.46, 0.42);
  ball(bronzeMid, 3.68, 9.08, 0, 0.52, 0.31, 0.34);
  for (const side of [-1, 1]) {
    const z = side * 0.46;
    // Ears
    link(bronzeHighlight, [2.82, 9.55, z * 0.45], [2.98, 10.12, z * 0.55], 0.16, 0.04);
    // Extended hind legs thrust backward
    link(bronzeDark, [-1.45, 5.92, z], [-2.55, 5.12, z * 1.15], 0.38, 0.22);
    link(bronzeMid, [-2.55, 5.12, z * 1.15], [-3.45, 4.55, z * 1.22], 0.22, 0.16);
    link(bronzePatina, [-3.45, 4.55, z * 1.22], [-3.72, 4.22, z * 1.22], 0.17, 0.2);
    // Lunging forelegs reaching forward over the void
    link(bronzePatina, [1.55, 7.02, z], [3.15, 7.42 + side * 0.24, z * 1.05], 0.33, 0.2);
    link(bronzeMid, [3.15, 7.42 + side * 0.24, z * 1.05], [3.85, 6.72 + side * 0.22, z * 1.1], 0.2, 0.16);
    link(bronzeHighlight, [3.85, 6.72 + side * 0.22, z * 1.1], [3.55, 6.32 + side * 0.22, z * 1.1], 0.17, 0.21);
  }

  // Sweeping horizontal bronze tail streaming backward (-X)
  link(bronzeMid, [-1.95, 5.95, 0], [-3.65, 5.88, 0.08], 0.36, 0.28);
  link(bronzePatina, [-3.65, 5.88, 0.08], [-4.85, 5.62, 0.16], 0.28, 0.14);
  link(bronzeHighlight, [-4.85, 5.62, 0.16], [-5.45, 5.38, 0.22], 0.14, 0.04);

  // 5. Naked rider (Bolívar-Prometeo) leaning forward with the overhead torch of liberty
  ball(bronzeMid, 0.15, 7.55, 0, 0.48, 0.44, 0.42);
  link(bronzePatina, [0.18, 7.62, 0], [0.72, 9.28, 0], 0.46, 0.56);
  ball(bronzeHighlight, 0.92, 9.82, 0, 0.38, 0.48, 0.36);

  // Left arm flung back for dynamic equilibrium
  link(bronzeMid, [0.58, 9.08, -0.44], [-0.45, 9.35, -0.95], 0.24, 0.16);
  link(bronzePatina, [-0.45, 9.35, -0.95], [-1.28, 9.68, -1.18], 0.16, 0.12);

  // Right arm raised forward holding the Prometheus torch high above the horse
  link(bronzePatina, [0.78, 9.18, 0.42], [1.62, 10.35, 0.48], 0.25, 0.18);
  link(bronzeHighlight, [1.62, 10.35, 0.48], [2.22, 11.55, 0.32], 0.18, 0.14);

  // Torch handle and sculpted wind-swept flame streaming backward from the raised hand
  link(bronzeDark, [2.18, 11.25, 0.32], [2.32, 12.15, 0.28], 0.12, 0.16);
  link(flameGold, [2.3, 12.05, 0.28], [1.55, 13.35, 0.18], 0.42, 0.18);
  link(flameBright, [1.95, 12.45, 0.24], [0.95, 13.95, 0.12], 0.3, 0.05);
  link(flameGold, [2.15, 12.25, 0.34], [1.35, 13.15, 0.38], 0.26, 0.06);

  // Rider legs gripping the horse's flanks
  for (const side of [-1, 1]) {
    link(bronzeMid, [0.22, 7.52, side * 0.32], [0.78, 6.82, side * 0.82], 0.28, 0.2);
    link(bronzeDark, [0.78, 6.82, side * 0.82], [0.25, 6.02, side * 0.78], 0.2, 0.14);
  }

  return finish();
}

/**
 * Catedral de Nuestra Señora de la Pobreza, unit-sized and facing local +Z (Calle 20 / Plaza de Bolívar).
 * Reproduces the exposed terracotta brick facade, three arched portals with timber doors, rose window,
 * cathedral clock, flanking belfry towers, taller central octagonal bell-lantern tower, basilica clerestory,
 * pitched clay-tile roof, and central crossing dome.
 */
export function buildCathedralGeometry(foundationDepth: number): BufferGeometry {
  const { add, box, ball, link, finish } = sculpture();
  const brick = "#a45538";
  const darkBrick = "#823e28";
  const deepBrick = "#69301e";
  const cream = "#e6d8b8";
  const stoneTrim = "#cfc0a3";
  const plinthStone = "#b4a38f";
  const stepStone = "#c8b9a6";
  const roof = "#863b2b";
  const roofRidge = "#9c4836";
  const windowDark = "#334144";
  const timberDoor = "#4a2c1d";
  const copperDome = "#6d7d73";
  const crossIron = "#433d38";

  // 1. Stepped stone foundation plinth and front atrium stairs (sinks to -foundationDepth on slopes)
  const plinthTop = 0.065;
  box(plinthStone, 0, (plinthTop - foundationDepth) / 2, -0.01, 0.98, plinthTop + foundationDepth, 0.98);
  box(stepStone, 0, (plinthTop * 0.7 - foundationDepth) / 2, 0.485, 0.88, plinthTop * 0.7 + foundationDepth, 0.04);
  box(cream, 0, (plinthTop * 0.4 - foundationDepth) / 2, 0.498, 0.78, plinthTop * 0.4 + foundationDepth, 0.03);

  // 2. Central basilica nave, clerestory, and flanking side aisles
  box(brick, 0, 0.285, -0.045, 0.64, 0.46, 0.87);
  for (const side of [-1, 1]) {
    const x = side * 0.36;
    box(darkBrick, x, 0.21, -0.035, 0.24, 0.38, 0.86);
    box(roof, x, 0.412, -0.035, 0.255, 0.032, 0.87);
    // Side aisle buttresses and arched stained-glass windows along Carrera 7 and Calle 20 flanks
    for (let i = 0; i < 6; i++) {
      const z = -0.38 + i * 0.145;
      box(deepBrick, side * 0.482, 0.21, z, 0.018, 0.36, 0.028);
      box(cream, side * 0.481, 0.24, z + 0.07, 0.012, 0.16, 0.048);
      box(windowDark, side * 0.484, 0.24, z + 0.07, 0.01, 0.13, 0.034);
      // Clerestory windows on the upper nave wall
      box(cream, side * 0.322, 0.44, z + 0.07, 0.012, 0.09, 0.042);
      box(windowDark, side * 0.325, 0.44, z + 0.07, 0.01, 0.07, 0.03);
    }
  }

  // Pitched clay-tile nave gable roof and ridge beam
  const gable = new Shape().moveTo(-0.33, 0).lineTo(0.33, 0).lineTo(0, 0.155).closePath();
  add(new ExtrudeGeometry(gable, { depth: 0.9, bevelEnabled: false }), roof, 0, 0.51, -0.485);
  box(roofRidge, 0, 0.665, -0.035, 0.028, 0.022, 0.9);

  // Rear apse / presbytery volume at the western end (-Z)
  add(new CylinderGeometry(0.24, 0.26, 0.44, 10), darkBrick, 0, 0.27, -0.46);
  ball(roof, 0, 0.49, -0.46, 0.25, 0.08, 0.25);

  // 3. Central crossing dome (cúpula del crucero) over the nave
  add(new CylinderGeometry(0.14, 0.15, 0.14, 8), cream, 0, 0.63, -0.16);
  ball(copperDome, 0, 0.71, -0.16, 0.145, 0.095, 0.145);
  add(new CylinderGeometry(0.035, 0.04, 0.06, 8), cream, 0, 0.81, -0.16);
  box(crossIron, 0, 0.86, -0.16, 0.008, 0.055, 0.008);
  box(crossIron, 0, 0.87, -0.16, 0.036, 0.009, 0.008);

  // 4. East principal facade facing Plaza de Bolívar (+Z)
  const front = 0.485;
  const arch = (x: number, y: number, width: number, height: number, z: number, color: string, depth = 0.007) => {
    const shape = new Shape().moveTo(-width / 2, 0).lineTo(width / 2, 0).lineTo(width / 2, height * 0.72);
    shape.absellipse(0, height * 0.72, width / 2, height * 0.28, 0, Math.PI, false, 0);
    shape.lineTo(-width / 2, 0).closePath();
    add(new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 }), color, x, y, z);
  };

  box(brick, 0, 0.305, 0.422, 0.96, 0.56, 0.13);
  // Horizontal stone stringcourses and upper cornice
  box(stoneTrim, 0, 0.38, front + 0.004, 0.965, 0.018, 0.018);
  box(cream, 0, 0.495, front + 0.006, 0.975, 0.034, 0.024);
  box(brick, 0, 0.545, 0.435, 0.92, 0.075, 0.1);
  box(cream, 0, 0.585, front + 0.004, 0.94, 0.022, 0.022);

  // Three Romanesque arched portals with stone archivolts and timber doors
  for (const x of [-0.31, 0, 0.31]) {
    const isCenter = x === 0;
    const width = isCenter ? 0.22 : 0.175;
    const height = isCenter ? 0.35 : 0.31;
    arch(x, 0.04, width + 0.056, height + 0.025, front + 0.003, cream, 0.009);
    arch(x, 0.04, width + 0.028, height + 0.01, front + 0.009, stoneTrim, 0.008);
    arch(x, 0.042, width, height, front + 0.014, timberDoor, 0.007);
    // Central door leaf divider and transoms
    box(cream, x, 0.042 + height * 0.36, front + 0.022, 0.008, height * 0.72, 0.005);
    box(stoneTrim, x, 0.042 + height * 0.7, front + 0.022, width * 0.94, 0.01, 0.005);
  }

  // Four vertical brick buttress-pilasters with stone bases and capitals
  for (const x of [-0.45, -0.16, 0.16, 0.45]) {
    box(cream, x, 0.08, front + 0.014, 0.064, 0.04, 0.034);
    box(darkBrick, x, 0.285, front + 0.014, 0.052, 0.41, 0.028);
    box(cream, x, 0.495, front + 0.014, 0.068, 0.028, 0.038);
    box(cream, x, 0.605, front + 0.012, 0.054, 0.036, 0.03);
  }

  // Rose window above the central portal + circular cathedral clock
  ball(cream, 0, 0.445, front + 0.012, 0.072, 0.066, 0.01);
  ball(windowDark, 0, 0.445, front + 0.018, 0.056, 0.051, 0.01);
  box(cream, 0, 0.445, front + 0.025, 0.1, 0.006, 0.005);
  box(cream, 0, 0.445, front + 0.025, 0.006, 0.09, 0.005);

  // Cathedral clock dial in the upper central frieze
  ball(cream, 0, 0.555, front + 0.012, 0.054, 0.05, 0.01);
  ball("#f7f2e4", 0, 0.555, front + 0.018, 0.042, 0.039, 0.01);
  link(crossIron, [0, 0.555, front + 0.028], [0, 0.582, front + 0.028], 0.004, 0.003);
  link(crossIron, [0, 0.555, front + 0.028], [0.022, 0.555, front + 0.028], 0.004, 0.003);

  // 5. Flanking belfry towers (x = ±0.36) and taller central octagonal bell-lantern tower (x = 0)
  for (const [x, top, size] of [
    [-0.36, 0.84, 0.18],
    [0, 0.97, 0.23],
    [0.36, 0.84, 0.18],
  ] as const) {
    const isCenter = x === 0;
    const baseH = top - 0.64;
    const cy = (0.57 + top - 0.07) / 2;
    if (isCenter) {
      // Octagonal central clock-and-bell tower drum
      add(new CylinderGeometry(size * 0.56, size * 0.6, baseH, 8).rotateY(Math.PI / 8), cream, x, cy, 0.365);
      box(stoneTrim, x, top - 0.095, 0.365, size * 1.05, 0.02, 0.175);
    } else {
      box(cream, x, cy, 0.365, size, baseH, 0.16);
      box(stoneTrim, x, top - 0.095, 0.365, size * 1.08, 0.018, 0.172);
    }
    // Arched belfry louver openings
    arch(x, 0.592, size * 0.42, (top - 0.68) * 0.72, 0.448, windowDark);
    // Cupola and summit cross (reaches y = 1.00 for the central tower, preserving max height = building.height)
    ball(isCenter ? copperDome : cream, x, top - 0.073, 0.365, size * 0.54, 0.048, 0.092);
    box(crossIron, x, top - 0.004, 0.365, 0.009, 0.068, 0.008);
    box(crossIron, x, top + 0.006, 0.365, 0.047, 0.01, 0.008);
  }

  return finish();
}
