import * as THREE from "three";
import "./style.css";

const $ = (selector) => document.querySelector(selector);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x080d16);
scene.fog = new THREE.FogExp2(0x09111c, 0.0025);

const camera = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.1, 1500);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
$("#game").appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight(0x8cafd4, 0x141820, 1.35);
scene.add(hemi);
const moon = new THREE.DirectionalLight(0xb9d7ff, 2.1);
moon.position.set(-100, 140, -40);
moon.castShadow = true;
moon.shadow.mapSize.set(1024, 1024);
moon.shadow.camera.left = -180;
moon.shadow.camera.right = 180;
moon.shadow.camera.top = 180;
moon.shadow.camera.bottom = -180;
scene.add(moon);
const cityGlow = new THREE.PointLight(0xff7845, 95, 250, 2);
cityGlow.position.set(-85, 24, 55);
scene.add(cityGlow);
const horizonGlow = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.MeshBasicMaterial({ color: 0x101a2b, side: THREE.BackSide }));
scene.add(horizonGlow);

const routePoints = [
  [-80, 0, 5], [-80, 0, -28], [-66, 0, -54], [-38, 0, -69], [-7, 0, -76],
  [24, 0, -68], [48, 0, -53], [58, 0, -30], [65, 0, -8], [81, 0, 10],
  [82, 0, 32], [68, 0, 55], [43, 0, 67], [10, 0, 72], [-18, 0, 64],
  [-39, 0, 49], [-47, 0, 29], [-59, 0, 17], [-78, 0, 17],
].map(([x, y, z]) => new THREE.Vector3(x, y, z));
const route = new THREE.CatmullRomCurve3(routePoints, true, "catmullrom", 0.18);
route.arcLengthDivisions = 1600;
const routeLength = route.getLength();
const trackWidth = 20;
const segmentCount = 520;
const asphalt = new THREE.MeshStandardMaterial({ color: 0x242a31, roughness: 0.88, metalness: 0.07 });
const roadGeo = new THREE.BufferGeometry();
const roadVertices = [];
const roadIndices = [];
const roadNormals = [];
const roadUVs = [];
const routeSamples = [];
for (let i = 0; i <= segmentCount; i++) {
  const t = i / segmentCount;
  const point = route.getPointAt(t);
  const tangent = route.getTangentAt(t).normalize();
  const right = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
  routeSamples.push({ point, tangent, right });
  for (const edge of [-1, 1]) {
    const vertex = point.clone().addScaledVector(right, edge * trackWidth / 2);
    vertex.y = 0.06;
    roadVertices.push(vertex.x, vertex.y, vertex.z);
    roadNormals.push(0, 1, 0);
    roadUVs.push(edge * 0.5 + 0.5, t * 70);
  }
  if (i < segmentCount) {
    const a = i * 2;
    roadIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
}
roadGeo.setAttribute("position", new THREE.Float32BufferAttribute(roadVertices, 3));
roadGeo.setAttribute("normal", new THREE.Float32BufferAttribute(roadNormals, 3));
roadGeo.setAttribute("uv", new THREE.Float32BufferAttribute(roadUVs, 2));
roadGeo.setIndex(roadIndices);
const road = new THREE.Mesh(roadGeo, asphalt);
road.receiveShadow = true;
scene.add(road);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ color: 0x10151a, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.22;
ground.receiveShadow = true;
scene.add(ground);

const lineMat = new THREE.MeshBasicMaterial({ color: 0xd5d4c6 });
const yellowMat = new THREE.MeshBasicMaterial({ color: 0xd2a948 });
const whiteEdge = new THREE.MeshBasicMaterial({ color: 0xc3c6c6 });
function roadStrip(offset, width, material, dashed = false) {
  const pieces = dashed ? 48 : segmentCount;
  const step = dashed ? 0.006 : 1 / segmentCount;
  const count = dashed ? 0.0032 : 1 / segmentCount;
  const verts = [];
  const indices = [];
  for (let i = 0; i < pieces; i++) {
    const t = i / pieces;
    if (dashed && (i % 2 !== 0)) continue;
    const t2 = dashed ? t + count : t + step;
    const p1 = route.getPointAt(t % 1);
    const p2 = route.getPointAt(t2 % 1);
    const r1 = route.getTangentAt(t % 1);
    const r2 = route.getTangentAt(t2 % 1);
    const right1 = new THREE.Vector3(r1.z, 0, -r1.x).normalize();
    const right2 = new THREE.Vector3(r2.z, 0, -r2.x).normalize();
    const vertex = verts.length / 3;
    verts.push(
      p1.x + right1.x * (offset - width / 2), 0.075, p1.z + right1.z * (offset - width / 2),
      p1.x + right1.x * (offset + width / 2), 0.075, p1.z + right1.z * (offset + width / 2),
      p2.x + right2.x * (offset - width / 2), 0.075, p2.z + right2.z * (offset - width / 2),
      p2.x + right2.x * (offset + width / 2), 0.075, p2.z + right2.z * (offset + width / 2),
    );
    indices.push(vertex, vertex + 1, vertex + 2, vertex + 1, vertex + 3, vertex + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
}
roadStrip(-trackWidth / 2 + 0.45, 0.14, whiteEdge);
roadStrip(trackWidth / 2 - 0.45, 0.14, whiteEdge);
roadStrip(-3.3, 0.11, lineMat, true);
roadStrip(3.3, 0.11, lineMat, true);
roadStrip(0, 0.08, yellowMat, true);

const barrierMat = new THREE.MeshStandardMaterial({ color: 0x414951, metalness: 0.7, roughness: 0.35 });
const barrierPostMat = new THREE.MeshStandardMaterial({ color: 0x92999b, metalness: 0.8, roughness: 0.28 });
const barrierPostGeo = new THREE.BoxGeometry(0.18, 1.1, 0.18);
const barrierRailGeo = new THREE.BoxGeometry(0.3, 0.18, 3);
const barrierPosts = new THREE.InstancedMesh(barrierPostGeo, barrierPostMat, Math.ceil(segmentCount / 3) * 2);
const barrierRails = new THREE.InstancedMesh(barrierRailGeo, barrierMat, Math.ceil(segmentCount / 3) * 2);
const instanceTransform = new THREE.Object3D();
let barrierIndex = 0;
for (let i = 0; i < segmentCount; i += 3) {
  const sample = routeSamples[i];
  for (const side of [-1, 1]) {
    const center = sample.point.clone().addScaledVector(sample.right, side * (trackWidth / 2 + 1.5));
    instanceTransform.position.set(center.x, 0.62, center.z);
    instanceTransform.rotation.set(0, 0, 0);
    instanceTransform.updateMatrix();
    barrierPosts.setMatrixAt(barrierIndex, instanceTransform.matrix);
    instanceTransform.position.y = 1.05;
    instanceTransform.rotation.y = Math.atan2(sample.tangent.x, sample.tangent.z);
    instanceTransform.updateMatrix();
    barrierRails.setMatrixAt(barrierIndex, instanceTransform.matrix);
    barrierIndex++;
  }
}
barrierPosts.count = barrierIndex;
barrierRails.count = barrierIndex;
barrierPosts.castShadow = true;
barrierRails.castShadow = true;
scene.add(barrierPosts, barrierRails);

function makeLamp(position, rotation) {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x4d565b, metalness: 0.8, roughness: 0.3 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 8, 8), metal);
  pole.position.y = 4;
  group.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.12), metal);
  arm.position.set(0.76, 7.8, 0);
  group.add(arm);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.16, 0.42), new THREE.MeshBasicMaterial({ color: 0xffe6aa }));
  lamp.position.set(1.45, 7.7, 0);
  group.add(lamp);
  group.position.copy(position);
  group.rotation.y = rotation;
  scene.add(group);
}
for (let i = 0; i < segmentCount; i += 32) {
  const sample = routeSamples[i];
  for (const side of [-1, 1]) {
    const p = sample.point.clone().addScaledVector(sample.right, side * (trackWidth / 2 + 5.5));
    p.y = 0;
    makeLamp(p, Math.atan2(sample.tangent.x, sample.tangent.z) + (side < 0 ? Math.PI : 0));
  }
}

