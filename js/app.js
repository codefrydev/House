import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { renderBlueprintSVG } from './blueprint.js';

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
const wallCutawayGroup = new THREE.Group(); // Walls & frames that scale with cutaway slider
const winFramesGroup = new THREE.Group();   // Window frames that scale with cutaway slider
const furnitureGroup = new THREE.Group();
const doorsGroup = new THREE.Group();
const swingsGroup = new THREE.Group();
const floor2Group = new THREE.Group();
const f2FurnitureGroup = new THREE.Group();
const f2DoorsGroup = new THREE.Group();
const roofGroup = new THREE.Group();
const columnsGroup = new THREE.Group();
const labelsGroup = new THREE.Group();
const gfRoomLabelsGroup = new THREE.Group();
const f2LabelsGroup = new THREE.Group();
const dimsGroup = new THREE.Group();
const openingsLabelsGroup = new THREE.Group();
const measureGroup = new THREE.Group();

structureGroup.add(wallCutawayGroup);
structureGroup.add(winFramesGroup);
rootGroup.add(structureGroup);
rootGroup.add(furnitureGroup);
rootGroup.add(doorsGroup);
rootGroup.add(swingsGroup);
floor2Group.visible = false;
floor2Group.add(f2FurnitureGroup);
floor2Group.add(f2DoorsGroup);
roofGroup.visible = false;
columnsGroup.visible = false;
scene.add(rootGroup);
scene.add(floor2Group);
scene.add(roofGroup);
scene.add(columnsGroup);
labelsGroup.visible = true;
labelsGroup.add(gfRoomLabelsGroup);
f2LabelsGroup.visible = false;
labelsGroup.add(f2LabelsGroup);
scene.add(labelsGroup);
scene.add(dimsGroup);
scene.add(openingsLabelsGroup);
scene.add(measureGroup);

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

function addWindowX(x0, x1, y0, y1, z0, z1, frameParent = winFramesGroup, glassParent = doorsGroup) {
  const ym = (y0 + y1) / 2;
  const ft = 0.35;
  addBox(frameParent, x0, ym - ft / 2, z0, x1, ym + ft / 2, z0 + 0.25, matFrame);
  addBox(frameParent, x0, ym - ft / 2, z1 - 0.25, x1, ym + ft / 2, z1, matFrame);
  addBox(frameParent, x0, ym - ft / 2, z0, x0 + 0.25, ym + ft / 2, z1, matFrame);
  addBox(frameParent, x1 - 0.25, ym - ft / 2, z0, x1, ym + ft / 2, z1, matFrame);
  const xm = (x0 + x1) / 2;
  addBox(frameParent, xm - 0.15, ym - ft / 2, z0, xm + 0.15, ym + ft / 2, z1, matFrame);
  addBox(glassParent, x0 + 0.25, ym - 0.06, z0 + 0.25, x1 - 0.25, ym + 0.06, z1 - 0.25, matGlass);
}

function addWindowY(x0, x1, y0, y1, z0, z1, frameParent = winFramesGroup, glassParent = doorsGroup) {
  const xm = (x0 + x1) / 2;
  const ft = 0.35;
  addBox(frameParent, xm - ft / 2, y0, z0, xm + ft / 2, y1, z0 + 0.25, matFrame);
  addBox(frameParent, xm - ft / 2, y0, z1 - 0.25, xm + ft / 2, y1, z1, matFrame);
  addBox(frameParent, xm - ft / 2, y0, z0, xm + ft / 2, y0 + 0.25, z1, matFrame);
  addBox(frameParent, xm - ft / 2, y1 - 0.25, z0, xm + ft / 2, y1, z1, matFrame);
  const ym = (y0 + y1) / 2;
  addBox(frameParent, xm - ft / 2, ym - 0.15, z0, xm + ft / 2, ym + 0.15, z1, matFrame);
  addBox(glassParent, xm - 0.06, y0 + 0.25, z0 + 0.25, xm + 0.06, y1 - 0.25, z1 - 0.25, matGlass);
}

const swingLineMat = new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.75 });
function addSwingArc(cx, cy, radius, startAngle, endAngle, zY = BASE_H + 0.08, parent = swingsGroup) {
  const pts = [new THREE.Vector3(cx, zY, cy)];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const a = startAngle + (endAngle - startAngle) * (i / steps);
    pts.push(new THREE.Vector3(cx + Math.cos(a) * radius, zY, cy + Math.sin(a) * radius));
  }
  pts.push(new THREE.Vector3(cx, zY, cy));
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  parent.add(new THREE.Line(geo, swingLineMat));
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
addFloor(31.25, 12.25, 37.25, 18.75, matBathFloor); // Common Toilet (6'-0" x 6'-6")

// Marble / Tile areas (split cleanly with zero overlap)
addFloor(7.75, 12.25, 25.75, 21.75, matMarble);     // Upper Living Hall (beside Kitchen 2)
addFloor(0.75, 21.75, 25.75, 30.08, matMarble);     // Prayer Alcove + Living/Dining Hall
addFloor(5.75, 30.08, 13.75, 35.58, matMarble);     // Lower Hall beside Puja Room
addFloor(14.25, 30.08, 23.75, 47.08, matMarble);    // Staircase & Entrance Foyer
addFloor(23.75, 30.08, 26.75, 35.58, matMarble);    // Hallway right (leads to horizontal D1)
addFloor(0.75, 12.25, 7.25, 21.25, matMarble);      // Kitchen 2 (6'-6" x 9'-0")
addFloor(0.75, 30.58, 5.25, 35.58, matMarble);      // Puja Room (4'-6" x 5'-0")
addFloor(27.25, 19.25, 37.25, 28.25, matMarble);    // Kitchen 1 (10'-0" x 9'-0")
addFloor(25.75, 12.25, 30.75, 18.75, matMarble);     // Expanded Living/Dining Hall (former Common Toilet)
addFloor(25.75, 18.75, 26.75, 30.08, matMarble);     // Living/Dining Hall strip along aligned Kitchen 1 wall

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

// Double Front Entrance Doors (partially open!) + Jambs & Swing Arcs
addBox(doorsGroup, 16.5, HOUSE_D - 2.3, BASE_H, 16.75, HOUSE_D - 0.1, DOOR_H, matWoodDark);
addBox(doorsGroup, 21.25, HOUSE_D - 2.3, BASE_H, 21.5, HOUSE_D - 0.1, DOOR_H, matWoodDark);
addBox(winFramesGroup, 16.35, HOUSE_D - EXT_T, BASE_H, 16.55, HOUSE_D, DOOR_H, matWoodDark);
addBox(winFramesGroup, 21.45, HOUSE_D - EXT_T, BASE_H, 21.65, HOUSE_D, DOOR_H, matWoodDark);
addBox(winFramesGroup, 16.35, HOUSE_D - EXT_T, DOOR_H - 0.2, 21.65, HOUSE_D, DOOR_H, matWoodDark);
addSwingArc(16.5, HOUSE_D - 0.1, 2.2, -Math.PI / 2, 0);
addSwingArc(21.5, HOUSE_D - 0.1, 2.2, Math.PI, Math.PI * 1.5);

// Interior Door Leaves (open into rooms so every doorway is clearly visible) + Swing Arcs
addBox(doorsGroup, 8.41, 11.55, BASE_H, 11.08, 11.75, DOOR_H, matWoodDark);  // Bed 3 D2 (32"x84")
addSwingArc(11.08, 11.75, 2.67, Math.PI, Math.PI * 1.5);
addBox(doorsGroup, 26.92, 11.55, BASE_H, 29.59, 11.75, DOOR_H, matWoodDark); // Bed 4 D1 (32"x84")
addSwingArc(26.92, 11.75, 2.67, -Math.PI / 2, 0);
addBox(doorsGroup, 14.75, 5.5, BASE_H, 14.95, 7.83, DOOR_H, matWoodDark);    // Att Toilet 1 D3 (28"x84")
addSwingArc(14.75, 7.83, 2.33, -Math.PI / 2, 0);
addBox(doorsGroup, 23.05, 5.5, BASE_H, 23.25, 7.83, DOOR_H, matWoodDark);    // Att Toilet 2 D3 (28"x84")
addSwingArc(23.25, 7.83, 2.33, Math.PI, Math.PI * 1.5);
addBox(doorsGroup, 31.25, 12.6, BASE_H, 33.58, 12.8, DOOR_H, matWoodDark);   // Common Toilet D3 (28"x84")
addSwingArc(31.25, 12.6, 2.33, 0, Math.PI / 2);
addBox(doorsGroup, 4.58, 21.05, BASE_H, 7.25, 21.25, DOOR_H, matWoodDark);   // Kitchen 2 D2 (32"x84")
addSwingArc(7.25, 21.25, 2.67, Math.PI, Math.PI * 1.5);
addBox(doorsGroup, 11.08, 36.08, BASE_H, 13.75, 36.28, DOOR_H, matWoodDark); // Bed 1 D1 (32"x84")
addSwingArc(13.75, 36.3, 2.67, Math.PI / 2, Math.PI);
addBox(doorsGroup, 24.25, 36.08, BASE_H, 24.45, 38.75, DOOR_H, matWoodDark); // Bed 2 D1 (32"x84")
addSwingArc(24.25, 36.08, 2.67, 0, Math.PI / 2);

