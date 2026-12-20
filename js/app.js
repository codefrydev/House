import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

// Dimensions in feet (X: width 0..38, Z: depth 0..59.8333, Y: height)
const PLOT_W = 38.0;
const PLOT_D = 59.8333;
const HOUSE_D = 47.8333;

const BASE_H = 1.0;
const PATIO_H = 0.85;
const WALL_H = 10.0;
const DOOR_H = 8.0;
const WIN_SILL = 3.5;
const WIN_HEAD = 8.0;
const VENT_SILL = 6.0;
const VENT_HEAD = 8.0;
const EXT_T = 0.75;

// Scene setup (clean neutral grey architectural studio)
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x26272b);

const groundPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(300, 300),
  new THREE.ShadowMaterial({ opacity: 0.28 })
);
groundPlane.rotation.x = -Math.PI / 2;
groundPlane.position.set(PLOT_W / 2, -0.02, PLOT_D / 2);
groundPlane.receiveShadow = true;
scene.add(groundPlane);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 1.0, 400);
camera.position.set(19, 88, 30.01);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.localClippingEnabled = true;
const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 28.0);
renderer.clippingPlanes = [clipPlane];
container.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
labelRenderer.domElement.style.position = 'fixed';
labelRenderer.domElement.style.top = '0';
labelRenderer.domElement.style.left = '0';
labelRenderer.domElement.style.pointerEvents = 'none';
container.appendChild(labelRenderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(PLOT_W / 2, 0, PLOT_D / 2);
controls.update();

// Lighting
const hemi = new THREE.HemisphereLight(0xfff8f0, 0x334155, 1.05);
scene.add(hemi);

const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
dirLight.position.set(42, 68, 52);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.left = -40;
dirLight.shadow.camera.right = 40;
dirLight.shadow.camera.top = 45;
dirLight.shadow.camera.bottom = -45;
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);

const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.45);
fillLight.position.set(-30, 28, -20);
scene.add(fillLight);

// Procedural Textures
function makeCanvasTexture(drawFn, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  drawFn(ctx, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const woodTex = makeCanvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#b9834f';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(120,68,28,0.16)' : 'rgba(255,220,180,0.10)';
    ctx.fillRect(0, i * 32, w, 30);
    ctx.fillStyle = 'rgba(60,30,10,0.28)';
    ctx.fillRect(0, i * 32 + 30, w, 2);
  }
}, 3, 3);

const marbleTex = makeCanvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#efe9dc';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(180,168,148,0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= w; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 0; y <= h; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
}, 5, 5);

const bathTileTex = makeCanvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#7ea3b8';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= w; x += 32) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 0; y <= h; y += 32) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
}, 2, 2);

const paverTex = makeCanvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#8d7b74';
  ctx.fillRect(0, 0, w, h);
  const colors = ['#b47b69', '#9b8e85', '#c5927c', '#7c7672'];
  for (let y = 0; y < h; y += 32) {
    for (let x = 0; x < w; x += 64) {
      ctx.fillStyle = colors[((x / 64 + y / 32) | 0) % colors.length];
      ctx.fillRect(x + 2 + ((y / 32) % 2) * 16, y + 2, 60, 28);
    }
  }
}, 6, 3);

// Materials
const matExtWall = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78 });
const matIntWall = new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.85 });
const matSlab = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9 });
const matWoodFloor = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.65, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
const matMarble = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
const matBathFloor = new THREE.MeshStandardMaterial({ map: bathTileTex, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
const matPaver = new THREE.MeshStandardMaterial({ map: paverTex, roughness: 0.85 });
const matWoodDark = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.6 });
const matWoodMed = new THREE.MeshStandardMaterial({ color: 0x8d5b34, roughness: 0.6 });
const matGlass = new THREE.MeshPhysicalMaterial({
  color: 0xbae6fd, transparent: true, opacity: 0.45, roughness: 0.1, metalness: 0.1
});
const matFrame = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 });
const matPlant = new THREE.MeshStandardMaterial({ color: 0x3f8f47, roughness: 0.85 });
const matClay = new THREE.MeshStandardMaterial({ color: 0xe2dfd7, roughness: 0.65 });

// Groups
const rootGroup = new THREE.Group();
const structureGroup = new THREE.Group();
const wallCutawayGroup = new THREE.Group(); // Walls that scale with cutaway slider
const furnitureGroup = new THREE.Group();
const doorsGroup = new THREE.Group();
const floor2Group = new THREE.Group();
const roofGroup = new THREE.Group();
const mumtyGroup = new THREE.Group();
const columnsGroup = new THREE.Group();
const labelsGroup = new THREE.Group();

structureGroup.add(wallCutawayGroup);
rootGroup.add(structureGroup);
rootGroup.add(furnitureGroup);
rootGroup.add(doorsGroup);
floor2Group.visible = false;
roofGroup.visible = false;
mumtyGroup.visible = false;
columnsGroup.visible = false;
scene.add(rootGroup);
scene.add(floor2Group);
scene.add(roofGroup);
scene.add(mumtyGroup);
scene.add(columnsGroup);
labelsGroup.visible = true;
scene.add(labelsGroup);

const originalMaterials = new Map();

// Helper: add axis-aligned box (x0..x1, y0..y1 in floorplan coords -> X, Z in Three.js; z0..z1 -> Y in Three.js)
function addBox(parent, x0, y0, z0, x1, y1, z1, mat) {
  const w = x1 - x0;
  const d = y1 - y0;
  const h = z1 - z0;
  if (w <= 0 || d <= 0 || h <= 0) return null;
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x0 + w / 2, z0 + h / 2, y0 + d / 2);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  originalMaterials.set(mesh, mat);
  return mesh;
}

function addWallX(x0, x1, y0, y1, mat, openings = [], zBot = BASE_H, zTop = WALL_H) {
  if (!openings.length) {
    addBox(wallCutawayGroup, x0, y0, zBot, x1, y1, zTop, mat);
    return;
  }
  const ops = [...openings].sort((a, b) => a[0] - b[0]);
  let cx = x0;
  for (const [ox0, ox1, oz0, oz1] of ops) {
    const a = Math.max(cx, ox0);
    const b = Math.min(x1, ox1);
    if (a > cx) addBox(wallCutawayGroup, cx, y0, zBot, a, y1, zTop, mat);
    if (b > a) {
      if (oz0 > zBot) addBox(wallCutawayGroup, a, y0, zBot, b, y1, oz0, mat);
      if (oz1 < zTop) addBox(wallCutawayGroup, a, y0, oz1, b, y1, zTop, mat);
    }
    cx = Math.max(cx, b);
  }
  if (cx < x1) addBox(wallCutawayGroup, cx, y0, zBot, x1, y1, zTop, mat);
}

function addWallY(x0, x1, y0, y1, mat, openings = [], zBot = BASE_H, zTop = WALL_H) {
  if (!openings.length) {
    addBox(wallCutawayGroup, x0, y0, zBot, x1, y1, zTop, mat);
    return;
  }
  const ops = [...openings].sort((a, b) => a[0] - b[0]);
  let cy = y0;
  for (const [oy0, oy1, oz0, oz1] of ops) {
    const a = Math.max(cy, oy0);
    const b = Math.min(y1, oy1);
    if (a > cy) addBox(wallCutawayGroup, x0, cy, zBot, x1, a, zTop, mat);
    if (b > a) {
      if (oz0 > zBot) addBox(wallCutawayGroup, x0, a, zBot, x1, b, oz0, mat);
      if (oz1 < zTop) addBox(wallCutawayGroup, x0, a, oz1, x1, b, zTop, mat);
    }
    cy = Math.max(cy, b);
  }
  if (cy < y1) addBox(wallCutawayGroup, x0, cy, zBot, x1, y1, zTop, mat);
}

function addWindowX(x0, x1, y0, y1, z0, z1) {
  const ym = (y0 + y1) / 2;
  const ft = 0.35;
  addBox(structureGroup, x0, ym - ft / 2, z0, x1, ym + ft / 2, z0 + 0.25, matFrame);
  addBox(structureGroup, x0, ym - ft / 2, z1 - 0.25, x1, ym + ft / 2, z1, matFrame);
  addBox(structureGroup, x0, ym - ft / 2, z0, x0 + 0.25, ym + ft / 2, z1, matFrame);
  addBox(structureGroup, x1 - 0.25, ym - ft / 2, z0, x1, ym + ft / 2, z1, matFrame);
  const xm = (x0 + x1) / 2;
  addBox(structureGroup, xm - 0.15, ym - ft / 2, z0, xm + 0.15, ym + ft / 2, z1, matFrame);
  addBox(doorsGroup, x0 + 0.25, ym - 0.06, z0 + 0.25, x1 - 0.25, ym + 0.06, z1 - 0.25, matGlass);
}