const buildingMaterials = [0x202c38, 0x293440, 0x353c44, 0x202934, 0x3c4146].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.15 })
);
const windowMat = new THREE.MeshBasicMaterial({ color: 0xffc871 });
const windowGeo = new THREE.PlaneGeometry(1.1, 1.5);
const windowPositions = [];
let seed = 95231;
function random() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
for (let i = 0; i < 145; i++) {
  const sample = routeSamples[Math.floor(random() * segmentCount)];
  const side = random() > 0.5 ? 1 : -1;
  const distance = 25 + random() * 150;
  const position = sample.point.clone().addScaledVector(sample.right, side * distance);
  const width = 8 + random() * 17;
  const depth = 8 + random() * 16;
  const height = 8 + Math.pow(random(), 2) * 55;
  const building = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), buildingMaterials[Math.floor(random() * buildingMaterials.length)]);
  building.position.set(position.x, height / 2 - 0.2, position.z);
  building.rotation.y = (random() - 0.5) * 0.25;
  building.castShadow = true;
  building.receiveShadow = true;
  scene.add(building);
  if (height > 22) {
    for (let floor = 2; floor < height - 3; floor += 5) {
      for (let x = -width / 2 + 1.5; x < width / 2 - 1; x += 3.3) {
        if (random() > 0.4) {
          windowPositions.push([position.x + x, floor, position.z + depth / 2 + 0.02]);
        }
      }
    }
    const windows = new THREE.InstancedMesh(windowGeo, windowMat, windowPositions.length);
    windowPositions.forEach(([x, y, z], i) => {
      instanceTransform.position.set(x, y, z);
      instanceTransform.rotation.set(0, 0, 0);
      instanceTransform.scale.set(1, 1, 1);
      instanceTransform.updateMatrix();
      windows.setMatrixAt(i, instanceTransform.matrix);
    });
    scene.add(windows);
  }
}