// Puja Room & Kitchen 1 Arch Jambs/Lintels
addBox(winFramesGroup, 5.2, 30.9, BASE_H, 5.8, 31.1, DOOR_H + 0.5, matWoodMed);
addBox(winFramesGroup, 5.2, 34.7, BASE_H, 5.8, 34.9, DOOR_H + 0.5, matWoodMed);
addBox(winFramesGroup, 5.2, 30.9, DOOR_H + 0.3, 5.8, 34.9, DOOR_H + 0.5, matWoodMed);
addBox(winFramesGroup, 26.7, 22.4, BASE_H, 27.3, 22.6, DOOR_H + 0.5, matWoodMed);
addBox(winFramesGroup, 26.7, 27.4, BASE_H, 27.3, 27.6, DOOR_H + 0.5, matWoodMed);
addBox(winFramesGroup, 26.7, 22.4, DOOR_H + 0.3, 27.3, 27.6, DOOR_H + 0.5, matWoodMed);

// 3. Interior Walls
addWallY(13.75, 14.25, EXT_T, 8.33, matIntWall);  // Open vestibule y=8.33..11.75
addWallY(18.75, 19.25, EXT_T, 11.75, matIntWall);
addWallY(23.75, 24.25, EXT_T, 8.33, matIntWall);  // Open vestibule y=8.33..11.75

addWallX(14.25, 18.75, 7.83, 8.33, matIntWall, [[14.75, 17.08, BASE_H, DOOR_H]]);
addWallX(19.25, 23.75, 7.83, 8.33, matIntWall, [[20.92, 23.25, BASE_H, DOOR_H]]);

addWallX(EXT_T, PLOT_W - EXT_T, 11.75, 12.25, matIntWall, [
  [11.08, 13.75, BASE_H, DOOR_H],  // Bed 3 D2 (32"x84")
  [24.25, 26.92, BASE_H, DOOR_H],  // Bed 4 D1 (32"x84")
]);
addWallY(14.25, 14.75, 12.25, 14.0, matIntWall);
addWallY(23.25, 23.75, 12.25, 14.0, matIntWall);

// Left Wing: Kitchen 2 (6'-6" x 9'-0" at top) & Puja Room (4'-6" x 5'-0" at bottom)
addWallyPuja();
function addWallyPuja() {
  addWallY(7.25, 7.75, 12.25, 21.75, matIntWall, [[18.58, 21.25, BASE_H, DOOR_H]]);
  addWallX(EXT_T, 7.25, 21.25, 21.75, matIntWall);
  addWallX(EXT_T, 5.25, 30.08, 30.58, matIntWall);
  addWallY(5.25, 5.75, 30.08, 35.58, matIntWall, [[31.0, 34.8, BASE_H, DOOR_H + 0.5]]);
}

// Right Wing (Common Toilet 6'-0" x 6'-6", Kitchen 1 10'-0" x 9'-0")
addWallY(30.75, 31.25, 12.25, 19.25, matIntWall, [[12.6, 14.93, BASE_H, DOOR_H]]);
addWallX(26.75, PLOT_W - EXT_T, 18.75, 19.25, matIntWall);
addWallY(26.75, 27.25, 19.25, 28.75, matIntWall, [[22.5, 27.5, BASE_H, DOOR_H + 0.5]]);
addWallX(27.25, PLOT_W - EXT_T, 28.25, 28.75, matIntWall);

// Front Row
addWallX(EXT_T, 13.75, 35.58, 36.08, matIntWall);
addWallX(14.25, 19.25, 35.58, 36.08, matIntWall); // 5'-0" extended TV / foyer privacy wall
addWallY(13.75, 14.25, 35.58, HOUSE_D - EXT_T, matIntWall, [[36.3, 38.97, BASE_H, DOOR_H]]); // Bed 1 D1 (32"x84")

// Bedroom 2 + Study Nook (D1 door is horizontal at y=35.58..36.08, x=24.25..26.92)
addWallY(23.75, 24.25, 35.58, HOUSE_D - EXT_T, matIntWall);
addWallY(26.92, 27.42, 28.75, 36.08, matIntWall);
addWallX(24.25, 26.92, 35.58, 36.08, matIntWall, [[24.25, 26.92, BASE_H, DOOR_H]]);

// Front Boundary Walls, Driveway Gate (aligned to 15'-0" parking bay x=22.0..37.4) & Planters
const WALL_LOW_H = PATIO_H + 2.2;
addBox(structureGroup, 0, HOUSE_D, PATIO_H, 0.6, PLOT_D, WALL_LOW_H, matIntWall);
addBox(structureGroup, PLOT_W - 0.6, HOUSE_D, PATIO_H, PLOT_W, PLOT_D, WALL_LOW_H, matIntWall);
addBox(structureGroup, 0, PLOT_D - 0.6, PATIO_H, 22.0, PLOT_D, WALL_LOW_H, matIntWall);
addBox(structureGroup, PLOT_W - 0.6, PLOT_D - 0.6, PATIO_H, PLOT_W, PLOT_D, WALL_LOW_H, matIntWall);
// Open sliding driveway gate parked behind front-left wall
const matCounter = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 });
addBox(structureGroup, 7.0, PLOT_D - 0.95, PATIO_H + 0.15, 22.0, PLOT_D - 0.65, WALL_LOW_H - 0.1, matCounter);
addBox(structureGroup, 0.6, HOUSE_D, PATIO_H, 2.2, PLOT_D - 0.6, PATIO_H + 0.8, matSlab);

// 4. Furniture & Car
const matBedTeal = new THREE.MeshStandardMaterial({ color: 0x67a4b5, roughness: 0.85 });
const matBedGold = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.85 });
const matBedRed = new THREE.MeshStandardMaterial({ color: 0xc2635b, roughness: 0.85 });
const matWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
const matSofa = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.9 });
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
addBox(furnitureGroup, 11.5, 1.0, BASE_H, 13.5, 6.0, BASE_H + 6.5, matWoodDark);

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
addBox(furnitureGroup, 35.0, 16.5, BASE_H, 36.8, 18.3, BASE_H + 1.5, matWhite);
addBox(furnitureGroup, 31.6, 17.0, BASE_H, 33.4, 18.5, BASE_H + 2.7, matWhite);

// Center Hall Wardrobes (symmetrical) & Puja Altar
addBox(furnitureGroup, 14.8, 12.3, BASE_H, 18.7, 13.8, BASE_H + 6.5, matWoodDark);
addBox(furnitureGroup, 19.3, 12.3, BASE_H, 23.2, 13.8, BASE_H + 6.5, matWoodDark);
addBox(furnitureGroup, 1.0, 33.2, BASE_H, 4.9, 35.4, BASE_H + 3.5, matGold);

// Kitchens
addBox(furnitureGroup, 0.8, 12.4, BASE_H, 2.55, 21.0, BASE_H + 2.8, matCounter);
addBox(furnitureGroup, 2.55, 12.4, BASE_H, 6.2, 14.2, BASE_H + 2.8, matCounter);
addBox(furnitureGroup, 35.0, 19.4, BASE_H, 37.1, 28.0, BASE_H + 2.8, matCounter);
addBox(furnitureGroup, 28.5, 25.8, BASE_H, 35.0, 28.0, BASE_H + 2.8, matCounter);
addBox(furnitureGroup, 27.4, 19.4, BASE_H, 32.4, 21.6, BASE_H + 2.8, matCounter);

// Living / Dining (open south toward TV/foyer wall, west toward fireplace)
addBox(furnitureGroup, 10.5, 19.0, BASE_H, 15.0, 21.4, BASE_H + 2.3, matSofa);
addBox(furnitureGroup, 14.5, 21.6, BASE_H, 17.0, 26.8, BASE_H + 2.3, matSofa);
addBox(furnitureGroup, 11.6, 22.8, BASE_H, 13.6, 25.6, BASE_H + 1.3, matWoodDark);
// TV Console & Wall-Mounted TV centered on sofa axis along solid Bedroom 1 / foyer wall
addBox(furnitureGroup, 10.5, 34.2, BASE_H, 15.0, 35.5, BASE_H + 1.8, matWoodDark);
addBox(furnitureGroup, 10.65, 35.3, BASE_H + 2.2, 14.85, 35.5, BASE_H + 4.6, matCounter);

addBox(furnitureGroup, 19.8, 21.0, BASE_H, 23.2, 27.4, BASE_H + 2.5, matWoodMed);
[22.0, 24.2, 26.4].forEach((cy) => {
  addBox(furnitureGroup, 18.6, cy - 0.6, BASE_H, 19.6, cy + 0.6, BASE_H + 1.8, matBedTeal);
  addBox(furnitureGroup, 23.4, cy - 0.6, BASE_H, 24.4, cy + 0.6, BASE_H + 1.8, matBedGold);
});

// Planter bushes
[49.5, 52.5, 55.5, 58.2].forEach((py) => {
  addBox(furnitureGroup, 0.8, py, PATIO_H + 0.8, 2.0, py + 1.3, PATIO_H + 2.0, matPlant);
});