function addWindowY(x0, x1, y0, y1, z0, z1) {
  const xm = (x0 + x1) / 2;
  const ft = 0.35;
  addBox(structureGroup, xm - ft / 2, y0, z0, xm + ft / 2, y1, z0 + 0.25, matFrame);
  addBox(structureGroup, xm - ft / 2, y0, z1 - 0.25, xm + ft / 2, y1, z1, matFrame);
  addBox(structureGroup, xm - ft / 2, y0, z0, xm + ft / 2, y0 + 0.25, z1, matFrame);
  addBox(structureGroup, xm - ft / 2, y1 - 0.25, z0, xm + ft / 2, y1, z1, matFrame);
  const ym = (y0 + y1) / 2;
  addBox(structureGroup, xm - ft / 2, ym - 0.15, z0, xm + ft / 2, ym + 0.15, z1, matFrame);
  addBox(doorsGroup, xm - 0.06, y0 + 0.25, z0 + 0.25, xm + 0.06, y1 - 0.25, z1 - 0.25, matGlass);
}

// 1. Base Slabs & Room Floor Overlays
addBox(structureGroup, 0, 0, 0, PLOT_W, HOUSE_D, BASE_H, matSlab);
addBox(structureGroup, 0, HOUSE_D, 0, PLOT_W, PLOT_D, PATIO_H, matPaver);
addBox(structureGroup, 15.5, HOUSE_D, PATIO_H, 22.5, HOUSE_D + 1.6, BASE_H, matSlab);

// Visual floor finishes (non-overlapping overlays cleanly above BASE_H)
function addFloor(x0, y0, x1, y1, mat) {
  addBox(doorsGroup, x0, y0, BASE_H + 0.02, x1, y1, BASE_H + 0.06, mat);
}
addFloor(0.75, 0.75, 13.75, 11.75, matWoodFloor);   // Bed 3
addFloor(24.25, 0.75, 37.25, 11.75, matWoodFloor);  // Bed 4
addFloor(0.75, 36.08, 13.75, 47.08, matWoodFloor);  // Bed 1
addFloor(24.25, 36.08, 37.25, 47.08, matWoodFloor); // Bed 2 (13'-0" x 11'-0")
addFloor(27.25, 28.75, 37.25, 36.08, matWoodFloor); // Study Nook (10'-0" x 7'-4")
addFloor(14.25, 0.75, 23.75, 7.83, matBathFloor);   // Att Toilets
addFloor(26.25, 12.25, 30.75, 18.75, matBathFloor); // Common Toilet

// Marble / Tile areas (split cleanly with zero overlap)
addFloor(7.75, 12.25, 25.75, 21.75, matMarble);     // Upper Living Hall (beside Kitchen 2)
addFloor(0.75, 21.75, 25.75, 30.08, matMarble);     // Prayer Alcove + Living/Dining Hall
addFloor(5.75, 30.08, 13.75, 35.58, matMarble);     // Lower Hall beside Puja Room
addFloor(14.25, 30.08, 23.75, 47.08, matMarble);    // Staircase & Entrance Foyer
addFloor(23.75, 30.08, 26.75, 35.58, matMarble);    // Hallway right (leads to horizontal D1)
addFloor(0.75, 12.25, 7.25, 21.25, matMarble);      // Kitchen 2 (6'-6" x 9'-0")
addFloor(0.75, 30.58, 5.25, 35.58, matMarble);      // Puja Room (4'-6" x 5'-0")
addFloor(26.25, 19.25, 37.25, 28.25, matMarble);    // Kitchen 1 (11'-0" x 9'-0")
addFloor(31.25, 12.25, 37.25, 18.25, matMarble);    // Utility (6'-0" x 6'-0")

// 2. Exterior Walls
const backOps = [
  [4.5, 9.5, WIN_SILL, WIN_HEAD],
  [15.5, 17.5, VENT_SILL, VENT_HEAD],
  [20.5, 22.5, VENT_SILL, VENT_HEAD],
  [28.5, 33.5, WIN_SILL, WIN_HEAD],
];
addWallX(0, PLOT_W, 0, EXT_T, matExtWall, backOps);
backOps.forEach(([a, b, z0, z1]) => addWindowX(a, b, 0, EXT_T, z0, z1));

const leftOps = [
  [3.75, 8.75, WIN_SILL, WIN_HEAD],
  [14.5, 19.0, WIN_SILL, WIN_HEAD],
  [39.0, 44.0, WIN_SILL, WIN_HEAD],
];
addWallY(0, EXT_T, EXT_T, HOUSE_D - EXT_T, matExtWall, leftOps);
leftOps.forEach(([a, b, z0, z1]) => addWindowY(0, EXT_T, a, b, z0, z1));

const rightOps = [
  [3.75, 8.75, WIN_SILL, WIN_HEAD],
  [14.0, 16.5, VENT_SILL, VENT_HEAD],
  [21.5, 25.5, WIN_SILL, WIN_HEAD],
  [39.0, 44.0, WIN_SILL, WIN_HEAD],
];
addWallY(PLOT_W - EXT_T, PLOT_W, EXT_T, HOUSE_D - EXT_T, matExtWall, rightOps);
rightOps.forEach(([a, b, z0, z1]) => addWindowY(PLOT_W - EXT_T, PLOT_W, a, b, z0, z1));

const frontOps = [
  [4.5, 10.0, WIN_SILL, WIN_HEAD],
  [16.5, 21.5, BASE_H, DOOR_H],
  [28.0, 33.5, WIN_SILL, WIN_HEAD],
];
addWallX(0, PLOT_W, HOUSE_D - EXT_T, HOUSE_D, matExtWall, frontOps);
addWindowX(4.5, 10.0, HOUSE_D - EXT_T, HOUSE_D, WIN_SILL, WIN_HEAD);
addWindowX(28.0, 33.5, HOUSE_D - EXT_T, HOUSE_D, WIN_SILL, WIN_HEAD);

// Double Front Entrance Doors (partially open!)
addBox(doorsGroup, 16.5, HOUSE_D - 2.3, BASE_H, 16.75, HOUSE_D - 0.1, DOOR_H, matWoodDark);
addBox(doorsGroup, 21.25, HOUSE_D - 2.3, BASE_H, 21.5, HOUSE_D - 0.1, DOOR_H, matWoodDark);

// Interior Door Leaves (open into rooms so every doorway is clearly visible)
addBox(doorsGroup, 13.55, 9.4, BASE_H, 13.75, 11.75, DOOR_H, matWoodDark);   // Bed 3 D2 (hinged at right corner)
addBox(doorsGroup, 23.3, 9.4, BASE_H, 23.5, 11.75, DOOR_H, matWoodDark);     // Bed 4 D1 (in vestibule, hinged at right)
addBox(doorsGroup, 14.75, 5.5, BASE_H, 14.95, 7.83, DOOR_H, matWoodDark);    // Att Toilet 1 D3
addBox(doorsGroup, 23.05, 5.5, BASE_H, 23.25, 7.83, DOOR_H, matWoodDark);    // Att Toilet 2 D3
addBox(doorsGroup, 26.25, 12.6, BASE_H, 28.6, 12.8, DOOR_H, matWoodDark);    // Common Toilet D3
addBox(doorsGroup, 31.75, 15.9, BASE_H, 31.95, 18.25, DOOR_H, matWoodDark);  // Utility D3
addBox(doorsGroup, 4.9, 18.2, BASE_H, 7.25, 18.4, DOOR_H, matWoodDark);       // Kitchen 2 D2 (on right wall, opening inward)
addBox(doorsGroup, 11.0, 36.08, BASE_H, 11.2, 38.5, DOOR_H, matWoodDark);    // Bed 1 D1
addBox(doorsGroup, 24.25, 36.08, BASE_H, 24.45, 38.58, DOOR_H, matWoodDark);   // Bed 2 D1 (horizontal door, hinged at left)

// 3. Interior Walls
addWallY(13.75, 14.25, EXT_T, 8.33, matIntWall);  // Open vestibule y=8.33..11.75
addWallY(18.75, 19.25, EXT_T, 11.75, matIntWall);
addWallY(23.75, 24.25, EXT_T, 8.33, matIntWall);  // Open vestibule y=8.33..11.75

addWallX(14.25, 18.75, 7.83, 8.33, matIntWall, [[14.75, 17.25, BASE_H, DOOR_H]]);
addWallX(19.25, 23.75, 7.83, 8.33, matIntWall, [[20.75, 23.25, BASE_H, DOOR_H]]);

