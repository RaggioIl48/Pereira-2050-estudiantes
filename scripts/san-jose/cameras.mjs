// Camera poses in world metres (x east, z south). The second component of `eye`/`look` is a height
// over the local ground.
export const CAMERAS = {
  aerial: { eye: [250, 190, 820], look: [345, 0, 620], fov: 50 },
  plan: { eye: [345.01, 420, 640.01], look: [345, 0, 640], fov: 40 },
  "church-front": { eye: [366, 3, 560], look: [346, 11, 553], fov: 78 },
  "church-northeast": { eye: [374, 14, 515], look: [336, 9, 549], fov: 62 },
  "church-west": { eye: [235, 6, 525], look: [310, 10, 542], fov: 55 },
  "church-south": { eye: [352, 14, 592], look: [320, 10, 546], fov: 60 },
  "church-hotel": { eye: [235, 22, 520], look: [320, 12, 590], fov: 60 },
  "church-hotel-east": { eye: [392, 30, 588], look: [315, 10, 578], fov: 60 },
  movich: { eye: [372, 5, 590], look: [308, 16, 614], fov: 65 },
  "plaza-east": { eye: [366, 6, 722], look: [330, 8, 688], fov: 75 },
  "plaza-south": { eye: [330, 10, 800], look: [300, 8, 740], fov: 62 },
  "plaza-aerial": { eye: [410, 55, 730], look: [305, 0, 695], fov: 55 },
  "plaza-southwest": { eye: [200, 20, 800], look: [300, 6, 705], fov: 60 },
  circunvalar: { eye: [531, 4, 640], look: [462, 7, 615], fov: 70 },
  mcdonalds: { eye: [450, 3, 626], look: [483, 5, 590], fov: 68 },
  invico: { eye: [468, 3, 615], look: [478, 11, 658], fov: 62 },
  "invico-aerial": { eye: [430, 45, 590], look: [476, 15, 652], fov: 55 },
};