// Interior Fixtures: Kitchen Sinks, Stoves & Fridges
const matSteel = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.7 });
const matStove = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
// Kitchen 2 (top-left): sink, stove, fridge
addBox(furnitureGroup, 1.0, 15.2, BASE_H + 2.8, 2.3, 17.2, BASE_H + 2.9, matSteel);
addBox(furnitureGroup, 3.2, 12.6, BASE_H + 2.8, 5.2, 14.0, BASE_H + 2.95, matStove);
addBox(furnitureGroup, 0.9, 12.4, BASE_H, 2.6, 14.3, BASE_H + 5.8, matSteel);
// Kitchen 1 (right): sink, stove, fridge
addBox(furnitureGroup, 35.2, 22.5, BASE_H + 2.8, 36.8, 24.8, BASE_H + 2.9, matSteel);
addBox(furnitureGroup, 30.2, 26.0, BASE_H + 2.8, 32.5, 27.6, BASE_H + 2.95, matStove);
addBox(furnitureGroup, 27.5, 19.5, BASE_H, 29.5, 21.5, BASE_H + 5.8, matSteel);
// Living room rug under coffee table (cleanly above floor finish at BASE_H + 0.06)
const matRug = new THREE.MeshStandardMaterial({ color: 0x7c6f64, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
addBox(furnitureGroup, 9.8, 21.2, BASE_H + 0.08, 15.6, 27.0, BASE_H + 0.14, matRug);
// Bathroom shower trays & mirrors
addBox(furnitureGroup, 14.4, 1.0, BASE_H + 0.08, 17.0, 3.6, BASE_H + 0.18, matWhite);
addBox(furnitureGroup, 21.0, 1.0, BASE_H + 0.08, 23.6, 3.6, BASE_H + 0.18, matWhite);
addBox(furnitureGroup, 34.5, 12.4, BASE_H + 0.08, 37.1, 15.2, BASE_H + 0.18, matWhite);
addBox(furnitureGroup, 18.62, 6.1, BASE_H + 3.4, 18.73, 7.6, BASE_H + 5.6, matGlass);
addBox(furnitureGroup, 19.27, 6.1, BASE_H + 3.4, 19.38, 7.6, BASE_H + 5.6, matGlass);
addBox(furnitureGroup, 31.6, 18.58, BASE_H + 3.4, 33.4, 18.72, BASE_H + 5.6, matGlass);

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
// Floor 2 slab split around chimney chase cutout (x=0.75..2.45, y=24.25..27.75)
const cx0 = 0.75, cy0 = 24.25, cx1 = 2.45, cy1 = 27.75;
addBox(floor2Group, 0, 0, f2Base, PLOT_W, cy0, f2Floor, matSlab);
addBox(floor2Group, 0, cy1, f2Base, PLOT_W, HOUSE_D, f2Floor, matSlab);
addBox(floor2Group, 0, cy0, f2Base, cx0, cy1, f2Floor, matSlab);
addBox(floor2Group, cx1, cy0, f2Base, PLOT_W, cy1, f2Floor, matSlab);

// Floor 2 finishes (cleanly above f2Floor slab with zero Z-fighting and no overlap over chimney)
addBox(floor2Group, 0.75, 0.75, f2Floor + 0.02, 13.75, 11.75, f2Floor + 0.06, matWoodFloor);
addBox(floor2Group, 24.25, 0.75, f2Floor + 0.02, 37.25, 11.75, f2Floor + 0.06, matWoodFloor);
addBox(floor2Group, 0.75, 36.08, f2Floor + 0.02, 13.75, 47.08, f2Floor + 0.06, matWoodFloor);
addBox(floor2Group, 24.25, 35.58, f2Floor + 0.02, 37.25, 47.08, f2Floor + 0.06, matWoodFloor);
addBox(floor2Group, 14.25, 0.75, f2Floor + 0.02, 23.75, 7.83, f2Floor + 0.06, matBathFloor);
addBox(floor2Group, 0.75, 12.25, f2Floor + 0.02, 37.25, cy0, f2Floor + 0.06, matMarble);
addBox(floor2Group, cx1, cy0, f2Floor + 0.02, 37.25, cy1, f2Floor + 0.06, matMarble);
addBox(floor2Group, 0.75, cy1, f2Floor + 0.02, 37.25, 35.58, f2Floor + 0.06, matMarble);
addBox(floor2Group, 14.25, 35.58, f2Floor + 0.02, 23.75, 47.08, f2Floor + 0.06, matMarble); // F2 Lounge + Balcony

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

// Exterior walls + window frames & glass
const f2BackOps = [
  [4.5, 9.5, f2WinSill, f2WinHead], [15.5, 17.5, f2VentSill, f2VentHead],
  [20.5, 22.5, f2VentSill, f2VentHead], [28.5, 33.5, f2WinSill, f2WinHead],
];
addF2WallX(0, PLOT_W, 0, EXT_T, matExtWall, f2BackOps);
f2BackOps.forEach(([a, b, z0, z1]) => addWindowX(a, b, 0, EXT_T, z0, z1, floor2Group, f2DoorsGroup));

const f2LeftOps = [
  [3.75, 8.75, f2WinSill, f2WinHead], [17.5, 22.5, f2WinSill, f2WinHead], [39.0, 44.0, f2WinSill, f2WinHead],
];
addF2WallY(0, EXT_T, EXT_T, HOUSE_D - EXT_T, matExtWall, f2LeftOps);
f2LeftOps.forEach(([a, b, z0, z1]) => addWindowY(0, EXT_T, a, b, z0, z1, floor2Group, f2DoorsGroup));

// Chimney chase continuing straight up through Floor 2
addBox(floor2Group, 0.75, 24.25, f2Floor, 2.45, 27.75, f2Top, matIntWall);

const f2RightOps = [
  [3.75, 8.75, f2WinSill, f2WinHead], [18.0, 24.0, f2WinSill, f2WinHead], [39.0, 44.0, f2WinSill, f2WinHead],
];
addF2WallY(PLOT_W - EXT_T, PLOT_W, EXT_T, HOUSE_D - EXT_T, matExtWall, f2RightOps);
f2RightOps.forEach(([a, b, z0, z1]) => addWindowY(PLOT_W - EXT_T, PLOT_W, a, b, z0, z1, floor2Group, f2DoorsGroup));

addF2WallX(0, 14.25, HOUSE_D - EXT_T, HOUSE_D, matExtWall, [[4.5, 10.0, f2WinSill, f2WinHead]]);
addWindowX(4.5, 10.0, HOUSE_D - EXT_T, HOUSE_D, f2WinSill, f2WinHead, floor2Group, f2DoorsGroup);
addBox(floor2Group, 14.25, HOUSE_D - EXT_T, f2Floor, 23.75, HOUSE_D, f2Floor + 3.2, matExtWall); // Balcony parapet
// Balcony top handrail above parapet
addBox(floor2Group, 14.25, HOUSE_D - 0.55, f2Floor + 3.8, 23.75, HOUSE_D - 0.2, f2Floor + 4.0, matSteel);
[14.5, 17.5, 20.5, 23.5].forEach((rx) => {
  addBox(floor2Group, rx - 0.1, HOUSE_D - 0.48, f2Floor + 3.2, rx + 0.1, HOUSE_D - 0.27, f2Floor + 3.8, matSteel);
});
addF2WallX(23.75, PLOT_W, HOUSE_D - EXT_T, HOUSE_D, matExtWall, [[28.0, 33.5, f2WinSill, f2WinHead]]);
addWindowX(28.0, 33.5, HOUSE_D - EXT_T, HOUSE_D, f2WinSill, f2WinHead, floor2Group, f2DoorsGroup);

// Interior walls
addF2WallY(13.75, 14.25, EXT_T, 8.33, matIntWall);
addF2WallY(18.75, 19.25, EXT_T, 11.75, matIntWall);
addF2WallY(23.75, 24.25, EXT_T, 8.33, matIntWall);
addF2WallX(14.25, 18.75, 7.83, 8.33, matIntWall, [[14.75, 17.08, f2Floor, f2Door]]);
addF2WallX(19.25, 23.75, 7.83, 8.33, matIntWall, [[20.92, 23.25, f2Floor, f2Door]]);
addF2WallX(EXT_T, PLOT_W - EXT_T, 11.75, 12.25, matIntWall, [
  [11.08, 13.75, f2Floor, f2Door], [24.25, 26.92, f2Floor, f2Door],
]);
addF2WallX(EXT_T, 13.75, 35.58, 36.08, matIntWall, [[11.0, 13.67, f2Floor, f2Door]]);
addF2WallY(13.75, 14.25, 35.58, HOUSE_D - EXT_T, matIntWall);
addF2WallX(14.25, 23.75, 40.58, 41.08, matIntWall, [[17.5, 20.5, f2Floor, f2Door]]);
addF2WallY(23.75, 24.25, 35.58, HOUSE_D - EXT_T, matIntWall);
addF2WallY(26.92, 27.42, 28.75, 36.08, matIntWall);
addF2WallX(24.25, 26.92, 35.58, 36.08, matIntWall, [[24.25, 26.92, f2Floor, f2Door]]);

// Floor 2 Door Leaves
addBox(f2DoorsGroup, 8.41, 11.55, f2Floor, 11.08, 11.75, f2Door, matWoodDark);   // Bed 5 (32"x84")
addBox(f2DoorsGroup, 26.92, 11.55, f2Floor, 29.59, 11.75, f2Door, matWoodDark);  // Bed 6 (32"x84")
addBox(f2DoorsGroup, 14.75, 5.5, f2Floor, 14.95, 7.83, f2Door, matWoodDark);     // F2 Att Toilet 1
addBox(f2DoorsGroup, 23.05, 5.5, f2Floor, 23.25, 7.83, f2Door, matWoodDark);     // F2 Att Toilet 2
addBox(f2DoorsGroup, 11.0, 36.08, f2Floor, 11.2, 38.75, f2Door, matWoodDark);    // Bed 7 (32"x84")
addBox(f2DoorsGroup, 17.5, 37.6, f2Floor, 17.7, 40.58, f2Door, matWoodDark);     // Balcony Door
addBox(f2DoorsGroup, 24.25, 36.08, f2Floor, 24.45, 38.75, f2Door, matWoodDark);  // Guest / Study (32"x84")

// Floor 2 Furniture (Bed 5, Bed 6, Bed 7, Guest Bed, Lounge)
function addF2Bed(x0, y0, x1, y1, headSide, blanketMat) {
  addBox(f2FurnitureGroup, x0, y0, f2Floor, x1, y1, f2Floor + 1.5, matWhite);
  if (headSide === 'left') {
    addBox(f2FurnitureGroup, x0, y0, f2Floor + 1.5, x0 + 0.4, y1, f2Floor + 3.2, matWoodDark);
    addBox(f2FurnitureGroup, x0 + 2.2, y0 + 0.1, f2Floor + 1.5, x1 - 0.1, y1 - 0.1, f2Floor + 1.75, blanketMat);
  } else {
    addBox(f2FurnitureGroup, x1 - 0.4, y0, f2Floor + 1.5, x1, y1, f2Floor + 3.2, matWoodDark);
    addBox(f2FurnitureGroup, x0 + 0.1, y0 + 0.1, f2Floor + 1.5, x1 - 2.2, y1 - 0.1, f2Floor + 1.75, blanketMat);
  }
}
addF2Bed(1.0, 3.0, 7.2, 8.5, 'left', matBedGold);
addBox(f2FurnitureGroup, 11.5, 1.0, f2Floor, 13.5, 6.0, f2Floor + 6.5, matWoodDark);
addF2Bed(30.8, 3.0, 37.0, 8.5, 'right', matBedTeal);
addBox(f2FurnitureGroup, 24.5, 1.0, f2Floor, 26.5, 6.0, f2Floor + 6.5, matWoodDark);
addF2Bed(1.0, 39.0, 7.2, 44.5, 'left', matBedRed);
addBox(f2FurnitureGroup, 1.0, 36.2, f2Floor, 9.5, 38.2, f2Floor + 6.5, matWoodDark);
addF2Bed(30.8, 39.0, 37.0, 44.5, 'right', matBedGold);
addBox(f2FurnitureGroup, 24.5, 41.0, f2Floor, 26.5, 46.8, f2Floor + 6.5, matWoodDark);
addBox(f2FurnitureGroup, 27.0, 29.0, f2Floor, 35.0, 31.1, f2Floor + 2.5, matWoodMed);
// F2 Lounge sofa + coffee table
addBox(f2FurnitureGroup, 11.0, 20.0, f2Floor, 17.5, 22.4, f2Floor + 2.3, matSofa);
addBox(f2FurnitureGroup, 12.2, 23.6, f2Floor, 16.2, 26.2, f2Floor + 1.3, matWoodDark);
// F2 Toilets
addBox(f2FurnitureGroup, 16.8, 4.2, f2Floor, 18.6, 5.8, f2Floor + 1.5, matWhite);
addBox(f2FurnitureGroup, 16.8, 6.2, f2Floor, 18.6, 7.5, f2Floor + 2.7, matWhite);
addBox(f2FurnitureGroup, 19.4, 4.2, f2Floor, 21.2, 5.8, f2Floor + 1.5, matWhite);
addBox(f2FurnitureGroup, 19.4, 6.2, f2Floor, 21.2, 7.5, f2Floor + 2.7, matWhite);

// 4c. Removable Roof (sits cleanly on top of walls at WALL_H; no interior stairwell/mumty — external stairs later)
const matRoof = new THREE.MeshStandardMaterial({ color: 0x3f4756, roughness: 0.72 });
const eave = 0.6;
const slabT = 0.9;
const lipH = 0.55;
const lipT = 0.45;
const clr = 0.15;
const roofTop = WALL_H + slabT;

// Solid roof slab (with eave overhang)
addBox(roofGroup, -eave, -eave, WALL_H, PLOT_W + eave, HOUSE_D + eave, roofTop, matRoof);

// Terrace parapet walls (2.2 ft high, 0.5 ft thick) + Overhead Water Tank
addBox(roofGroup, 0, 0, roofTop, PLOT_W, 0.5, roofTop + 2.2, matExtWall);
addBox(roofGroup, 0, HOUSE_D - 0.5, roofTop, PLOT_W, HOUSE_D, roofTop + 2.2, matExtWall);
addBox(roofGroup, 0, 0.5, roofTop, 0.5, HOUSE_D - 0.5, roofTop + 2.2, matExtWall);
addBox(roofGroup, PLOT_W - 0.5, 0.5, roofTop, PLOT_W, HOUSE_D - 0.5, roofTop + 2.2, matExtWall);
addBox(roofGroup, 15.0, 1.5, roofTop, 23.0, 5.5, roofTop + 0.4, matSlab);
addBox(roofGroup, 15.5, 2.0, roofTop + 0.4, 22.5, 5.0, roofTop + 3.4, matSteel);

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

// 5. Room Labels (Ground Floor & Second Floor)
const roomSpecs = [
  ['BEDROOM 3', '13\'-0" × 11\'-0"', 7.2, 6.2],
  ['ATT. TOILET 1', '4\'-6" × 7\'-1"', 16.5, 4.5],
  ['ATT. TOILET 2', '4\'-6" × 7\'-1"', 21.5, 4.5],
  ['BEDROOM 4', '13\'-0" × 11\'-0"', 30.8, 6.2],
  ['KITCHEN 2', '6\'-6" × 9\'-0"', 4.0, 16.8],
  ['FIREPLACE', '5\'-0" × 2\'-0"', 2.2, 26.0],
  ['COMMON TOILET', '6\'-0" × 6\'-6"', 34.2, 15.5],
  ['PUJA ROOM', '4\'-6" × 5\'-0"', 3.0, 33.0],
  ['KITCHEN 1', '10\'-0" × 9\'-0"', 32.2, 23.8],
  ['LIVING / DINING HALL', '19\'-0" × 23\'-4"', 16.8, 24.2],
  ['BEDROOM 1', '13\'-0" × 11\'-0"', 7.2, 41.5],
  ['ENTRANCE FOYER', '9\'-6" × 11\'-6"', 19.0, 42.0],
  ['STUDY NOOK', '10\'-0" × 7\'-4"', 32.2, 32.4],
  ['BEDROOM 2', '13\'-0" × 11\'-0"', 30.8, 41.5],
  ['PARKING BAY', '15\'-0" × 12\'-0"', 29.5, 54.0],
];

roomSpecs.forEach(([title, dims, rx, ry]) => {
  const div = document.createElement('div');
  div.className = 'room-label';
  div.innerHTML = `${title}<span>${dims}</span>`;
  const obj = new CSS2DObject(div);
  obj.position.set(rx, WALL_H + 0.8, ry);
  gfRoomLabelsGroup.add(obj);
});

const f2RoomSpecs = [
  ['BEDROOM 5 (2F)', '13\'-0" × 11\'-0"', 7.2, 6.2],
  ['ATT. TOILET (2F)', '4\'-6" × 7\'-1"', 16.5, 4.5],
  ['ATT. TOILET (2F)', '4\'-6" × 7\'-1"', 21.5, 4.5],
  ['BEDROOM 6 (2F)', '13\'-0" × 11\'-0"', 30.8, 6.2],
  ['UPPER LOUNGE (2F)', '36\'-6" × 23\'-4"', 19.0, 24.0],
  ['BEDROOM 7 (2F)', '13\'-0" × 11\'-0"', 7.2, 41.5],
  ['BALCONY (2F)', '9\'-6" × 6\'-3"', 19.0, 44.2],
  ['STUDY / GUEST (2F)', '13\'-0" × 11\'-6"', 30.8, 41.5],
];
f2RoomSpecs.forEach(([title, dims, rx, ry]) => {
  const div = document.createElement('div');
  div.className = 'room-label';
  div.innerHTML = `${title}<span>${dims}</span>`;
  const obj = new CSS2DObject(div);
  obj.position.set(rx, f2Top + 0.8, ry);
  f2LabelsGroup.add(obj);
});

// 5b. Door & Window Dimension Callouts + Schedule Data
const DOOR_SCHEDULE = [
  { tag: 'MD', type: 'Main Double Door (60×84)', w: "5'-0\"", h: "7'-0\"", wFt: 5.0, loc: 'Entrance Foyer', x: 19.0, y: HOUSE_D - 0.3, z: DOOR_H + 0.6 },
  { tag: 'D1', type: 'Bedroom Door (32×84)', w: "2'-8\"", h: "7'-0\"", wFt: 2.67, loc: 'Bedroom 1', x: 14.0, y: 37.6, z: DOOR_H + 0.5 },
  { tag: 'D1', type: 'Bedroom Door (32×84)', w: "2'-8\"", h: "7'-0\"", wFt: 2.67, loc: 'Bedroom 2', x: 25.58, y: 35.8, z: DOOR_H + 0.5 },
  { tag: 'D1', type: 'Bedroom Door (32×84)', w: "2'-8\"", h: "7'-0\"", wFt: 2.67, loc: 'Bedroom 4', x: 25.58, y: 12.0, z: DOOR_H + 0.5 },
  { tag: 'D2', type: 'Room / Kitchen Door (32×84)', w: "2'-8\"", h: "7'-0\"", wFt: 2.67, loc: 'Bedroom 3', x: 12.4, y: 12.0, z: DOOR_H + 0.5 },
  { tag: 'D2', type: 'Room / Kitchen Door (32×84)', w: "2'-8\"", h: "7'-0\"", wFt: 2.67, loc: 'Kitchen 2', x: 7.5, y: 19.9, z: DOOR_H + 0.5 },
  { tag: 'D3', type: 'Toilet Door (28×84)', w: "2'-4\"", h: "7'-0\"", wFt: 2.33, loc: 'Att. Toilet 1', x: 15.9, y: 8.1, z: DOOR_H + 0.5 },
  { tag: 'D3', type: 'Toilet Door (28×84)', w: "2'-4\"", h: "7'-0\"", wFt: 2.33, loc: 'Att. Toilet 2', x: 22.1, y: 8.1, z: DOOR_H + 0.5 },
  { tag: 'D3', type: 'Toilet Door (28×84)', w: "2'-4\"", h: "7'-0\"", wFt: 2.33, loc: 'Common Toilet', x: 31.0, y: 13.75, z: DOOR_H + 0.5 },
  { tag: 'DP', type: 'Puja Arch Opening', w: "3'-9.6\"", h: "7'-6\"", wFt: 3.8, loc: 'Puja Room', x: 5.5, y: 32.9, z: DOOR_H + 0.9 },
  { tag: 'DK', type: 'Kitchen Arch', w: "5'-0\"", h: "7'-6\"", wFt: 5.0, loc: 'Kitchen 1', x: 27.0, y: 25.0, z: DOOR_H + 0.9 },
];

const WINDOW_SCHEDULE = [
  { tag: 'W1', type: 'Front Window', w: "5'-6\"", h: "4'-6\"", sill: "2'-6\"", wFt: 5.5, loc: 'Bedroom 1 Front', x: 7.25, y: HOUSE_D - 0.3, z: WIN_HEAD + 0.5 },
  { tag: 'W1', type: 'Front Window', w: "5'-6\"", h: "4'-6\"", sill: "2'-6\"", wFt: 5.5, loc: 'Bedroom 2 Front', x: 30.75, y: HOUSE_D - 0.3, z: WIN_HEAD + 0.5 },
  { tag: 'W2', type: 'Standard Window', w: "5'-0\"", h: "4'-6\"", sill: "2'-6\"", wFt: 5.0, loc: 'Bedroom 3 Back', x: 7.0, y: 0.3, z: WIN_HEAD + 0.5 },
  { tag: 'W2', type: 'Standard Window', w: "5'-0\"", h: "4'-6\"", sill: "2'-6\"", wFt: 5.0, loc: 'Bedroom 4 Back', x: 31.0, y: 0.3, z: WIN_HEAD + 0.5 },
  { tag: 'W2', type: 'Standard Window', w: "5'-0\"", h: "4'-6\"", sill: "2'-6\"", wFt: 5.0, loc: 'Bedroom 3 Left', x: 0.3, y: 6.25, z: WIN_HEAD + 0.5 },
  { tag: 'W2', type: 'Standard Window', w: "5'-0\"", h: "4'-6\"", sill: "2'-6\"", wFt: 5.0, loc: 'Bedroom 1 Left', x: 0.3, y: 41.5, z: WIN_HEAD + 0.5 },
  { tag: 'W2', type: 'Standard Window', w: "5'-0\"", h: "4'-6\"", sill: "2'-6\"", wFt: 5.0, loc: 'Bedroom 4 Right', x: PLOT_W - 0.3, y: 6.25, z: WIN_HEAD + 0.5 },
  { tag: 'W2', type: 'Standard Window', w: "5'-0\"", h: "4'-6\"", sill: "2'-6\"", wFt: 5.0, loc: 'Bedroom 2 Right', x: PLOT_W - 0.3, y: 41.5, z: WIN_HEAD + 0.5 },
  { tag: 'W3', type: 'Kitchen 2 Window', w: "4'-6\"", h: "4'-6\"", sill: "2'-6\"", wFt: 4.5, loc: 'Kitchen 2 Left', x: 0.3, y: 16.75, z: WIN_HEAD + 0.5 },
  { tag: 'W4', type: 'Kitchen 1 Window', w: "4'-0\"", h: "4'-6\"", sill: "2'-6\"", wFt: 4.0, loc: 'Kitchen 1 Right', x: PLOT_W - 0.3, y: 23.5, z: WIN_HEAD + 0.5 },
  { tag: 'V1', type: 'Toilet Ventilator', w: "2'-0\"", h: "2'-0\"", sill: "5'-0\"", wFt: 2.0, loc: 'Att. Toilet 1', x: 16.5, y: 0.3, z: VENT_HEAD + 0.5 },
  { tag: 'V1', type: 'Toilet Ventilator', w: "2'-0\"", h: "2'-0\"", sill: "5'-0\"", wFt: 2.0, loc: 'Att. Toilet 2', x: 21.5, y: 0.3, z: VENT_HEAD + 0.5 },
  { tag: 'V2', type: 'Common Toilet Vent', w: "2'-6\"", h: "2'-0\"", sill: "5'-0\"", wFt: 2.5, loc: 'Common Toilet', x: PLOT_W - 0.3, y: 15.25, z: VENT_HEAD + 0.5 },
];

DOOR_SCHEDULE.forEach((d) => {
  const div = document.createElement('div');
  div.className = 'opening-label door';
  div.textContent = `${d.tag} ${d.w}×${d.h}`;
  const obj = new CSS2DObject(div);
  obj.position.set(d.x, d.z, d.y);
  openingsLabelsGroup.add(obj);
});
WINDOW_SCHEDULE.forEach((w) => {
  const div = document.createElement('div');
  div.className = 'opening-label win';
  div.textContent = `${w.tag} ${w.w}×${w.h}`;
  const obj = new CSS2DObject(div);
  obj.position.set(w.x, w.z, w.y);
  openingsLabelsGroup.add(obj);
});

// Overall Map Dimension Lines (38'-0" x 59'-10", House 47'-10", Parking 12'-0") + Wall/Ceiling Callouts
const dimLineMat = new THREE.LineBasicMaterial({ color: 0xa1a1aa, transparent: true, opacity: 0.75 });
function addDimLine(x0, y0, x1, y1, text, tx, ty, zY = 0.2) {
  const pts = [new THREE.Vector3(x0, zY, y0), new THREE.Vector3(x1, zY, y1)];
  const tick = 0.7;
  const isHoriz = Math.abs(y1 - y0) < 0.01;
  if (isHoriz) {
    pts.push(
      new THREE.Vector3(x0, zY, y0 - tick), new THREE.Vector3(x0, zY, y0 + tick),
      new THREE.Vector3(x1, zY, y1 - tick), new THREE.Vector3(x1, zY, y1 + tick)
    );
  } else {
    pts.push(
      new THREE.Vector3(x0 - tick, zY, y0), new THREE.Vector3(x0 + tick, zY, y0),
      new THREE.Vector3(x1 - tick, zY, y1), new THREE.Vector3(x1 + tick, zY, y1)
    );
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  dimsGroup.add(new THREE.LineSegments(geo, dimLineMat));

  const div = document.createElement('div');
  div.className = 'room-label';
  div.textContent = text;
  const obj = new CSS2DObject(div);
  obj.position.set(tx, zY + 0.3, ty);
  dimsGroup.add(obj);
}

addDimLine(0, -2.2, PLOT_W, -2.2, '38\'-0"', PLOT_W / 2, -2.2);
addDimLine(-2.2, 0, -2.2, PLOT_D, '59\'-10"', -2.2, PLOT_D / 2);
addDimLine(PLOT_W + 2.2, 0, PLOT_W + 2.2, HOUSE_D, '47\'-10"', PLOT_W + 2.2, HOUSE_D / 2);
addDimLine(PLOT_W + 2.2, HOUSE_D, PLOT_W + 2.2, PLOT_D, '12\'-0"', PLOT_W + 2.2, (HOUSE_D + PLOT_D) / 2);
addDimLine(22.0, PLOT_D + 1.8, 37.4, PLOT_D + 1.8, '15\'-5" GATE', 29.7, PLOT_D + 1.8);

// Vertical & Wall Thickness Callouts
const wallCallouts = [
  ['EXT WALL 9"', 0.375, WALL_H + 0.4, 28.0],
  ['INT WALL 6"', 14.0, WALL_H + 0.4, 20.0],
  ['GF CLG 9\'-0" (+1\'-0" PLINTH)', -2.8, 5.5, 10.0],
];
wallCallouts.forEach(([txt, cx, cy, cz]) => {
  const div = document.createElement('div');
  div.className = 'opening-label';
  div.textContent = txt;
  const obj = new CSS2DObject(div);
  obj.position.set(cx, cy, cz);
  dimsGroup.add(obj);
});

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
document.getElementById('view-back').onclick = () => setCamera([19, 20, -40], [19, 5, 15]);
document.getElementById('view-side').onclick = () => setCamera([-45, 22, 30], [15, 5, 30]);
document.getElementById('view-living').onclick = () => setCamera([18, 22, 38], [17, 3, 22]);
document.getElementById('view-floor2').onclick = () => {
  const f2Toggle = document.getElementById('toggle-floor2');
  if (!f2Toggle.checked) {
    f2Toggle.checked = true;
    f2Toggle.dispatchEvent(new Event('change'));
  }
  setCamera([19, 48, 72], [19, 13, 28]);
};

document.getElementById('toggle-furniture').onchange = (e) => {
  furnitureGroup.visible = e.target.checked;
  f2FurnitureGroup.visible = e.target.checked;
};
document.getElementById('toggle-doors').onchange = (e) => {
  doorsGroup.visible = e.target.checked;
  f2DoorsGroup.visible = e.target.checked;
};
document.getElementById('toggle-openings-dims').onchange = (e) => {
  openingsLabelsGroup.visible = e.target.checked;
};
document.getElementById('toggle-swings').onchange = (e) => {
  swingsGroup.visible = e.target.checked;
};
document.getElementById('toggle-dims').onchange = (e) => {
  dimsGroup.visible = e.target.checked;
  syncFloatingBar();
};
const matXrayBrick = new THREE.MeshStandardMaterial({ color: 0xb94e38, roughness: 0.8, side: THREE.DoubleSide });
const matXrayConc = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, side: THREE.DoubleSide });
const matXraySteel = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45, metalness: 0.35, side: THREE.DoubleSide });
const matXrayFooting = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, side: THREE.DoubleSide });
const matXrayDim = new THREE.MeshStandardMaterial({ color: 0x334155, transparent: true, opacity: 0.14, depthWrite: false });