const carPaint = new THREE.MeshPhysicalMaterial({ color: 0xc32c30, metalness: 0.82, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.13 });
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x182632, metalness: 0.55, roughness: 0.13, transparent: true, opacity: 0.86 });
const tireMat = new THREE.MeshStandardMaterial({ color: 0x111315, roughness: 0.88 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xb5b9b9, metalness: 0.9, roughness: 0.23 });
const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff0cc });
const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xff283a });
function createCar(color = 0xc32c30, withHeadlights = true) {
  const root = new THREE.Group();
  const paint = carPaint.clone();
  paint.color.set(color);
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.62, 4.55), paint);
  body.position.y = 0.85;
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.16, 1.37), paint);
  hood.position.set(0, 1.17, 1.23);
  hood.castShadow = true;
  root.add(hood);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.63, 0.78, 1.85), glassMat);
  cabin.position.set(0, 1.43, -0.2);
  cabin.castShadow = true;
  root.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.13, 1.12), paint);
  roof.position.set(0, 1.86, -0.2);
  root.add(roof);
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 0.2), new THREE.MeshStandardMaterial({ color: 0x181b1e, metalness: 0.5, roughness: 0.35 }));
  frontBumper.position.set(0, 0.54, 2.28);
  root.add(frontBumper);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, 0.04), new THREE.MeshStandardMaterial({ color: 0x090c0d, metalness: 0.4, roughness: 0.6 }));
  grille.position.set(0, 0.72, 2.31);
  root.add(grille);
  for (const x of [-0.74, 0.74]) {
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.16, 0.05), headlightMat);
    headlight.position.set(x, 1.04, 2.31);
    root.add(headlight);
    if (withHeadlights) {
      const beam = new THREE.SpotLight(0xdce9ff, 80, 70, Math.PI / 8, 0.45, 1.2);
      beam.position.set(x, 1.08, 2.3);
      beam.target.position.set(x, 0, 35);
      root.add(beam, beam.target);
    }
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.05), tailLightMat);
    tail.position.set(x, 1.02, -2.31);
    root.add(tail);
  }
  const wheels = [];
  for (const x of [-1.12, 1.12]) {
    for (const z of [-1.45, 1.48]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.58, z);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.27, 24), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      pivot.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.29, 16), rimMat);
      rim.rotation.z = Math.PI / 2;
      pivot.add(rim);
      for (let spoke = 0; spoke < 5; spoke++) {
        const spokeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.36, 0.07), rimMat);
        spokeMesh.position.x = x > 0 ? 0.16 : -0.16;
        spokeMesh.rotation.x = spoke * Math.PI / 5;
        pivot.add(spokeMesh);
      }
      root.add(pivot);
      wheels.push({ pivot, front: z > 0 });
    }
  }
  if (withHeadlights) {
    const underglow = new THREE.PointLight(0xff2437, 2.2, 5, 2);
    underglow.position.set(0, 0.25, 0);
    root.add(underglow);
  }
  root.userData.wheels = wheels;
  return root;
}