addWallX(EXT_T, PLOT_W - EXT_T, 11.75, 12.25, matIntWall, [
  [11.25, 13.75, BASE_H, DOOR_H],  // Bed 3 D2
  [21.0, 23.5, BASE_H, DOOR_H],    // Bed 4 D1 (in vestibule)
]);
addWallY(14.25, 14.75, 12.25, 14.0, matIntWall);

// Left Wing: Kitchen 2 (6'-6" x 9'-0" at top) & Puja Room (4'-6" x 5'-0" at bottom)
addWallyPuja();
function addWallyPuja() {
  addWallY(7.25, 7.75, 12.25, 21.75, matIntWall, [[18.2, 20.7, BASE_H, DOOR_H]]);
  addWallX(EXT_T, 7.25, 21.25, 21.75, matIntWall);
  addWallX(EXT_T, 5.25, 30.08, 30.58, matIntWall);
  addWallY(5.25, 5.75, 30.08, 35.58, matIntWall, [[31.0, 34.8, BASE_H, DOOR_H + 0.5]]);
}

// Right Wing (Common Toilet 4'-6" x 6'-6", Utility 6'-0" x 6'-0", Kitchen 1 11'-0" x 9'-0")
addWallY(25.75, 26.25, 12.25, 19.25, matIntWall, [[12.6, 15.1, BASE_H, DOOR_H]]);
addWallY(30.75, 31.25, 12.25, 18.75, matIntWall);
addWallX(26.25, 31.25, 18.75, 19.25, matIntWall);
addWallX(31.25, PLOT_W - EXT_T, 18.25, 18.75, matIntWall, [[31.75, 34.25, BASE_H, DOOR_H]]);
addWallY(25.75, 26.25, 19.25, 28.75, matIntWall, [[22.5, 27.5, BASE_H, DOOR_H + 0.5]]);
addWallX(26.25, PLOT_W - EXT_T, 28.25, 28.75, matIntWall);

// Front Row
addWallX(EXT_T, 13.75, 35.58, 36.08, matIntWall, [[11.0, 13.6, BASE_H, DOOR_H]]);
addWallY(13.75, 14.25, 30.08, HOUSE_D - EXT_T, matIntWall);
addWallX(14.25, 20.25, 40.58, 41.08, matIntWall);

// Staircase steps
const nSteps = 8;
for (let i = 0; i < nSteps; i++) {
  const sy1 = 40.58 - i * (7.0 / nSteps);
  const sy0 = sy1 - (7.0 / nSteps);
  const sz1 = BASE_H + (i + 1) * (4.5 / nSteps);
  addBox(structureGroup, 17.25, sy0, BASE_H, 20.25, sy1, sz1, matWoodMed);
}
addBox(structureGroup, 14.25, 30.08, BASE_H, 20.25, 33.58, BASE_H + 4.5, matWoodMed);
for (let i = 0; i < nSteps; i++) {
  const sy0 = 33.58 + i * (7.0 / nSteps);
  const sy1 = sy0 + (7.0 / nSteps);
  const sz1 = BASE_H + 4.5 + (i + 1) * (4.5 / nSteps);
  addBox(structureGroup, 14.25, sy0, BASE_H, 17.25, sy1, sz1, matWoodMed);
}

// Bedroom 2 + Study Nook (D1 door is horizontal at y=35.58..36.08, x=24.25..26.75)
addWallY(23.75, 24.25, 35.58, HOUSE_D - EXT_T, matIntWall);
addWallY(26.75, 27.25, 28.75, 36.08, matIntWall);
addWallX(24.25, 26.75, 35.58, 36.08, matIntWall, [[24.25, 26.75, BASE_H, DOOR_H]]);

// Front Boundary Walls & Planters
const WALL_LOW_H = PATIO_H + 2.2;
addBox(structureGroup, 0, HOUSE_D, PATIO_H, 0.6, PLOT_D, WALL_LOW_H, matIntWall);
addBox(structureGroup, PLOT_W - 0.6, HOUSE_D, PATIO_H, PLOT_W, PLOT_D, WALL_LOW_H, matIntWall);
addBox(structureGroup, 0, PLOT_D - 0.6, PATIO_H, 13.5, PLOT_D, WALL_LOW_H, matIntWall);
addBox(structureGroup, 24.0, PLOT_D - 0.6, PATIO_H, PLOT_W, PLOT_D, WALL_LOW_H, matIntWall);
addBox(structureGroup, 0.6, HOUSE_D, PATIO_H, 2.2, PLOT_D - 0.6, PATIO_H + 0.8, matSlab);

// 4. Furniture & Car
const matBedTeal = new THREE.MeshStandardMaterial({ color: 0x67a4b5, roughness: 0.85 });
const matBedGold = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.85 });
const matBedRed = new THREE.MeshStandardMaterial({ color: 0xc2635b, roughness: 0.85 });
const matWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
const matSofa = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.9 });
const matCounter = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 });
const matGold = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4, metalness: 0.3 });

function addBed(x0, y0, x1, y1, headSide, blanketMat) {
  addBox(furnitureGroup, x0, y0, BASE_H, x1, y1, BASE_H + 1.5, matWhite);
  if (headSide === 'left') {
    addBox(furnitureGroup, x0, y0, BASE_H + 1.5, x0 + 0.4, y1, BASE_H + 3.2, matWoodDark);
    addBox(furnitureGroup, x0 + 2.2, y0 + 0.1, BASE_H + 1.5, x1 - 0.1, y1 - 0.1, BASE_H + 1.75, blanketMat);
  } else {
    addBox(furnitureGroup, x1 - 0.4, y0, BASE_H + 1.5, x1, y1, BASE_H + 3.2, matWoodDark);
    addBox(furnitureGroup, x0 + 0.1, y0 + 0.1, BASE_H + 1.5, x1 - 2.2, y1 - 0.1, BASE_H + 1.75, blanketMat);
  }
}

// Bedrooms
addBed(1.0, 3.0, 7.2, 8.5, 'left', matBedTeal);
addBox(furnitureGroup, 11.6, 1.2, BASE_H, 13.5, 5.2, BASE_H + 2.5, matWoodMed);

addBed(30.8, 3.0, 37.0, 8.5, 'right', matBedTeal);
addBox(furnitureGroup, 24.5, 1.0, BASE_H, 26.5, 6.0, BASE_H + 6.5, matWoodDark);

addBed(1.0, 39.0, 7.2, 44.5, 'left', matBedTeal);
addBox(furnitureGroup, 1.0, 36.2, BASE_H, 9.5, 38.2, BASE_H + 6.5, matWoodDark);
addBox(furnitureGroup, 11.5, 42.5, BASE_H, 13.5, 46.8, BASE_H + 2.5, matWoodMed);

addBed(30.8, 39.0, 37.0, 44.5, 'right', matBedRed);
addBox(furnitureGroup, 24.5, 41.0, BASE_H, 26.5, 46.8, BASE_H + 6.5, matWoodDark);
addBox(furnitureGroup, 27.0, 29.0, BASE_H, 35.0, 31.1, BASE_H + 2.5, matWoodMed);

// Toilets & Sinks
addBox(furnitureGroup, 16.8, 4.2, BASE_H, 18.6, 5.8, BASE_H + 1.5, matWhite);
addBox(furnitureGroup, 16.8, 6.2, BASE_H, 18.6, 7.5, BASE_H + 2.7, matWhite);
addBox(furnitureGroup, 19.4, 4.2, BASE_H, 21.2, 5.8, BASE_H + 1.5, matWhite);
addBox(furnitureGroup, 19.4, 6.2, BASE_H, 21.2, 7.5, BASE_H + 2.7, matWhite);
addBox(furnitureGroup, 28.5, 15.8, BASE_H, 30.5, 17.5, BASE_H + 1.5, matWhite);
addBox(furnitureGroup, 26.5, 17.0, BASE_H, 28.1, 18.5, BASE_H + 2.7, matWhite);

// Center Hall Wardrobe (left half only) & Puja Altar
addBox(furnitureGroup, 14.8, 12.3, BASE_H, 18.7, 13.8, BASE_H + 6.5, matWoodDark);
addBox(furnitureGroup, 1.0, 33.2, BASE_H, 4.9, 35.4, BASE_H + 3.5, matGold);

// Kitchens & Utility
addBox(furnitureGroup, 0.8, 12.4, BASE_H, 2.55, 21.0, BASE_H + 2.8, matCounter);
addBox(furnitureGroup, 2.55, 12.4, BASE_H, 6.2, 14.2, BASE_H + 2.8, matCounter);
addBox(furnitureGroup, 31.5, 12.4, BASE_H, 37.0, 14.4, BASE_H + 2.8, matCounter);
addBox(furnitureGroup, 35.0, 19.4, BASE_H, 37.1, 28.0, BASE_H + 2.8, matCounter);
addBox(furnitureGroup, 28.5, 25.8, BASE_H, 35.0, 28.0, BASE_H + 2.8, matCounter);
addBox(furnitureGroup, 26.5, 19.4, BASE_H, 31.8, 21.6, BASE_H + 2.8, matCounter);