// 18 Structural RCC Columns (9" x 12": 4x4 grid + 2 exterior-wall columns — zero columns in Living Hall / Floor 2 lounge)
const colCoords = [
  // Row 1: Back exterior wall (y = 0.375)
  [0.375, 0.375], [14.0, 0.375], [24.0, 0.375], [37.625, 0.375],
  // Row 2: Back row interior wall (y = 12.0)
  [0.375, 12.0], [14.0, 12.0], [24.0, 12.0], [37.625, 12.0],
  // Middle exterior wall supports (Kitchen 2 left wall & Kitchen 1/Study Nook right wall)
  [0.375, 21.5], [37.625, 28.5],
  // Row 3: Front-row interior wall (y = 35.83)
  [0.375, 35.83], [14.0, 35.83], [24.0, 35.83], [37.625, 35.83],
  // Row 4: Front exterior wall (y = 47.455)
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
  [0.375, 35.83, 37.625, 35.83],
  [0.375, 47.455, 37.625, 47.455],
  // N-S beams (constant X)
  [0.375, 0.375, 0.375, 47.455],
  [14.0, 0.375, 14.0, 47.455],
  [24.0, 0.375, 24.0, 47.455],
  [37.625, 0.375, 37.625, 47.455],
];
beamSegments.forEach(([x0, y0, x1, y1]) => {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const angle = -Math.atan2(dy, dx);
  const isNS = Math.abs(dx) < 0.01;
  const isPrimaryLongGirder = isNS && (Math.abs(x0 - 14.0) < 0.01 || Math.abs(x0 - 24.0) < 0.01);
  const beamH = isPrimaryLongGirder ? 1.5 : 1.0; // 9"x18" for 23'-10" girders, 9"x12" for secondary/short spans
  const zStep = isNS ? 0.015 : 0.0; // Prevent coplanar top-face Z-fighting at beam intersections
  // Roof/Tie Beam (Ground Floor, top flush at WALL_H + 0.4)
  const geoTop = new THREE.BoxGeometry(len, beamH, 0.75);
  const mTop = new THREE.Mesh(geoTop, matXraySteel);
  mTop.position.set((x0 + x1) / 2, WALL_H + 0.4 - beamH / 2 + zStep, (y0 + y1) / 2);
  mTop.rotation.y = angle;
  mTop.castShadow = true;
  mTop.receiveShadow = true;
  columnsGroup.add(mTop);
  colMeshes.push(mTop);
  // Second Floor Roof Beam (top flush at WALL_H + 9.9)
  const mTop2 = new THREE.Mesh(geoTop, matXraySteel);
  mTop2.position.set((x0 + x1) / 2, WALL_H + 9.9 - beamH / 2 + zStep, (y0 + y1) / 2);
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

function computeExactBOQ() {
  const hasF2 = floor2Group.visible;
  const hasRoof = roofGroup.visible;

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

  // Exact bricks: 13.5 bricks/cu.ft (standard modular + mortar) * 1.05 (5% wastage)
  const bricksCount = Math.round(brickVol * 13.5 * 1.05);

  // Dynamic civil RCC Concrete (M20 1:1.5:3) computed from actual frame & slab geometry:
  const totalBeamLen = beamSegments.reduce((sum, [x0, y0, x1, y1]) => sum + Math.hypot(x1 - x0, y1 - y0), 0);
  const gfBeamVol = beamSegments.reduce((sum, [x0, y0, x1, y1]) => {
    const isNS = Math.abs(x1 - x0) < 0.01;
    const h = (isNS && (Math.abs(x0 - 14.0) < 0.01 || Math.abs(x0 - 24.0) < 0.01)) ? 1.5 : 1.0;
    return sum + Math.hypot(x1 - x0, y1 - y0) * 0.75 * h;
  }, 0);
  const gfFootings = colCoords.length * 4.0 * 4.0 * 1.25;
  const gfCols = colCoords.length * 0.81 * 0.96 * (WALL_H + 0.45 + 1.73);
  const plinthBeams = totalBeamLen * 0.85 * 0.81;
  const gfPcc = PLOT_W * HOUSE_D * 0.5 + PLOT_W * (PLOT_D - HOUSE_D) * 0.4;
  // Lintels computed from actual Door & Window opening widths (+1.0 ft bearing, 0.75 ft thick, 0.5 ft deep)
  const gfLintels = [...DOOR_SCHEDULE, ...WINDOW_SCHEDULE].reduce((s, o) => s + (o.wFt + 1.0) * 0.75 * 0.5, 0);
  const chimneyCutoutArea = 1.7 * 3.5;
  const roofSlabVol = (PLOT_W * HOUSE_D) * 0.9;
  const f2SlabVol = (PLOT_W * HOUSE_D - chimneyCutoutArea) * 0.9;
  const f2Cols = colCoords.length * 0.81 * 0.96 * 9.5;
  const f2Lintels = gfLintels * 0.88;

  const concreteCuFt = Math.round(
    gfFootings + plinthBeams + gfCols + gfPcc + gfLintels + gfBeamVol +
    (hasRoof ? roofSlabVol : 0) +
    (hasF2 ? (f2Cols + f2Lintels + gfBeamVol + f2SlabVol) : 0)
  );
  const concreteM3 = concreteCuFt * 0.0283168;

  // M20 dry volume (1.54x) + 1:6 Brick Mortar (25% of brickVol * 1.33 dry)
  const dryConcM3 = concreteM3 * 1.54;
  const dryMortarM3 = (brickVol * 0.0283168) * 0.25 * 1.33;

  const cementM3 = (1 / 5.5) * dryConcM3 + (1 / 7) * dryMortarM3;
  const cementBags = Math.round(cementM3 / 0.0347);
  const sandCuFt = Math.round(((1.5 / 5.5) * dryConcM3 + (6 / 7) * dryMortarM3) / 0.0283168);
  const gravelCuFt = Math.round(((3 / 5.5) * dryConcM3) / 0.0283168);

  const gfArea = Math.round(PLOT_W * HOUSE_D);
  const f2Area = Math.round(PLOT_W * HOUSE_D - chimneyCutoutArea);
  const builtUpSqFt = gfArea + (hasF2 ? f2Area : 0);
  const steelTons = ((builtUpSqFt * 3.5) / 1000).toFixed(1);

  return { builtUpSqFt, brickVol: Math.round(brickVol), bricksCount, concreteCuFt, concreteM3: concreteM3.toFixed(1), cementBags, sandCuFt, gravelCuFt, steelTons };
}

let xrayHighlight = 'all';

function updateMaterialEstimate() {
  if (typeof costModal !== 'undefined' && costModal && costModal.style.display === 'flex') {
    renderCostModal();
  }
}

let costCurrency = 'INR';
const COST_RATES = {
  INR: {
    bricks: 9, cement: 400, steel: 68000, sand: 65, gravel: 48,
    laborSqFt: 350, flooringSqFt: 120, doorsWinSqFt: 110, plumbingSqFt: 85, electricalSqFt: 75, paintingSqFt: 55,
  },
  USD: {
    bricks: 0.15, cement: 8, steel: 850, sand: 1.8, gravel: 1.4,
    laborSqFt: 18, flooringSqFt: 7, doorsWinSqFt: 6, plumbingSqFt: 5, electricalSqFt: 4.5, paintingSqFt: 3,
  },
};
const customCostItems = [
  { name: 'External Stairs (Future 2F)', cost: 0 },
];

function fmtMoney(val, cur = costCurrency) {
  if (cur === 'INR') {
    if (val >= 100000) return `₹${(val / 100000).toFixed(2)} L`;
    return `₹${Math.round(val).toLocaleString('en-IN')}`;
  }
  return `$${Math.round(val).toLocaleString('en-US')}`;
}

function computeCostBreakdown() {
  const b = computeExactBOQ();
  const r = COST_RATES[costCurrency];
  const totalArea = b.builtUpSqFt + 456; // built-up + parking slab
  const items = [
    { key: 'bricks', label: 'Bricks (9"/6" walls)', qty: b.bricksCount, unit: 'pcs', rate: r.bricks, cat: 'Material' },
    { key: 'cement', label: 'Cement (50 kg bags)', qty: b.cementBags, unit: 'bags', rate: r.cement, cat: 'Material' },
    { key: 'steel', label: 'TMT Steel (18 Cols + Slab)', qty: Number(b.steelTons), unit: 'tons', rate: r.steel, cat: 'Material' },
    { key: 'sand', label: 'River Sand', qty: b.sandCuFt, unit: 'ft³', rate: r.sand, cat: 'Material' },
    { key: 'gravel', label: 'Gravel (20 mm)', qty: b.gravelCuFt, unit: 'ft³', rate: r.gravel, cat: 'Material' },
    { key: 'laborSqFt', label: 'Civil Labor & Masonry', qty: b.builtUpSqFt, unit: 'sq.ft', rate: r.laborSqFt, cat: 'Labor' },
    { key: 'flooringSqFt', label: 'Flooring & Wall Tiles', qty: b.builtUpSqFt, unit: 'sq.ft', rate: r.flooringSqFt, cat: 'Finishing' },
    { key: 'doorsWinSqFt', label: 'Doors & Windows', qty: b.builtUpSqFt, unit: 'sq.ft', rate: r.doorsWinSqFt, cat: 'Finishing' },
    { key: 'plumbingSqFt', label: 'Plumbing & Sanitary', qty: b.builtUpSqFt, unit: 'sq.ft', rate: r.plumbingSqFt, cat: 'Finishing' },
    { key: 'electricalSqFt', label: 'Electrical & Lighting', qty: b.builtUpSqFt, unit: 'sq.ft', rate: r.electricalSqFt, cat: 'Finishing' },
    { key: 'paintingSqFt', label: 'Painting & Putty', qty: b.builtUpSqFt, unit: 'sq.ft', rate: r.paintingSqFt, cat: 'Finishing' },
  ];
  items.forEach((it) => { it.total = it.qty * it.rate; });
  const matTotal = items.filter((i) => i.cat === 'Material').reduce((s, i) => s + i.total, 0);
  const customTotal = customCostItems.reduce((s, c) => s + (Number(c.cost) || 0), 0);
  const grandTotal = items.reduce((s, i) => s + i.total, 0) + customTotal;
  const perSqFt = grandTotal / Math.max(1, b.builtUpSqFt);
  return { b, totalArea, items, matTotal, customTotal, grandTotal, perSqFt };
}

// (BOQ quantities are displayed in the Cost Estimator modal and CSV export)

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
    f2FurnitureGroup.visible = false;
    f2DoorsGroup.visible = false;
  } else {
    furnitureGroup.visible = document.getElementById('toggle-furniture').checked;
    doorsGroup.visible = document.getElementById('toggle-doors').checked;
    f2FurnitureGroup.visible = document.getElementById('toggle-furniture').checked;
    f2DoorsGroup.visible = document.getElementById('toggle-doors').checked;
  }
  syncFloatingBar();
  updateMaterialEstimate();
}