const player = createCar();
scene.add(player);
const aiColors = [0x197c93, 0xd4a933, 0xd6d9dc];
const racers = [player];
const ai = aiColors.map((color, i) => {
  const car = createCar(color, false);
  car.userData.progress = 0.006 + i * 0.009;
  scene.add(car);
  racers.push(car);
  return { car, progress: 0.006 + i * 0.009, speed: 43 + i * 1.4, lane: [-4.3, 4.1, -0.8][i], phase: i * 1.6 };
});

const clock = new THREE.Clock();
let mode = "menu";
let progress = 0.02;
let speed = 0;
let lateral = 0;
let steer = 0;
let drift = 0;
let lap = 1;
let lapElapsed = 0;
let raceElapsed = 0;
let bestLap = Number(localStorage.getItem("night-run-best-lap")) || Infinity;
let countdown = 0;
let place = 1;
const keys = new Set();
const vec = new THREE.Vector3();
const cameraTarget = new THREE.Vector3();
const cameraPosition = new THREE.Vector3();
let mapUpdateElapsed = 0;
$("#best-time").textContent = Number.isFinite(bestLap) ? formatTime(bestLap) : "--:--.---";
$("#clock").textContent = new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Los_Angeles" }).format(new Date());

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const millis = Math.floor((seconds % 1) * 1000);
  return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}