// Living / Dining
addBox(furnitureGroup, 10.5, 19.0, BASE_H, 15.0, 21.4, BASE_H + 2.3, matSofa);
addBox(furnitureGroup, 14.5, 21.6, BASE_H, 17.0, 26.8, BASE_H + 2.3, matSofa);
addBox(furnitureGroup, 10.5, 27.0, BASE_H, 15.0, 29.4, BASE_H + 2.3, matSofa);
addBox(furnitureGroup, 11.6, 22.8, BASE_H, 13.6, 25.6, BASE_H + 1.3, matWoodDark);

addBox(furnitureGroup, 19.8, 21.0, BASE_H, 23.2, 27.4, BASE_H + 2.5, matWoodMed);
[22.0, 24.2, 26.4].forEach((cy) => {
  addBox(furnitureGroup, 18.6, cy - 0.6, BASE_H, 19.6, cy + 0.6, BASE_H + 1.8, matBedTeal);
  addBox(furnitureGroup, 23.4, cy - 0.6, BASE_H, 24.4, cy + 0.6, BASE_H + 1.8, matBedGold);
});

// Planter bushes
[49.5, 52.5, 55.5, 58.2].forEach((py) => {
  addBox(furnitureGroup, 0.8, py, PATIO_H + 0.8, 2.0, py + 1.3, PATIO_H + 2.0, matPlant);
});

// Fireplace, Raised Hearth & Vertical Chimney Breast (between Kitchen 2 & Puja Room, y=23.5..28.5)
const matHearth = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
const matFirebrick = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.85 });
const matFlame = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.4, roughness: 0.4 });
addBox(wallCutawayGroup, 0.75, 23.2, BASE_H, 3.75, 28.8, BASE_H + 0.35, matHearth);           // Raised hearth
addBox(wallCutawayGroup, 0.75, 23.5, BASE_H + 0.35, 2.75, 24.6, BASE_H + 3.5, matIntWall);     // Left pier
addBox(wallCutawayGroup, 0.75, 27.4, BASE_H + 0.35, 2.75, 28.5, BASE_H + 3.5, matIntWall);     // Right pier
addBox(wallCutawayGroup, 0.75, 24.6, BASE_H + 0.35, 1.25, 27.4, BASE_H + 3.5, matFirebrick);   // Firebrick back
addBox(wallCutawayGroup, 0.75, 23.3, BASE_H + 3.5, 3.0, 28.7, BASE_H + 3.9, matWoodDark);      // Mantel shelf
addBox(wallCutawayGroup, 0.75, 24.25, BASE_H + 3.9, 2.45, 27.75, WALL_H, matIntWall);          // Chimney chase to roof
// Firewood logs + warm fire glow inside firebox
addBox(furnitureGroup, 1.45, 25.0, BASE_H + 0.35, 2.15, 27.0, BASE_H + 0.75, matWoodDark);
addBox(furnitureGroup, 1.55, 25.3, BASE_H + 0.75, 2.05, 26.7, BASE_H + 1.55, matFlame);

// 4b. Stackable Second Floor (sits on Ground Floor walls at WALL_H)
const f2Base = WALL_H;
const f2Slab = 0.9;
const f2Floor = f2Base + f2Slab;
const f2Top = f2Floor + 9.0;
const f2Door = f2Floor + 7.0;
const f2WinSill = f2Floor + 2.5;
const f2WinHead = f2Floor + 7.0;
const f2VentSill = f2Floor + 5.0;
const f2VentHead = f2Floor + 7.0;
const sx0 = 14.25, sy0 = 30.08, sx1 = 20.25, sy1 = 41.08;

// Slab split around stairwell opening
addBox(floor2Group, 0, 0, f2Base, PLOT_W, sy0, f2Floor, matSlab);
addBox(floor2Group, 0, sy1, f2Base, PLOT_W, HOUSE_D, f2Floor, matSlab);
addBox(floor2Group, 0, sy0, f2Base, sx0, sy1, f2Floor, matSlab);
addBox(floor2Group, sx1, sy0, f2Base, PLOT_W, sy1, f2Floor, matSlab);

// Floor 2 finishes (cleanly above f2Floor slab with zero Z-fighting)
addBox(floor2Group, 0.75, 0.75, f2Floor + 0.02, 13.75, 11.75, f2Floor + 0.06, matWoodFloor);
addBox(floor2Group, 24.25, 0.75, f2Floor + 0.02, 37.25, 11.75, f2Floor + 0.06, matWoodFloor);
addBox(floor2Group, 0.75, 36.08, f2Floor + 0.02, 13.75, 47.08, f2Floor + 0.06, matWoodFloor);
addBox(floor2Group, 24.25, 35.58, f2Floor + 0.02, 37.25, 47.08, f2Floor + 0.06, matWoodFloor);
addBox(floor2Group, 14.25, 0.75, f2Floor + 0.02, 23.75, 7.83, f2Floor + 0.06, matBathFloor);
addBox(floor2Group, 0.75, 12.25, f2Floor + 0.02, 37.25, 30.08, f2Floor + 0.06, matMarble);
addBox(floor2Group, 14.25, 41.08, f2Floor + 0.02, 23.75, 47.08, f2Floor + 0.06, matMarble); // Balcony

function addF2WallX(x0, x1, y0, y1, mat, ops = [], zBot = f2Floor, zTop = f2Top) {
  if (!ops.length) { addBox(floor2Group, x0, y0, zBot, x1, y1, zTop, mat); return; }
  const sOps = [...ops].sort((a, b) => a[0] - b[0]);
  let cx = x0;
  for (const [ox0, ox1, oz0, oz1] of sOps) {
    const a = Math.max(cx, ox0), b = Math.min(x1, ox1);
    if (a > cx) addBox(floor2Group, cx, y0, zBot, a, y1, zTop, mat);
    if (b > a) {
      if (oz0 > zBot) addBox(floor2Group, a, y0, zBot, b, y1, oz0, mat);
      if (oz1 < zTop) addBox(floor2Group, a, y0, oz1, b, y1, zTop, mat);
    }
    cx = Math.max(cx, b);
  }
  if (cx < x1) addBox(floor2Group, cx, y0, zBot, x1, y1, zTop, mat);
}
function addF2WallY(x0, x1, y0, y1, mat, ops = [], zBot = f2Floor, zTop = f2Top) {
  if (!ops.length) { addBox(floor2Group, x0, y0, zBot, x1, y1, zTop, mat); return; }
  const sOps = [...ops].sort((a, b) => a[0] - b[0]);
  let cy = y0;
  for (const [oy0, oy1, oz0, oz1] of sOps) {
    const a = Math.max(cy, oy0), b = Math.min(y1, oy1);
    if (a > cy) addBox(floor2Group, x0, cy, zBot, x1, a, zTop, mat);
    if (b > a) {
      if (oz0 > zBot) addBox(floor2Group, x0, a, zBot, x1, b, oz0, mat);
      if (oz1 < zTop) addBox(floor2Group, x0, a, oz1, x1, b, zTop, mat);
    }
    cy = Math.max(cy, b);
  }
  if (cy < y1) addBox(floor2Group, x0, cy, zBot, x1, y1, zTop, mat);
}

// Exterior walls
addF2WallX(0, PLOT_W, 0, EXT_T, matExtWall, [
  [4.5, 9.5, f2WinSill, f2WinHead], [15.5, 17.5, f2VentSill, f2VentHead],
  [20.5, 22.5, f2VentSill, f2VentHead], [28.5, 33.5, f2WinSill, f2WinHead],
]);
addF2WallY(0, EXT_T, EXT_T, HOUSE_D - EXT_T, matExtWall, [
  [3.75, 8.75, f2WinSill, f2WinHead], [17.5, 22.5, f2WinSill, f2WinHead], [39.0, 44.0, f2WinSill, f2WinHead],
]);
// Chimney chase continuing straight up through Floor 2
addBox(floor2Group, 0.75, 24.25, f2Floor, 2.45, 27.75, f2Top, matIntWall);
addF2WallY(PLOT_W - EXT_T, PLOT_W, EXT_T, HOUSE_D - EXT_T, matExtWall, [
  [3.75, 8.75, f2WinSill, f2WinHead], [18.0, 24.0, f2WinSill, f2WinHead], [39.0, 44.0, f2WinSill, f2WinHead],
]);
addF2WallX(0, 14.25, HOUSE_D - EXT_T, HOUSE_D, matExtWall, [[4.5, 10.0, f2WinSill, f2WinHead]]);
addBox(floor2Group, 14.25, HOUSE_D - EXT_T, f2Floor, 23.75, HOUSE_D, f2Floor + 3.2, matExtWall); // Balcony parapet
addF2WallX(23.75, PLOT_W, HOUSE_D - EXT_T, HOUSE_D, matExtWall, [[28.0, 33.5, f2WinSill, f2WinHead]]);