const floatingBar = document.getElementById('floating-bar');
const xraySep = document.getElementById('xray-sep');
const floatLabelsBtn = document.getElementById('float-labels-btn');
const floatDimsBtn = document.getElementById('float-dims-btn');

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
  floatDimsBtn.classList.toggle('active', dimsGroup.visible);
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
floatDimsBtn.onclick = () => {
  const next = !dimsGroup.visible;
  dimsGroup.visible = next;
  document.getElementById('toggle-dims').checked = next;
  syncFloatingBar();
};

// Door & Window Schedule Modal + CSV Export
const scheduleModal = document.getElementById('schedule-modal');
const scheduleBody = document.getElementById('schedule-body');
function openScheduleModal() {
  const doorRows = DOOR_SCHEDULE.map((d) =>
    `<tr><td><strong>${d.tag}</strong></td><td>${d.type}</td><td>${d.w} × ${d.h}</td><td>0'-0"</td><td>${d.loc}</td></tr>`
  ).join('');
  const winRows = WINDOW_SCHEDULE.map((w) =>
    `<tr><td><strong>${w.tag}</strong></td><td>${w.type}</td><td>${w.w} × ${w.h}</td><td>${w.sill}</td><td>${w.loc}</td></tr>`
  ).join('');
  scheduleBody.innerHTML = `
    <div>
      <div class="section-title">Door Schedule (Ground Floor — 2F Mirrored)</div>
      <table class="sched-table"><thead><tr><th>Tag</th><th>Type</th><th>Size (W × H)</th><th>Sill</th><th>Location</th></tr></thead><tbody>${doorRows}</tbody></table>
    </div>
    <div>
      <div class="section-title">Window &amp; Ventilator Schedule</div>
      <table class="sched-table"><thead><tr><th>Tag</th><th>Type</th><th>Size (W × H)</th><th>Sill</th><th>Location</th></tr></thead><tbody>${winRows}</tbody></table>
    </div>`;
  scheduleModal.style.display = 'flex';
}
document.getElementById('btn-schedule').onclick = openScheduleModal;
document.getElementById('float-schedule-btn').onclick = openScheduleModal;
document.getElementById('close-schedule-btn').onclick = () => { scheduleModal.style.display = 'none'; };
scheduleModal.onclick = (e) => { if (e.target === scheduleModal) scheduleModal.style.display = 'none'; };