function setCarTransform(car, t, offset, steeringAngle = 0, carSpeed = speed, delta = 0) {
  const point = route.getPointAt((t + 1) % 1);
  const tangent = route.getTangentAt((t + 1) % 1).normalize();
  const right = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
  point.addScaledVector(right, offset);
  point.y = 0.06;
  car.position.copy(point);
  const angle = Math.atan2(tangent.x, tangent.z);
  car.rotation.set(0, angle, 0, "YXZ");
  car.rotateY(steeringAngle * 0.13);
  car.rotation.z = drift * 0.035 * Math.sign(steer);
  for (const wheel of car.userData.wheels) {
    wheel.pivot.rotation.y = wheel.front ? steeringAngle * 0.38 : 0;
    wheel.pivot.rotation.x -= (carSpeed / 3.6) * delta / 0.39;
  }
}
function updateMap() {
  const canvas = $("#map");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(0.68, 0.55);
  ctx.beginPath();
  routeSamples.forEach(({ point }, i) => {
    const x = point.x, y = point.z;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.strokeStyle = "#798188";
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i < racers.length; i++) {
    const racer = racers[i];
    const t = i === 0 ? progress : racer.userData.progress;
    const point = route.getPointAt((t + 1) % 1);
    ctx.beginPath();
    ctx.arc(point.x, point.z, i === 0 ? 3.2 : 2.3, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? "#c3ff40" : "#fc8c68";
    ctx.fill();
  }
  ctx.restore();
}

function updateRace(delta) {
  if (mode === "race" && countdown <= 0) {
    const gas = keys.has("w") || keys.has("arrowup");
    const brake = keys.has("s") || keys.has("arrowdown");
    const left = keys.has("a") || keys.has("arrowleft");
    const right = keys.has("d") || keys.has("arrowright");
    const handbrake = keys.has(" ");
    const turn = (right ? 1 : 0) - (left ? 1 : 0);
    const acceleration = gas ? (speed < 100 ? 47 : 29) : 0;
    const braking = brake ? 95 : 0;
    speed += (acceleration - braking - 2.7 - speed * 0.023) * delta;
    if (handbrake) speed -= 20 * delta;
    speed = THREE.MathUtils.clamp(speed, 0, 320);
    const speedFactor = 0.25 + speed / 105;
    steer = THREE.MathUtils.damp(steer, turn * Math.min(speedFactor, 1.7), 8, delta);
    lateral += steer * (speed / 3.6) * delta * (handbrake ? 1.18 : 0.68);
    drift = THREE.MathUtils.damp(drift, handbrake && Math.abs(turn) > 0 && speed > 55 ? 1 : 0, 2.5, delta);
    lateral = THREE.MathUtils.clamp(lateral, -11.2, 11.2);
    if (Math.abs(lateral) > 8.6) speed = Math.max(50, speed - 48 * delta);
    progress += (speed / 3.6) * delta / routeLength;
    lapElapsed += delta;
    raceElapsed += delta;
    const currentLap = Math.floor(progress) + 1;
    if (currentLap > lap) {
      if (lapElapsed < bestLap) {
        bestLap = lapElapsed;
        localStorage.setItem("night-run-best-lap", String(bestLap));
        $("#best-time").textContent = formatTime(bestLap);
        $("#toast").classList.remove("hidden");
        setTimeout(() => $("#toast").classList.add("hidden"), 2200);
      }
      lap = currentLap;
      lapElapsed = 0;
      $("#lap").textContent = String(Math.min(lap, 3)).padStart(2, "0");
      if (lap > 3) finishRace();
    }
    $("#lap-time").textContent = formatTime(lapElapsed);
    for (const racer of ai) {
      const target = 52 + Math.sin(raceElapsed * 0.12 + racer.phase) * 3.8;
      racer.speed = THREE.MathUtils.damp(racer.speed, target, 0.12, delta);
      racer.progress += (racer.speed / 3.6) * delta / routeLength;
      racer.car.userData.progress = racer.progress;
      setCarTransform(racer.car, racer.progress, racer.lane + Math.sin(raceElapsed * 0.2 + racer.phase) * 0.25, 0, racer.speed, delta);
    }
    place = 1 + ai.filter((racer) => racer.progress > progress).length;
    $("#position").textContent = String(place).padStart(2, "0");
    $("#speed").textContent = String(Math.round(speed * 0.621371)).padStart(3, "0");
    $("#gear").textContent = String(Math.max(1, Math.min(7, Math.floor(speed / 42) + 1)));
    $("#rpm-bar").style.width = `${Math.min(100, (speed % 42) / 42 * 100)}%`;
  } else if (mode === "menu") {
    progress = 0.02 + Math.sin(clock.elapsedTime * 0.05) * 0.001;
    speed = 82;
    lateral = 0;
  }
  setCarTransform(player, progress, lateral, steer, speed, delta);
  const tangent = route.getTangentAt((progress + 1) % 1).normalize();
  vec.copy(player.position).addScaledVector(tangent, -10.7).add(new THREE.Vector3(0, 5.1, 0));
  cameraPosition.lerp(vec, 1 - Math.pow(0.001, delta));
  camera.position.copy(cameraPosition);
  cameraTarget.copy(player.position).addScaledVector(tangent, 12).add(new THREE.Vector3(0, 1.25, 0));
  camera.lookAt(cameraTarget);
  mapUpdateElapsed += delta;
  if (mapUpdateElapsed >= 0.1) {
    mapUpdateElapsed = 0;
    updateMap();
  }
}

function startRace() {
  mode = "race";
  progress = 0.02;
  speed = 0;
  lateral = 0;
  steer = 0;
  lap = 1;
  lapElapsed = 0;
  raceElapsed = 0;
  countdown = 3.5;
  ai.forEach((racer, i) => {
    racer.progress = 0.006 + i * 0.009;
    racer.speed = 43 + i * 1.4;
    racer.car.userData.progress = racer.progress;
  });
  $("#menu").classList.add("hidden");
  $("#hud").classList.remove("hidden");
  $("#result").classList.add("hidden");
  $("#countdown").textContent = "3";
}
function finishRace() {
  mode = "finished";
  $("#hud").classList.add("hidden");
  $("#result").classList.remove("hidden");
  $("#result-title").innerHTML = place === 1 ? "NIGHT<br /><span>OWNED.</span>" : "RACE<br /><span>OVER.</span>";
  $("#result-copy").textContent = `${place === 1 ? "The city has a new legend." : `You finished ${place}${place === 2 ? "ND" : place === 3 ? "RD" : "TH"}. The streets remember.`} Total time ${formatTime(raceElapsed)}.`;
}
function togglePause() {
  if (mode === "race") {
    mode = "paused";
    $("#pause").classList.remove("hidden");
  } else if (mode === "paused") {
    mode = "race";
    $("#pause").classList.add("hidden");
  }
}
$("#start-button").addEventListener("click", startRace);
$("#restart-button").addEventListener("click", startRace);
window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  keys.add(key);
  if (key === "escape") togglePause();
});
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());
window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1));
});

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  if (mode === "race" && countdown > 0) {
    countdown -= delta;
    $("#countdown").textContent = countdown > 2.5 ? "3" : countdown > 1.5 ? "2" : countdown > 0.5 ? "1" : "GO";
    if (countdown <= 0) $("#countdown").textContent = "";
  }
  updateRace(delta);
  renderer.render(scene, camera);
}
animate();