// Interior walls
addF2WallY(13.75, 14.25, EXT_T, 8.33, matIntWall);
addF2WallY(18.75, 19.25, EXT_T, 11.75, matIntWall);
addF2WallY(23.75, 24.25, EXT_T, 8.33, matIntWall);
addF2WallX(14.25, 18.75, 7.83, 8.33, matIntWall, [[14.75, 17.25, f2Floor, f2Door]]);
addF2WallX(19.25, 23.75, 7.83, 8.33, matIntWall, [[20.75, 23.25, f2Floor, f2Door]]);
addF2WallX(EXT_T, PLOT_W - EXT_T, 11.75, 12.25, matIntWall, [
  [11.25, 13.75, f2Floor, f2Door], [21.0, 23.5, f2Floor, f2Door],
]);
addF2WallX(EXT_T, 13.75, 35.58, 36.08, matIntWall, [[11.0, 13.6, f2Floor, f2Door]]);
addF2WallY(13.75, 14.25, 30.08, HOUSE_D - EXT_T, matIntWall);
addF2WallX(14.25, 20.25, 40.58, 41.08, matIntWall, [[14.5, 17.5, f2Floor, f2Door]]);
addF2WallY(23.75, 24.25, 35.58, HOUSE_D - EXT_T, matIntWall);
addF2WallY(26.75, 27.25, 28.75, 36.08, matIntWall);
addF2WallX(24.25, 26.75, 35.58, 36.08, matIntWall, [[24.25, 26.75, f2Floor, f2Door]]);

// Floor 2 Staircase continuing up to Roof
for (let i = 0; i < nSteps; i++) {
  const sy1 = 40.58 - i * (7.0 / nSteps);
  const sy0 = sy1 - (7.0 / nSteps);
  addBox(floor2Group, 17.25, sy0, f2Floor, 20.25, sy1, f2Floor + (i + 1) * (4.5 / nSteps), matWoodMed);
}
addBox(floor2Group, 14.25, 30.08, f2Floor, 20.25, 33.58, f2Floor + 4.5, matWoodMed);
for (let i = 0; i < nSteps; i++) {
  const sy0 = 33.58 + i * (7.0 / nSteps);
  const sy1 = sy0 + (7.0 / nSteps);
  addBox(floor2Group, 14.25, sy0, f2Floor, 17.25, sy1, f2Floor + 4.5 + (i + 1) * (4.5 / nSteps), matWoodMed);
}

// 4c. Removable Roof (sits cleanly on top of walls at WALL_H with stairwell opening & stair room)
const matRoof = new THREE.MeshStandardMaterial({ color: 0x3f4756, roughness: 0.72 });
const matMumty = new THREE.MeshStandardMaterial({ color: 0xe2dfd7, roughness: 0.8 });
const eave = 0.6;
const slabT = 0.9;
const lipH = 0.55;
const lipT = 0.45;
const clr = 0.15;
const roofTop = WALL_H + slabT;

// Roof slab split around stairwell opening
addBox(roofGroup, -eave, -eave, WALL_H, PLOT_W + eave, sy0, roofTop, matRoof);
addBox(roofGroup, -eave, sy1, WALL_H, PLOT_W + eave, HOUSE_D + eave, roofTop, matRoof);
addBox(roofGroup, -eave, sy0, WALL_H, sx0, sy1, roofTop, matRoof);
addBox(roofGroup, sx1, sy0, WALL_H, PLOT_W + eave, sy1, roofTop, matRoof);

// Chimney stack & cap rising above roof slab
addBox(roofGroup, 0.75, 24.25, roofTop, 2.45, 27.75, roofTop + 3.5, matIntWall);
addBox(roofGroup, 0.55, 24.05, roofTop + 3.5, 2.65, 27.95, roofTop + 3.85, matRoof);

// 4 corner L-shaped alignment lugs on underside (avoids all interior T-junction walls,
// and allows stacking a future 2nd floor cleanly between ground floor and roof)
const ix0 = EXT_T + clr, iy0 = EXT_T + clr, ix1 = PLOT_W - EXT_T - clr, iy1 = HOUSE_D - EXT_T - clr;
const lugLen = 2.5;
addBox(roofGroup, ix0, iy0, WALL_H - lipH, ix0 + lugLen, iy0 + lipT, WALL_H, matRoof);
addBox(roofGroup, ix0, iy0 + lipT, WALL_H - lipH, ix0 + lipT, iy0 + lugLen, WALL_H, matRoof);
addBox(roofGroup, ix1 - lugLen, iy0, WALL_H - lipH, ix1, iy0 + lipT, WALL_H, matRoof);
addBox(roofGroup, ix1 - lipT, iy0 + lipT, WALL_H - lipH, ix1, iy0 + lugLen, WALL_H, matRoof);
addBox(roofGroup, ix0, iy1 - lipT, WALL_H - lipH, ix0 + lugLen, iy1, WALL_H, matRoof);
addBox(roofGroup, ix0, iy1 - lugLen, WALL_H - lipH, ix0 + lipT, iy1 - lipT, WALL_H, matRoof);
addBox(roofGroup, ix1 - lugLen, iy1 - lipT, WALL_H - lipH, ix1, iy1, WALL_H, matRoof);
addBox(roofGroup, ix1 - lipT, iy1 - lugLen, WALL_H - lipH, ix1, iy1 - lipT, WALL_H, matRoof);

// 4d. Reusable Stair House (Mumty) — snaps onto stairwell opening of Floor 1 or Floor 2 roof
const mx0 = sx0 - 0.5, my0 = sy0 - 0.5, mx1 = sx1 + 0.5, my1 = sy1 + 0.5;
const mumtyH = roofTop + 7.5;
const mumtyDoorH = roofTop + 6.5;
const ux0 = sx0 + clr, uy0 = sy0 + clr, ux1 = sx1 - clr, uy1 = sy1 - clr;
const mLug = 1.4, mLipH = 0.50, mLipT = 0.35;
addBox(mumtyGroup, ux0, uy0, roofTop - mLipH, ux0 + mLug, uy0 + mLipT, roofTop, matMumty);
addBox(mumtyGroup, ux0, uy0 + mLipT, roofTop - mLipH, ux0 + mLipT, uy0 + mLug, roofTop, matMumty);
addBox(mumtyGroup, ux1 - mLug, uy0, roofTop - mLipH, ux1, uy0 + mLipT, roofTop, matMumty);
addBox(mumtyGroup, ux1 - mLipT, uy0 + mLipT, roofTop - mLipH, ux1, uy0 + mLug, roofTop, matMumty);
addBox(mumtyGroup, ux0, uy1 - mLipT, roofTop - mLipH, ux0 + mLug, uy1, roofTop, matMumty);
addBox(mumtyGroup, ux0, uy1 - mLug, roofTop - mLipH, ux0 + mLipT, uy1 - mLipT, roofTop, matMumty);
addBox(mumtyGroup, ux1 - mLug, uy1 - mLipT, roofTop - mLipH, ux1, uy1, roofTop, matMumty);
addBox(mumtyGroup, ux1 - mLipT, uy1 - mLug, roofTop - mLipH, ux1, uy1 - mLipT, roofTop, matMumty);

addBox(mumtyGroup, mx0, my0, roofTop, mx1, my0 + 0.5, mumtyH, matMumty);
addBox(mumtyGroup, mx0, my0 + 0.5, roofTop, mx0 + 0.5, my1 - 0.5, mumtyH, matMumty);
addBox(mumtyGroup, mx1 - 0.5, my0 + 0.5, roofTop, mx1, my1 - 0.5, mumtyH, matMumty);
addBox(mumtyGroup, mx0, my1 - 0.5, roofTop, 14.5, my1, mumtyH, matMumty);
addBox(mumtyGroup, 14.5, my1 - 0.5, mumtyDoorH, 17.5, my1, mumtyH, matMumty);
addBox(mumtyGroup, 17.5, my1 - 0.5, roofTop, mx1, my1, mumtyH, matMumty);
addBox(mumtyGroup, mx0 - 0.4, my0 - 0.4, mumtyH, mx1 + 0.4, my1 + 0.4, mumtyH + 0.6, matRoof);