// 2D Engineering Drawing / Blueprint Modal
const blueprintModal = document.getElementById('blueprint-modal');
const blueprintSheet = document.getElementById('blueprint-sheet');
let bpFloor = 'gf';
let bpGrid = true;
function renderBlueprint() {
  blueprintSheet.innerHTML = renderBlueprintSVG({
    floor: bpFloor,
    showGrid: bpGrid,
    doorSchedule: DOOR_SCHEDULE,
    windowSchedule: WINDOW_SCHEDULE,
  });
  document.getElementById('bp-floor-gf').classList.toggle('primary', bpFloor === 'gf');
  document.getElementById('bp-floor-2f').classList.toggle('primary', bpFloor === '2f');
  document.getElementById('bp-cols-toggle').classList.toggle('active', bpGrid);
}
function openBlueprintModal() {
  bpFloor = floor2Group.visible ? '2f' : 'gf';
  renderBlueprint();
  blueprintModal.style.display = 'flex';
}
document.getElementById('btn-blueprint').onclick = openBlueprintModal;
document.getElementById('float-blueprint-btn').onclick = openBlueprintModal;
document.getElementById('close-blueprint-btn').onclick = () => { blueprintModal.style.display = 'none'; };
blueprintModal.onclick = (e) => { if (e.target === blueprintModal) blueprintModal.style.display = 'none'; };
document.getElementById('bp-floor-gf').onclick = () => { bpFloor = 'gf'; renderBlueprint(); };
document.getElementById('bp-floor-2f').onclick = () => { bpFloor = '2f'; renderBlueprint(); };
document.getElementById('bp-cols-toggle').onclick = () => { bpGrid = !bpGrid; renderBlueprint(); };
document.getElementById('bp-print').onclick = () => window.print();
document.getElementById('bp-download-svg').onclick = () => {
  const svgText = blueprintSheet.innerHTML;
  downloadBlob(new Blob([svgText], { type: 'image/svg+xml' }), `house_engineering_drawing_${bpFloor}.svg`);
};

