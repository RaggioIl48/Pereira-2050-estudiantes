import { describe, expect, it } from "vitest";
import { buildRoadMesh } from "../../../../src/domain/geometry/roadMesh";
import { Road } from "../../../../src/domain/types";

const road: Road = {
  id: "r",
  type: "avenida",
  width: 12,
  nodes: [
    { id: "a", position: { x: 0, z: 0 } },
    { id: "b", position: { x: 100, z: 0 } },
  ],
};

describe("road appearance", () => {
  it("conforms across the width so a transverse terrain ridge cannot cut through the pavement", () => {
    const ground = (_x: number,z: number) => Math.max(0,4-Math.abs(z)*2/3);
    const mesh=buildRoadMesh([road],new Map(),ground);
    for (let i=0;i<mesh.indices.length;i+=3) {
      const points=Array.from(mesh.indices.slice(i,i+3),index=>Array.from(mesh.positions.slice(index*3,index*3+3)));
      const mean=(axis:number)=>points.reduce((sum,p)=>sum+p[axis],0)/3;
      expect(mean(1)).toBeGreaterThanOrEqual(ground(mean(0),mean(2))+0.20);
    }
  });
  it("keeps a right-angle bend free of folded or collapsed surface triangles", () => {
    const bent={...road,nodes:[{id:"a",position:{x:0,z:0}},{id:"b",position:{x:20,z:0}},{id:"c",position:{x:20,z:20}}]};
    const mesh=buildRoadMesh([bent],new Map(),()=>0);
    for(let i=0;i<mesh.indices.length;i+=3) {
      const p=Array.from(mesh.indices.slice(i,i+3),v=>[mesh.positions[v*3],mesh.positions[v*3+2]]);
      expect((p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[2][0]-p[0][0])*(p[1][1]-p[0][1])).toBeLessThan(-0.001);
    }
  });
  it("keeps straight pavement at its declared width before a sharp clamped bend", () => {
    const bent={...road,nodes:[{id:"a",position:{x:0,z:0}},{id:"b",position:{x:100,z:0}},
      {id:"c",position:{x:29.28932188,z:70.71067812}}]};
    const mesh=buildRoadMesh([bent],new Map(),()=>0);
    const zs:number[]=[];
    for(let i=0;i<mesh.positions.length;i+=3) {
      const x=mesh.positions[i], z=mesh.positions[i+2];
      if(x>40&&x<60&&Math.abs(z)<10) zs.push(z);
    }
    expect(Math.max(...zs)).toBeCloseTo(6);
    expect(Math.min(...zs)).toBeCloseTo(-6);
  });
  it("adds contrasting edges and dashed centre markings in the same mesh", () => {
    const plain = buildRoadMesh([road], new Map(), () => 0);
    const detailed = buildRoadMesh([road], new Map(), () => 0, true);
    expect(detailed.positions.length).toBeGreaterThan(plain.positions.length);
    expect(Math.max(...detailed.colors)).toBeGreaterThan(0.8);
    const centres = [];
    for (let i = plain.positions.length; i < detailed.positions.length; i += 3) {
      if (Math.abs(detailed.positions[i + 2]) < 0.2) centres.push(detailed.positions[i]);
    }
    expect(centres.length).toBeGreaterThan(0);
    expect(Math.min(...centres)).toBeGreaterThan(0);
    expect(Math.max(...centres)).toBeLessThan(100);
  });

  it("keeps markings on elevated bridge decks and skips centre stripes on footways", () => {
    const decks = new Map([
      ["a", 20],
      ["b", 20],
    ]);
    const bridge = buildRoadMesh([{ ...road, bridge: true }], decks, () => -40, true);
    const ys = Array.from(bridge.positions).filter((_, i) => i % 3 === 1);
    expect(Math.min(...ys)).toBe(20);
    expect(Math.max(...ys)).toBeLessThan(20.1);
    const foot = buildRoadMesh([{ ...road, type: "peatonal", width: 4 }], new Map(), () => 0, true);
    expect(Math.max(...foot.colors)).toBeLessThan(0.9);
  });
});