// 5. Room Labels
const roomSpecs = [
  ['BEDROOM 3', '13\'-0" × 11\'-0"', 7.2, 6.2],
  ['ATT. TOILET', '4\'-6" × 7\'-1"', 16.5, 4.5],
  ['ATT. TOILET', '4\'-6" × 7\'-1"', 21.5, 4.5],
  ['BEDROOM 4', '13\'-0" × 11\'-0"', 30.8, 6.2],
  ['KITCHEN 2', '6\'-6" × 9\'-0"', 4.0, 16.8],
  ['FIREPLACE', '5\'-0" × 2\'-0"', 2.2, 26.0],
  ['COMMON TOILET', '4\'-6" × 6\'-6"', 28.5, 15.5],
  ['UTILITY', '6\'-0" × 6\'-0"', 34.2, 15.2],
  ['PUJA ROOM', '4\'-6" × 5\'-0"', 3.0, 33.0],
  ['KITCHEN 1', '11\'-0" × 9\'-0"', 31.8, 23.8],
  ['LIVING / DINING HALL', '18\'-0" × 17\'-10"', 16.8, 24.2],
  ['STAIRCASE', '6\'-0" × 10\'-6"', 17.2, 35.5],
  ['BEDROOM 1', '13\'-0" × 11\'-0"', 7.2, 41.5],
  ['ENTRANCE FOYER', '9\'-6" × 6\'-0"', 19.0, 44.0],
  ['STUDY NOOK', '10\'-0" × 7\'-4"', 32.2, 32.4],
  ['BEDROOM 2', '13\'-0" × 11\'-0"', 30.8, 41.5],
  ['PARKING', '15\'-0" × 12\'-0"', 29.0, 54.0],
];

roomSpecs.forEach(([title, dims, rx, ry]) => {
  const div = document.createElement('div');
  div.className = 'room-label';
  div.innerHTML = `${title}<span>${dims}</span>`;
  const obj = new CSS2DObject(div);
  obj.position.set(rx, WALL_H + 0.8, ry);
  labelsGroup.add(obj);
});

// Overall Map Dimension Lines (38'-0" x 59'-10", House 47'-10", Parking 12'-0")
const dimLineMat = new THREE.LineBasicMaterial({ color: 0xa1a1aa, transparent: true, opacity: 0.75 });
function addDimLine(x0, y0, x1, y1, text, tx, ty) {
  const yPos = 0.2;
  const pts = [new THREE.Vector3(x0, yPos, y0), new THREE.Vector3(x1, yPos, y1)];
  const tick = 0.7;
  const isHoriz = Math.abs(y1 - y0) < 0.01;
  if (isHoriz) {
    pts.push(
      new THREE.Vector3(x0, yPos, y0 - tick), new THREE.Vector3(x0, yPos, y0 + tick),
      new THREE.Vector3(x1, yPos, y1 - tick), new THREE.Vector3(x1, yPos, y1 + tick)
    );
  } else {
    pts.push(
      new THREE.Vector3(x0 - tick, yPos, y0), new THREE.Vector3(x0 + tick, yPos, y0),
      new THREE.Vector3(x1 - tick, yPos, y1), new THREE.Vector3(x1 + tick, yPos, y1)
    );
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  labelsGroup.add(new THREE.LineSegments(geo, dimLineMat));

  const div = document.createElement('div');
  div.className = 'room-label';
  div.textContent = text;
  const obj = new CSS2DObject(div);
  obj.position.set(tx, yPos + 0.3, ty);
  labelsGroup.add(obj);
}

addDimLine(0, -2.2, PLOT_W, -2.2, '38\'-0"', PLOT_W / 2, -2.2);
addDimLine(-2.2, 0, -2.2, PLOT_D, '59\'-10"', -2.2, PLOT_D / 2);
addDimLine(PLOT_W + 2.2, 0, PLOT_W + 2.2, HOUSE_D, '47\'-10"', PLOT_W + 2.2, HOUSE_D / 2);
addDimLine(PLOT_W + 2.2, HOUSE_D, PLOT_W + 2.2, PLOT_D, '12\'-0"', PLOT_W + 2.2, (HOUSE_D + PLOT_D) / 2);

// UI Bindings
const toggleUiBtn = document.getElementById('toggle-ui-btn');
function toggleUI() {
  const hidden = document.body.classList.toggle('ui-hidden');
  toggleUiBtn.textContent = hidden ? 'Show UI (H)' : 'Hide UI (H)';
}
toggleUiBtn.onclick = toggleUI;
window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'h' && document.activeElement.tagName !== 'INPUT') {
    toggleUI();
  }
});

function setCamera(pos, target) {
  camera.position.set(...pos);
  controls.target.set(...target);
  controls.update();
}

document.getElementById('view-iso').onclick = () => setCamera([19, 54, 82], [19, 3, 30]);
document.getElementById('view-top').onclick = () => setCamera([19, 85, 30.01], [19, 0, 30]);
document.getElementById('view-front').onclick = () => setCamera([19, 18, 92], [19, 5, 35]);
document.getElementById('view-living').onclick = () => setCamera([18, 22, 38], [17, 3, 22]);

document.getElementById('toggle-furniture').onchange = (e) => {
  furnitureGroup.visible = e.target.checked;
};
document.getElementById('toggle-doors').onchange = (e) => {
  doorsGroup.visible = e.target.checked;
};
const matXrayBrick = new THREE.MeshStandardMaterial({ color: 0xb94e38, roughness: 0.8, side: THREE.DoubleSide });
const matXrayConc = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, side: THREE.DoubleSide });
const matXraySteel = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45, metalness: 0.35, side: THREE.DoubleSide });
const matXrayFooting = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, side: THREE.DoubleSide });
const matXrayDim = new THREE.MeshStandardMaterial({ color: 0x334155, transparent: true, opacity: 0.14, depthWrite: false });

// 22 Structural RCC Columns (9" x 12" embedded inside wall intersections — max span <= 18'-6", zero floating columns)
const colCoords = [
  // Row 1: Back exterior wall (y = 0.375)
  [0.375, 0.375], [14.0, 0.375], [24.0, 0.375], [37.625, 0.375],
  // Row 2: Back row interior wall (y = 12.0)
  [0.375, 12.0], [14.0, 12.0], [24.0, 12.0], [37.625, 12.0],
  // Row 3: Middle wing wall corners (Kitchen 2 at y=21.5, Common Toilet/Kit 1 at y=19.0, Kit 1/Study at y=28.5)
  [0.375, 21.5], [7.5, 21.5], [26.0, 19.0], [26.0, 28.5], [37.625, 28.5],
  // Staircase corner (embedded in wall x=14.0, breaks 23'-10" Living Hall span down to 18'-4")
  [14.0, 30.33],
  // Row 4: Front-row interior wall (y = 35.83)
  [0.375, 35.83], [14.0, 35.83], [24.0, 35.83], [37.625, 35.83],
  // Row 5: Front exterior wall (y = 47.455)
  [0.375, 47.455], [14.0, 47.455], [24.0, 47.455], [37.625, 47.455],
];
const colMeshes = [];
const footingMeshes = [];
const f2FrameGroup = new THREE.Group();
columnsGroup.add(f2FrameGroup);
const plinthY = 0.5;
colCoords.forEach(([cx, cy]) => {
  // Isolated RCC Footing (4'-0" x 4'-0" x 1'-3" below ground)
  const f = addBox(columnsGroup, cx - 2.0, cy - 2.0, -3.0, cx + 2.0, cy + 2.0, -1.75, matXrayFooting);
  if (f) footingMeshes.push(f);
  // Column Pedestal + Ground Floor Column (proud of brick walls & beams at top to prevent Z-fighting)
  const m = addBox(columnsGroup, cx - 0.405, cy - 0.48, -1.73, cx + 0.405, cy + 0.48, WALL_H + 0.45, matXraySteel);
  if (m) colMeshes.push(m);
  // Second Floor Column extension (WALL_H+0.45 .. WALL_H+9.95)
  const m2 = addBox(f2FrameGroup, cx - 0.405, cy - 0.48, WALL_H + 0.45, cx + 0.405, cy + 0.48, WALL_H + 9.95, matXraySteel);
  if (m2) colMeshes.push(m2);
});