// Construction Cost Estimator Modal
const costModal = document.getElementById('cost-modal');
const costBody = document.getElementById('cost-body');
const costCurrencySel = document.getElementById('cost-currency');
function updateCostTotalsInPlace() {
  const c = computeCostBreakdown();
  const matEl = costBody.querySelector('#cost-mat-total');
  const sqEl = costBody.querySelector('#cost-per-sqft');
  const grandEl = costBody.querySelector('#cost-grand-total');
  if (matEl) matEl.textContent = fmtMoney(c.matTotal);
  if (sqEl) sqEl.textContent = fmtMoney(c.perSqFt);
  if (grandEl) grandEl.textContent = fmtMoney(c.grandTotal);
  c.items.forEach((it) => {
    const cell = costBody.querySelector(`[data-subtotal-key="${it.key}"]`);
    if (cell) cell.textContent = fmtMoney(it.total);
  });
}

function renderCostModal() {
  const c = computeCostBreakdown();
  const sym = costCurrency === 'INR' ? '₹' : '$';
  const scope = `Ground Floor${floor2Group.visible ? ' + 2nd Floor' : ''}${roofGroup.visible ? ' + Roof' : ''}`;
  costBody.innerHTML = `
    <div style="font-size:11.5px;color:var(--muted);">Active Scope: <strong style="color:var(--text);">${scope}</strong> (${c.b.builtUpSqFt.toLocaleString()} sq.ft built-up)</div>
    <div class="cost-summary-grid">
      <div class="cost-stat"><span>Materials Subtotal</span><strong id="cost-mat-total">${fmtMoney(c.matTotal)}</strong></div>
      <div class="cost-stat"><span>Rate / sq.ft</span><strong id="cost-per-sqft">${fmtMoney(c.perSqFt)}</strong></div>
      <div class="cost-stat"><span>Estimated Grand Total</span><strong id="cost-grand-total">${fmtMoney(c.grandTotal)}</strong></div>
    </div>
    <table class="sched-table">
      <thead><tr><th>Item</th><th>Quantity</th><th>Unit Rate (${sym})</th><th style="text-align:right;">Subtotal</th></tr></thead>
      <tbody>
        ${c.items.map((it) => `
          <tr>
            <td><strong>${it.label}</strong></td>
            <td>${it.qty.toLocaleString()} ${it.unit}</td>
            <td><input class="cost-input" type="number" step="any" min="0" data-rate-key="${it.key}" value="${it.rate}" /></td>
            <td style="text-align:right;"><strong data-subtotal-key="${it.key}">${fmtMoney(it.total)}</strong></td>
          </tr>`).join('')}
      </tbody>
    </table>
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <span class="section-title" style="margin:0;">Custom / Extra Items (Fixed Cost)</span>
        <button id="add-custom-cost-btn">+ Add Item</button>
      </div>
      <table class="sched-table">
        <tbody>
          ${customCostItems.map((ci, idx) => `
            <tr>
              <td><input class="cost-input" style="width:100%;text-align:left;" type="text" data-custom-name="${idx}" value="${ci.name}" placeholder="Item name" /></td>
              <td style="width:130px;text-align:right;">${sym} <input class="cost-input" type="number" step="any" min="0" data-custom-cost="${idx}" value="${ci.cost}" /></td>
              <td style="width:40px;text-align:right;"><button data-del-custom="${idx}" style="padding:3px 7px;">×</button></td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
  costBody.querySelectorAll('.cost-input[data-rate-key]').forEach((inp) => {
    inp.oninput = (e) => {
      COST_RATES[costCurrency][inp.dataset.rateKey] = Math.max(0, Number(e.target.value) || 0);
      updateCostTotalsInPlace();
    };
  });
  costBody.querySelectorAll('[data-custom-name]').forEach((inp) => {
    inp.oninput = (e) => { customCostItems[Number(inp.dataset.customName)].name = e.target.value; };
  });
  costBody.querySelectorAll('[data-custom-cost]').forEach((inp) => {
    inp.oninput = (e) => {
      customCostItems[Number(inp.dataset.customCost)].cost = Math.max(0, Number(e.target.value) || 0);
      updateCostTotalsInPlace();
    };
  });
  costBody.querySelectorAll('[data-del-custom]').forEach((btn) => {
    btn.onclick = () => {
      customCostItems.splice(Number(btn.dataset.delCustom), 1);
      renderCostModal();
      updateMaterialEstimate();
    };
  });
  const addBtn = costBody.querySelector('#add-custom-cost-btn');
  if (addBtn) {
    addBtn.onclick = () => {
      customCostItems.push({ name: 'Extra Item', cost: 0 });
      renderCostModal();
    };
  }
}
function openCostModal() {
  renderCostModal();
  costModal.style.display = 'flex';
}
document.getElementById('btn-cost').onclick = openCostModal;
document.getElementById('float-cost-btn').onclick = openCostModal;
document.getElementById('close-cost-btn').onclick = () => { costModal.style.display = 'none'; };
costModal.onclick = (e) => { if (e.target === costModal) costModal.style.display = 'none'; };
costCurrencySel.onchange = (e) => {
  costCurrency = e.target.value;
  renderCostModal();
  updateMaterialEstimate();
};
document.getElementById('cost-export-csv').onclick = () => {
  const c = computeCostBreakdown();
  const lines = [
    `Item,Quantity,Unit,Unit Rate (${costCurrency}),Subtotal (${costCurrency})`,
    ...c.items.map((it) => `${it.label},${it.qty},${it.unit},${it.rate},${it.total.toFixed(2)}`),
    ...customCostItems.map((ci) => `${ci.name},1,lump sum,${ci.cost},${(Number(ci.cost) || 0).toFixed(2)}`),
    `Grand Total,,,,${c.grandTotal.toFixed(2)}`,
  ];
  downloadBlob(new Blob([lines.join('\n')], { type: 'text/csv' }), 'house_cost_estimate.csv');
};