// Overhead RCC Frame Beams (at WALL_H) + Plinth Beams (at ground/plinth level z = 0.45)
const beamSegments = [
  // E-W beams (constant Y)
  [0.375, 0.375, 37.625, 0.375],
  [0.375, 12.0, 37.625, 12.0],
  [24.0, 19.0, 37.625, 19.0],
  [0.375, 21.5, 14.0, 21.5],
  [24.0, 28.5, 37.625, 28.5],     // Extends cleanly into X=24.0 primary girder
  [14.0, 30.33, 24.0, 30.33],     // Staircase top/landing beam
  [0.375, 35.83, 37.625, 35.83],
  [14.0, 40.83, 24.0, 40.83],     // Staircase starter / Foyer divider beam
  [0.375, 47.455, 37.625, 47.455],
  // N-S beams (constant X)
  [0.375, 0.375, 0.375, 47.455],
  [7.5, 12.0, 7.5, 21.5],
  [14.0, 0.375, 14.0, 47.455],
  [24.0, 0.375, 24.0, 47.455],
  [26.0, 19.0, 26.0, 28.5],       // Kitchen 1 left wall beam (framed between y=19.0 & y=28.5)
  [27.0, 28.5, 27.0, 35.83],      // Study Nook left wall beam (framed between y=28.5 & y=35.83)
  [37.625, 0.375, 37.625, 47.455],
];
beamSegments.forEach(([x0, y0, x1, y1]) => {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const angle = -Math.atan2(dy, dx);
  const isNS = Math.abs(dx) < 0.01;
  const zStep = isNS ? 0.015 : 0.0; // Prevent coplanar top-face Z-fighting at beam intersections
  // Roof/Tie Beam (Ground Floor)
  const geoTop = new THREE.BoxGeometry(len, 0.6, 0.6);
  const mTop = new THREE.Mesh(geoTop, matXraySteel);
  mTop.position.set((x0 + x1) / 2, WALL_H + 0.1 + zStep, (y0 + y1) / 2);
  mTop.rotation.y = angle;
  mTop.castShadow = true;
  mTop.receiveShadow = true;
  columnsGroup.add(mTop);
  colMeshes.push(mTop);
  // Second Floor Roof Beam
  const mTop2 = new THREE.Mesh(geoTop, matXraySteel);
  mTop2.position.set((x0 + x1) / 2, WALL_H + 9.6 + zStep, (y0 + y1) / 2);
  mTop2.rotation.y = angle;
  mTop2.castShadow = true;
  mTop2.receiveShadow = true;
  f2FrameGroup.add(mTop2);
  colMeshes.push(mTop2);
  // Plinth Beam (0.81 ft wide -> proud by 0.03 ft of the 0.75 ft perimeter slab edge so it never Z-fights)
  const geoPlinth = new THREE.BoxGeometry(len, 0.85, 0.81);
  const mPlinth = new THREE.Mesh(geoPlinth, matXrayFooting);
  mPlinth.position.set((x0 + x1) / 2, plinthY + zStep, (y0 + y1) / 2);
  mPlinth.rotation.y = angle;
  mPlinth.castShadow = true;
  mPlinth.receiveShadow = true;
  columnsGroup.add(mPlinth);
  footingMeshes.push(mPlinth);
});

// Tag all meshes with their construction role for exact BOQ calculation & Material X-Ray
function tagRole(mesh, role) {
  mesh.userData.role = role;
}

function computeExactBOQ() {
  const hasF2 = floor2Group.visible;
  const hasRoof = roofGroup.visible;
  const hasMumty = mumtyGroup.visible;

  // Exact wall volume from 3D geometry (cu.ft)
  let brickVol = 0;
  const countGroupBricks = (grp) => {
    grp.traverse((c) => {
      if (c.isMesh && c.geometry?.parameters) {
        const { width: w, height: h, depth: d } = c.geometry.parameters;
        // Exclude thin window frames (<= 0.36 ft) & floor finishes (h <= 0.1)
        const origMat = originalMaterials.get(c);
        if (h > 0.5 && Math.min(w, d) >= 0.45 && origMat !== matWoodMed && origMat !== matSlab && origMat !== matRoof) {
          brickVol += w * h * d;
        }
      }
    });
  };
  countGroupBricks(wallCutawayGroup);
  if (hasF2) countGroupBricks(floor2Group);
  if (hasMumty) countGroupBricks(mumtyGroup);

  // Exact bricks: 13.5 bricks/cu.ft (standard modular + mortar) * 1.05 (5% wastage)
  const bricksCount = Math.round(brickVol * 13.5 * 1.05);

  // Real civil RCC Concrete (M20 1:1.5:3):
  // GF: 22 footings (440) + plinth beams (195) + 22 cols (173) + GF/Parking PCC (750) + lintels (59) + roof slab/beams (916) + stair (95) = 2628 cu.ft
  // F2: 22 cols (157) + lintels (52) + F2 slab/beams (916) + stair (95) = 1220 cu.ft
  // Mumty slab: 45 cu.ft
  const concreteCuFt = 2628 + (hasF2 ? 1220 : 0) + (hasMumty ? 45 : 0);
  const concreteM3 = concreteCuFt * 0.0283168;

  // M20 dry volume (1.54x) + 1:6 Brick Mortar (25% of brickVol * 1.33 dry)
  const dryConcM3 = concreteM3 * 1.54;
  const dryMortarM3 = (brickVol * 0.0283168) * 0.25 * 1.33;

  const cementM3 = (1 / 5.5) * dryConcM3 + (1 / 7) * dryMortarM3;
  const cementBags = Math.round(cementM3 / 0.0347);
  const sandCuFt = Math.round(((1.5 / 5.5) * dryConcM3 + (6 / 7) * dryMortarM3) / 0.0283168);
  const gravelCuFt = Math.round(((3 / 5.5) * dryConcM3) / 0.0283168);

  const builtUpSqFt = hasF2 ? 3635 : 1818;
  const steelTons = ((builtUpSqFt * 3.5) / 1000).toFixed(1);

  return { builtUpSqFt, brickVol: Math.round(brickVol), bricksCount, concreteCuFt, concreteM3: concreteM3.toFixed(1), cementBags, sandCuFt, gravelCuFt, steelTons };
}

let xrayHighlight = 'all';
const boqCardDiv = document.createElement('div');
boqCardDiv.className = 'boq-canvas-card';
boqCardDiv.innerHTML = '<strong>Material BOQ (Click to Highlight)</strong><div id="boq-list" style="margin-top:4px;"></div>';
const boqCardObj = new CSS2DObject(boqCardDiv);
boqCardObj.position.set(-13.5, 0.5, 42);
labelsGroup.add(boqCardObj);

const boqListEl = boqCardDiv.querySelector('#boq-list');
function updateMaterialEstimate() {
  const b = computeExactBOQ();
  const rows = [
    { key: 'brick', color: '#b94e38', label: 'Bricks (9"/6")', val: `${b.bricksCount.toLocaleString()} pcs (${b.brickVol} ft³)` },
    { key: 'concrete', color: '#64748b', label: 'Concrete (M20)', val: `${b.concreteCuFt.toLocaleString()} ft³ (${b.concreteM3} m³)` },
    { key: 'steel', color: '#eab308', label: '22 RCC Cols / Steel', val: `${b.steelTons} Tons TMT` },
    { key: 'all', color: '#94a3b8', label: 'Cement (50 kg)', val: `${b.cementBags} bags` },
    { key: 'all', color: '#94a3b8', label: 'River Sand', val: `${b.sandCuFt.toLocaleString()} ft³` },
    { key: 'all', color: '#94a3b8', label: 'Gravel (20 mm)', val: `${b.gravelCuFt.toLocaleString()} ft³` },
  ];
  boqListEl.innerHTML = `<div style="margin-bottom:4px;color:var(--text);">Built-up: ${b.builtUpSqFt.toLocaleString()} sq.ft (+456 Parking)</div>` +
    rows.map((r) => `<div class="boq-row ${xrayHighlight === r.key && viewModeSel.value === 'xray' ? 'active' : ''}" data-key="${r.key}"><span><span class="boq-dot" style="background:${r.color};"></span>${r.label}</span><strong>${r.val}</strong></div>`).join('');

  boqListEl.querySelectorAll('.boq-row').forEach((el) => {
    el.onclick = () => {
      const k = el.dataset.key;
      xrayHighlight = (viewModeSel.value === 'xray' && xrayHighlight === k && k !== 'all') ? 'all' : k;
      viewModeSel.value = 'xray';
      applyViewMode();
    };
  });
}