document.getElementById('export-boq-csv').onclick = () => {
  const b = computeExactBOQ();
  const lines = [
    'Category,Item,Quantity,Unit / Notes',
    `BOQ,Built-up Area,${b.builtUpSqFt},sq.ft (+456 sq.ft Parking)`,
    `BOQ,Bricks (9"/6"),${b.bricksCount},pcs (${b.brickVol} cu.ft)`,
    `BOQ,Concrete (M20),${b.concreteCuFt},cu.ft (${b.concreteM3} m3)`,
    `BOQ,Reinforcement Steel,${b.steelTons},Tons TMT`,
    `BOQ,Cement (50 kg),${b.cementBags},bags`,
    `BOQ,River Sand,${b.sandCuFt},cu.ft`,
    `BOQ,Gravel (20 mm),${b.gravelCuFt},cu.ft`,
    '',
    'Tag,Type,Width x Height,Sill,Location',
    ...DOOR_SCHEDULE.map((d) => `${d.tag},${d.type},${d.w} x ${d.h},0'-0",${d.loc}`),
    ...WINDOW_SCHEDULE.map((w) => `${w.tag},${w.type},${w.w} x ${w.h},${w.sill},${w.loc}`),
  ];
  downloadBlob(new Blob([lines.join('\n')], { type: 'text/csv' }), 'house_boq_and_schedule.csv');
};

viewModeSel.onchange = () => {
  xrayHighlight = 'all';
  applyViewMode();
};

document.getElementById('toggle-floor2').onchange = (e) => {
  floor2Group.visible = e.target.checked;
  f2LabelsGroup.visible = e.target.checked;
  gfRoomLabelsGroup.visible = !e.target.checked;
  const yOff = e.target.checked ? 9.9 : 0;
  roofGroup.position.y = yOff;
  applyViewMode();
};
document.getElementById('toggle-roof').onchange = (e) => {
  roofGroup.visible = e.target.checked;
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
  else if (h < 27.5) tag = 'Roof/Parapet';
  elevVal.innerHTML = `${h.toFixed(1)} ft<br/><span style="color:var(--muted);font-weight:400;">${tag}</span>`;
};

document.getElementById('wall-height').oninput = (e) => {
  const pct = Number(e.target.value);
  document.getElementById('wall-height-val').textContent = `${pct}%`;
  const scaleY = pct / 100;
  [wallCutawayGroup, winFramesGroup, doorsGroup].forEach((grp) => {
    grp.scale.y = scaleY;
    grp.position.y = BASE_H * (1 - scaleY);
  });
};

// Interactive 3D Distance Measurement Tool (press M or click Measure button)
let measureActive = false;
let measurePts = [];
const btnMeasure = document.getElementById('btn-measure');
const measureReadout = document.getElementById('measure-readout');
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let pointerDownPos = { x: 0, y: 0 };

function fmtFeetInches(ft) {
  const totalIn = Math.round(ft * 12);
  const f = Math.floor(totalIn / 12);
  const i = totalIn % 12;
  return `${f}'-${i}"`;
}

function toggleMeasureMode() {
  measureActive = !measureActive;
  btnMeasure.classList.toggle('primary', measureActive);
  measureReadout.style.display = measureActive ? 'block' : 'none';
  if (!measureActive) {
    measurePts = [];
    measureGroup.clear();
  } else {
    measureReadout.textContent = 'Click 1st point on model…';
  }
}
btnMeasure.onclick = toggleMeasureMode;
window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'm' && document.activeElement.tagName !== 'INPUT') {
    toggleMeasureMode();
  }
});

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
});
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!measureActive) return;
  if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 5) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects([structureGroup, floor2Group, roofGroup, furnitureGroup], true)
    .filter((h) => h.object.visible);
  if (!hits.length) return;
  const pt = hits[0].point.clone();
  if (measurePts.length >= 2) {
    measurePts = [];
    measureGroup.clear();
  }
  measurePts.push(pt);
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  marker.position.copy(pt);
  measureGroup.add(marker);
  if (measurePts.length === 1) {
    measureReadout.textContent = 'Click 2nd point on model…';
  } else {
    const [p1, p2] = measurePts;
    const distFt = p1.distanceTo(p2);
    const distM = (distFt * 0.3048).toFixed(2);
    const lineGeo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
    measureGroup.add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xfacc15 })));
    const mid = p1.clone().add(p2).multiplyScalar(0.5);
    const lblDiv = document.createElement('div');
    lblDiv.className = 'opening-label door';
    lblDiv.textContent = `${fmtFeetInches(distFt)} (${distM} m)`;
    const lblObj = new CSS2DObject(lblDiv);
    lblObj.position.set(mid.x, mid.y + 0.6, mid.z);
    measureGroup.add(lblObj);
    measureReadout.textContent = `Distance: ${fmtFeetInches(distFt)} (${distFt.toFixed(2)} ft / ${distM} m)`;
  }
});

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