const viewModeSel = document.getElementById('view-mode');
function applyViewMode() {
  const mode = viewModeSel.value;
  columnsGroup.visible = (mode === 'xray');
  // Keep substructure footings & plinth beams unscaled; only show 2nd floor frame extension when Floor 2 is active
  f2FrameGroup.visible = (mode === 'xray' && floor2Group.visible);

  const assignGroup = (grp, isBrickGrp, skipChild = null) => {
    grp.traverse((c) => {
      if (skipChild && (c === skipChild || skipChild.children.includes(c))) return;
      if (!c.isMesh || !originalMaterials.has(c)) return;
      if (mode === 'realistic') {
        c.material = originalMaterials.get(c);
      } else if (mode === 'pla') {
        c.material = matClay;
      } else {
        const origMat = originalMaterials.get(c);
        const isBrick = isBrickGrp && c.geometry?.parameters?.height > 0.5 && origMat !== matWoodMed && origMat !== matSlab && origMat !== matRoof;
        const role = isBrick ? 'brick' : 'concrete';
        if (xrayHighlight === 'all' || xrayHighlight === role) {
          c.material = role === 'brick' ? matXrayBrick : matXrayConc;
        } else {
          c.material = matXrayDim;
        }
      }
    });
  };

  assignGroup(wallCutawayGroup, true);
  assignGroup(structureGroup, false, wallCutawayGroup);
  assignGroup(floor2Group, true);
  assignGroup(roofGroup, false);
  assignGroup(mumtyGroup, true);
  assignGroup(furnitureGroup, false);
  assignGroup(doorsGroup, false);
  colMeshes.forEach((m) => {
    m.material = (xrayHighlight === 'all' || xrayHighlight === 'steel') ? matXraySteel : matXrayDim;
  });
  footingMeshes.forEach((m) => {
    m.material = (xrayHighlight === 'all' || xrayHighlight === 'steel' || xrayHighlight === 'concrete') ? matXrayFooting : matXrayDim;
  });

  if (mode === 'xray') {
    furnitureGroup.visible = false;
    doorsGroup.visible = false;
  } else {
    furnitureGroup.visible = document.getElementById('toggle-furniture').checked;
    doorsGroup.visible = document.getElementById('toggle-doors').checked;
  }
  syncFloatingBar();
  updateMaterialEstimate();
}

const floatingBar = document.getElementById('floating-bar');
const xraySep = document.getElementById('xray-sep');
const floatLabelsBtn = document.getElementById('float-labels-btn');

function syncFloatingBar() {
  const mode = viewModeSel.value;
  floatingBar.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  const showXray = (mode === 'xray');
  xraySep.style.display = showXray ? 'block' : 'none';
  floatingBar.querySelectorAll('[data-xray]').forEach((btn) => {
    btn.style.display = showXray ? 'inline-flex' : 'none';
    btn.classList.toggle('active', xrayHighlight === btn.dataset.xray);
  });
  floatLabelsBtn.classList.toggle('active', labelsGroup.visible);
}

floatingBar.querySelectorAll('[data-mode]').forEach((btn) => {
  btn.onclick = () => {
    viewModeSel.value = btn.dataset.mode;
    xrayHighlight = 'all';
    applyViewMode();
  };
});

floatingBar.querySelectorAll('[data-xray]').forEach((btn) => {
  btn.onclick = () => {
    const k = btn.dataset.xray;
    xrayHighlight = (xrayHighlight === k) ? 'all' : k;
    applyViewMode();
  };
});

floatLabelsBtn.onclick = () => {
  const next = !labelsGroup.visible;
  labelsGroup.visible = next;
  document.getElementById('toggle-labels').checked = next;
  syncFloatingBar();
};

viewModeSel.onchange = () => {
  xrayHighlight = 'all';
  applyViewMode();
};

document.getElementById('toggle-floor2').onchange = (e) => {
  floor2Group.visible = e.target.checked;
  const yOff = e.target.checked ? 9.9 : 0;
  roofGroup.position.y = yOff;
  mumtyGroup.position.y = yOff;
  applyViewMode();
};
document.getElementById('toggle-roof').onchange = (e) => {
  roofGroup.visible = e.target.checked;
  updateMaterialEstimate();
};
document.getElementById('toggle-mumty').onchange = (e) => {
  mumtyGroup.visible = e.target.checked;
  updateMaterialEstimate();
};
document.getElementById('toggle-labels').onchange = (e) => {
  labelsGroup.visible = e.target.checked;
  syncFloatingBar();
};

updateMaterialEstimate();

const elevCut = document.getElementById('elev-cut');
const elevVal = document.getElementById('elev-val');
elevCut.oninput = (e) => {
  const h = Number(e.target.value);
  clipPlane.constant = h;
  let tag = 'Full';
  if (h < -1.0) tag = 'Footings';
  else if (h < 1.2) tag = 'Plinth';
  else if (h < 8.5) tag = 'GF Walls';
  else if (h < 11.5) tag = 'GF Beams';
  else if (h < 20.5) tag = '2nd Floor';
  else if (h < 27.5) tag = 'Roof/Mumty';
  elevVal.innerHTML = `${h.toFixed(1)} ft<br/><span style="color:var(--muted);font-weight:400;">${tag}</span>`;
};

document.getElementById('wall-height').oninput = (e) => {
  const pct = Number(e.target.value);
  document.getElementById('wall-height-val').textContent = `${pct}%`;
  const scaleY = pct / 100;
  wallCutawayGroup.scale.y = scaleY;
  wallCutawayGroup.position.y = BASE_H * (1 - scaleY);
};

const scaleSelect = document.getElementById('print-scale');
const printInfo = document.getElementById('print-info');
scaleSelect.onchange = () => {
  const s = Number(scaleSelect.value);
  const wMm = (PLOT_W * s).toFixed(1);
  const dMm = (PLOT_D * s).toFixed(1);
  const hMm = (WALL_H * s).toFixed(1);
  printInfo.innerHTML = `<strong>Print Bed Size:</strong><br/>${wMm} × ${dMm} × ${hMm} mm<br/>Watertight manifold boxes — ready for Bambu Studio, PrusaSlicer &amp; Cura.`;
};

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function exportSTL(includeFurniture, filename) {
  const s = Number(scaleSelect.value);
  const exportGroup = new THREE.Group();
  const sClone = structureGroup.clone();
  exportGroup.add(sClone);
  if (includeFurniture) {
    exportGroup.add(furnitureGroup.clone());
  }
  // Rotate from Three.js Y-up to Z-up for 3D slicers and scale to mm
  exportGroup.rotation.x = Math.PI / 2;
  exportGroup.scale.set(s, s, s);
  exportGroup.updateMatrixWorld(true);

  const exporter = new STLExporter();
  const buffer = exporter.parse(exportGroup, { binary: true });
  downloadBlob(new Blob([buffer], { type: 'application/octet-stream' }), filename);
}

document.getElementById('export-stl-struct').onclick = () => exportSTL(false, 'house_structure.stl');
document.getElementById('export-stl-full').onclick = () => exportSTL(true, 'house_furnished.stl');
document.getElementById('export-stl-floor2').onclick = () => {
  const s = Number(scaleSelect.value);
  const exportGroup = floor2Group.clone();
  exportGroup.visible = true;
  exportGroup.rotation.x = Math.PI / 2;
  exportGroup.scale.set(s, s, s);
  exportGroup.updateMatrixWorld(true);
  const exporter = new STLExporter();
  const buffer = exporter.parse(exportGroup, { binary: true });
  downloadBlob(new Blob([buffer], { type: 'application/octet-stream' }), 'house_floor2.stl');
};
document.getElementById('export-stl-roof').onclick = () => {
  const s = Number(scaleSelect.value);
  const exportGroup = roofGroup.clone();
  exportGroup.visible = true;
  exportGroup.position.set(0, 0, 0);
  exportGroup.rotation.x = Math.PI / 2;
  exportGroup.scale.set(s, s, s);
  exportGroup.updateMatrixWorld(true);
  const exporter = new STLExporter();
  const buffer = exporter.parse(exportGroup, { binary: true });
  downloadBlob(new Blob([buffer], { type: 'application/octet-stream' }), 'house_roof.stl');
};
document.getElementById('export-stl-mumty').onclick = () => {
  const s = Number(scaleSelect.value);
  const exportGroup = mumtyGroup.clone();
  exportGroup.visible = true;
  exportGroup.position.set(0, 0, 0);
  exportGroup.rotation.x = Math.PI / 2;
  exportGroup.scale.set(s, s, s);
  exportGroup.updateMatrixWorld(true);
  const exporter = new STLExporter();
  const buffer = exporter.parse(exportGroup, { binary: true });
  downloadBlob(new Blob([buffer], { type: 'application/octet-stream' }), 'house_stair_house.stl');
};

document.getElementById('export-obj').onclick = () => {
  const s = Number(scaleSelect.value);
  const exportGroup = rootGroup.clone();
  exportGroup.scale.set(s, s, s);
  exportGroup.updateMatrixWorld(true);
  const exporter = new OBJExporter();
  const text = exporter.parse(exportGroup);
  downloadBlob(new Blob([text], { type: 'text/plain' }), 'house_model.obj');
};

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}
animate();
