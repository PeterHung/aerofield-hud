import * as THREE from 'three';
import {
  CameraViewMode,
  ControlInput,
  FieldClass,
  FlightMode,
  SubjectId,
  TelemetryData,
  WindDirection,
} from '../types/simulator';
import { FIELD_DIMENSIONS } from '../data/syllabus';
import { AvionicsAudioEngine } from './audioEngine';

/**
 * AEROFIELD 純 Web Three.js 3D 考場與無人多旋翼機物理模擬引擎
 * 徹底取代 Unity WebGL，實現秒開、60FPS 絲滑渲染、擬真草坪考場、動態風向袋與航空全息導引軌道
 */
export class DroneSimulatorEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private audio: AvionicsAudioEngine;

  // Dynamic Scene Groups
  private fieldGroup = new THREE.Group();
  private trajectoryGroup = new THREE.Group();
  private droneGroup = new THREE.Group();
  private droneTiltGroup = new THREE.Group();
  private shadowDot!: THREE.Mesh;
  private rotors: THREE.Object3D[] = [];
  private rotorDiscs: THREE.Mesh[] = [];
  private windsockPivot!: THREE.Group;
  private windsockSegments: THREE.Mesh[] = [];
  private trajectoryPulseMat!: THREE.MeshBasicMaterial;

  // Simulator Configuration
  private fieldClass: FieldClass = 'I';
  private flightMode: FlightMode = 'gps';
  private windDir: WindDirection = 270;
  private cameraMode: CameraViewMode = 'visual';
  private activeSubject: SubjectId = 'C';
  private showTrajectory = true;
  private paused = false;

  // Physics State
  private pos = new THREE.Vector3(0, 0, 0);
  private vel = new THREE.Vector3(0, 0, 0);
  private yawRad = 0; // 0 = Facing North (-Z), +CW => headingDeg = (yawRad * 180/PI)
  private pitchVisual = 0;
  private rollVisual = 0;
  private motorsArmed = false;
  private rotorSpinSpeed = 0;
  private batteryPct = 100;
  private windSpeedMs = 2.8;

  // Control Inputs
  private keyboardInput: ControlInput = { throttle: 0, yaw: 0, pitch: 0, roll: 0, precision: false };
  private joystickInput: ControlInput = { throttle: 0, yaw: 0, pitch: 0, roll: 0, precision: false };

  // Camera smoothing
  private camPosCurrent = new THREE.Vector3(0, 3.2, 13.5);
  private camLookCurrent = new THREE.Vector3(0, 1.2, 0);

  // Animation Loop
  private rafId: number | null = null;
  private lastTime = 0;
  private elapsedClock = 0;
  private telemetryCallback?: (telemetry: TelemetryData, dt: number) => void;
  private telemetryAccumulator = 0;

  constructor(
    container: HTMLElement,
    audio: AvionicsAudioEngine,
    onTelemetry?: (telemetry: TelemetryData, dt: number) => void
  ) {
    this.container = container;
    this.audio = audio;
    this.telemetryCallback = onTelemetry;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    // Scene & Atmosphere
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xb8d4e8, 0.0024);

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      54,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      900
    );
    this.camera.position.copy(this.camPosCurrent);

    this.buildSkyAndLighting();
    this.buildEnvironmentScenery();
    this.buildDroneModel();

    this.scene.add(this.fieldGroup);
    this.scene.add(this.trajectoryGroup);
    this.scene.add(this.droneGroup);

    this.rebuildField();
    this.rebuildTrajectory();

    window.addEventListener('resize', this.handleResize);
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private buildSkyAndLighting(): void {
    // Atmospheric sky dome shader (crisp aviation morning sky)
    const skyGeo = new THREE.SphereGeometry(520, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x1b5299) },
        midColor: { value: new THREE.Color(0x69a7d6) },
        horizonColor: { value: new THREE.Color(0xdbeaf6) },
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition).y;
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.22, max(h, 0.0)));
          col = mix(col, topColor, smoothstep(0.22, 0.78, max(h, 0.0)));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Hemisphere ambient lighting
    const hemi = new THREE.HemisphereLight(0xd8ecff, 0x3b5835, 0.85);
    hemi.position.set(0, 120, 0);
    this.scene.add(hemi);

    // Directional Sun Light with crisp shadows
    const sun = new THREE.DirectionalLight(0xfff6e5, 1.65);
    sun.position.set(55, 95, 48);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 280;
    const d = 65;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);
  }

  private createGrassTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Mowed airfield grass stripes
    const stripeCount = 8;
    const stripeW = canvas.width / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#4d7f3e' : '#447336';
      ctx.fillRect(i * stripeW, 0, stripeW, canvas.height);
    }

    // Fine organic turf micro-grain
    for (let i = 0; i < 14000; i++) {
      const x = Math.random() * canvas.width;
      const y = Math.random() * canvas.height;
      const shade = Math.random() > 0.5 ? 'rgba(130, 185, 95, 0.14)' : 'rgba(30, 58, 22, 0.15)';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, 2, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(22, 22);
    tex.anisotropy = 8;
    return tex;
  }

  private buildEnvironmentScenery(): void {
    // Expansive manicured airfield turf
    const groundGeo = new THREE.PlaneGeometry(760, 760);
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.createGrassTexture(),
      roughness: 0.92,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Distant mountain ridge ring (Taiwan Central Mountain aesthetic)
    const ridgeGeo = new THREE.CylinderGeometry(280, 310, 48, 48, 1, true);
    const posAttr = ridgeGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const y = posAttr.getY(i);
      if (y > 0) {
        const x = posAttr.getX(i);
        const z = posAttr.getZ(i);
        const angle = Math.atan2(z, x);
        const h = 14 + Math.sin(angle * 7) * 9 + Math.cos(angle * 13) * 6 + Math.sin(angle * 3) * 8;
        posAttr.setY(i, h);
      }
    }
    ridgeGeo.computeVertexNormals();
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: 0x5c778d,
      roughness: 1,
      side: THREE.BackSide,
      fog: true,
    });
    const ridge = new THREE.Mesh(ridgeGeo, ridgeMat);
    ridge.position.y = 14;
    this.scene.add(ridge);

    // Perimeter tree line (multi-tiered stylized realistic pines & cypress)
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4f3b2b, roughness: 0.9 });
    const leafDark = new THREE.MeshStandardMaterial({ color: 0x2a542f, roughness: 0.85 });
    const leafLight = new THREE.MeshStandardMaterial({ color: 0x3b6e3c, roughness: 0.85 });

    const treePositions: [number, number, number][] = [];
    for (let x = -115; x <= 115; x += 8.5) {
      const jitterX = Math.sin(x * 1.7) * 2.5;
      const z = -58 - Math.abs(Math.cos(x * 0.43)) * 18;
      const scale = 0.85 + Math.abs(Math.sin(x * 0.9)) * 0.65;
      treePositions.push([x + jitterX, z, scale]);
    }
    for (let z = -52; z <= 32; z += 11) {
      treePositions.push([-108 - Math.abs(Math.sin(z)) * 10, z, 0.9 + Math.abs(Math.cos(z)) * 0.5]);
      treePositions.push([108 + Math.abs(Math.cos(z)) * 10, z, 0.9 + Math.abs(Math.sin(z)) * 0.5]);
    }

    treePositions.forEach(([tx, tz, sc], idx) => {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 2.4, 7), trunkMat);
      trunk.position.y = 1.2;
      trunk.castShadow = true;
      tree.add(trunk);

      const mat = idx % 2 === 0 ? leafDark : leafLight;
      const tier1 = new THREE.Mesh(new THREE.ConeGeometry(2.2, 4.2, 8), mat);
      tier1.position.y = 4.0;
      tier1.castShadow = true;
      const tier2 = new THREE.Mesh(new THREE.ConeGeometry(1.65, 3.6, 8), mat);
      tier2.position.y = 6.2;
      tier2.castShadow = true;
      const tier3 = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.5, 8), leafLight);
      tier3.position.y = 8.0;
      tree.add(tier1, tier2, tier3);

      tree.position.set(tx, 0, tz);
      tree.scale.setScalar(sc);
      this.scene.add(tree);
    });

    // Command Shelter / Airfield Hangar Buildings (North-East)
    const shelterGroup = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.7 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x2c3c4f, roughness: 0.55, metalness: 0.35 });
    for (let i = 0; i < 3; i++) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.2, 4.5), wallMat);
      body.position.set(i * 8.2, 1.6, 0);
      body.castShadow = true;
      body.receiveShadow = true;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.35, 5.1), roofMat);
      roof.position.set(i * 8.2, 3.35, 0);
      roof.castShadow = true;
      shelterGroup.add(body, roof);
    }
    shelterGroup.position.set(28, 0, -42);
    this.scene.add(shelterGroup);

    // Dynamic 3D Aviation Windsock
    this.buildWindsock();
  }

  private buildWindsock(): void {
    const poleGroup = new THREE.Group();
    poleGroup.position.set(13, 0, -24);

    const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.3 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 8.2, 12), poleMat);
    pole.position.y = 4.1;
    pole.castShadow = true;
    poleGroup.add(pole);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.55, 0.35, 12),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 })
    );
    base.position.y = 0.175;
    poleGroup.add(base);

    this.windsockPivot = new THREE.Group();
    this.windsockPivot.position.set(0, 7.9, 0);
    poleGroup.add(this.windsockPivot);

    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65, side: THREE.DoubleSide });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65, side: THREE.DoubleSide });

    this.windsockSegments = [];
    for (let i = 0; i < 5; i++) {
      const r1 = 0.42 - i * 0.055;
      const r2 = 0.42 - (i + 1) * 0.055;
      const segGeo = new THREE.CylinderGeometry(r2, r1, 0.68, 12, 1, true);
      segGeo.rotateZ(-Math.PI / 2);
      const seg = new THREE.Mesh(segGeo, i % 2 === 0 ? orangeMat : whiteMat);
      seg.position.set(0.55 + i * 0.66, -i * 0.05, 0);
      this.windsockPivot.add(seg);
      this.windsockSegments.push(seg);
    }

    this.scene.add(poleGroup);
  }

  private createConeLabelSprite(text: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(8, 14, 25, 0.84)';
    ctx.beginPath();
    ctx.roundRect(14, 12, 100, 40, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.75)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#e0f7ff';
    ctx.font = 'bold 28px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 64, 33);

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.6, 0.8, 1);
    return sprite;
  }

  private createPylon(x: number, z: number, label: string): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.08, 0.58),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 })
    );
    base.position.y = 0.04;
    base.castShadow = true;

    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.78, 14),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 })
    );
    cone.position.y = 0.44;
    cone.castShadow = true;

    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.16, 0.16, 14),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x222222, roughness: 0.3 })
    );
    stripe.position.y = 0.52;

    const tag = this.createConeLabelSprite(label);
    tag.position.set(0, 1.35, 0);

    g.add(base, cone, stripe, tag);
    g.position.set(x, 0, z);
    return g;
  }

  private addGroundLine(points: THREE.Vector3[], color: number, width = 0.14): void {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const len = a.distanceTo(b);
      if (len < 0.01) continue;
      const geo = new THREE.PlaneGeometry(width, len);
      const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set((a.x + b.x) / 2, 0.025, (a.z + b.z) / 2);
      const angle = Math.atan2(b.x - a.x, b.z - a.z);
      mesh.rotation.z = -angle;
      this.fieldGroup.add(mesh);
    }
  }

  private addGroundCircle(cx: number, cz: number, radius: number, color: number, thickness = 0.14): void {
    const geo = new THREE.RingGeometry(Math.max(0.01, radius - thickness / 2), radius + thickness / 2, 72);
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(geo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cx, 0.028, cz);
    this.fieldGroup.add(ring);
  }

  private addGroundArc(
    cx: number,
    cz: number,
    radius: number,
    thetaStart: number,
    thetaLength: number,
    color: number,
    thickness = 0.16,
    segments = 72
  ): void {
    const geo = new THREE.RingGeometry(
      Math.max(0.01, radius - thickness / 2),
      radius + thickness / 2,
      segments,
      1,
      thetaStart,
      thetaLength
    );
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(cx, 0.029, cz);
    this.fieldGroup.add(mesh);
  }

  private addDashedGroundCircle(
    cx: number,
    cz: number,
    radius: number,
    color: number,
    dashCount = 36,
    thickness = 0.08
  ): void {
    const step = (Math.PI * 2) / dashCount;
    for (let i = 0; i < dashCount; i++) {
      this.addGroundArc(cx, cz, radius, i * step, step * 0.55, color, thickness, 4);
    }
  }

  private rebuildField(): void {
    while (this.fieldGroup.children.length > 0) {
      this.fieldGroup.remove(this.fieldGroup.children[0]);
    }

    const dims = FIELD_DIMENSIONS[this.fieldClass];
    const halfL = dims.length / 2;
    const r = dims.circleRadius;
    const rIn = dims.innerRadius;
    const rOut = dims.outerRadius;
    const southZ = dims.pilotSafetyZ;
    const northZ = dims.farBoundaryZ;

    // 1. Official Airfield Airspace Boundary (I: 80x20m, II: 120x30m, III: 160x40m)
    this.addGroundLine(
      [
        new THREE.Vector3(-halfL, 0, northZ),
        new THREE.Vector3(halfL, 0, northZ),
        new THREE.Vector3(halfL, 0, southZ),
        new THREE.Vector3(-halfL, 0, southZ),
        new THREE.Vector3(-halfL, 0, northZ),
      ],
      0xe2e8f0,
      0.16
    );

    // P3–H–P7 Lateral Extension Line (z = 0, Subject D line & Subject E leg 1/5 extension line)
    this.addGroundLine(
      [new THREE.Vector3(-halfL, 0, 0), new THREE.Vector3(halfL, 0, 0)],
      0xffffff,
      0.14
    );

    // Center North-South Reference Line (H -> P4 -> North)
    this.addGroundLine(
      [new THREE.Vector3(0, 0, southZ), new THREE.Vector3(0, 0, northZ)],
      0x94a3b8,
      0.08
    );

    // 2. Pilot Safety Line (South side behind H, high-visibility aviation orange-red)
    this.addGroundLine(
      [new THREE.Vector3(-halfL * 0.9, 0, southZ), new THREE.Vector3(halfL * 0.9, 0, southZ)],
      0xf97316,
      0.26
    );

    // 3. AC 107-005D Dual Figure-8 Rings (Centers at (-R, -R) and (+R, -R))
    // Outer figure-8 silhouette (smooth continuous RingGeometry arcs clipped cleanly at x = 0)
    const clipAngle = Math.acos(r / rOut); // ~44.4 deg
    // Left outer arc (x <= 0): thetaStart = clipAngle, thetaLength = 2*PI - 2*clipAngle
    this.addGroundArc(-r, -r, rOut, clipAngle, Math.PI * 2 - 2 * clipAngle, 0xffffff, 0.18, 72);
    // Right outer arc (x >= 0): thetaStart = -(PI - clipAngle), thetaLength = 2*(PI - clipAngle)
    this.addGroundArc(r, -r, rOut, -(Math.PI - clipAngle), 2 * (Math.PI - clipAngle), 0xffffff, 0.18, 72);

    // Inner circles (radius = 0.6 R, emergency landing zones for Subject F)
    this.addGroundCircle(-r, -r, rIn, 0xffffff, 0.16);
    this.addGroundCircle(r, -r, rIn, 0xffffff, 0.16);
    // Subtle cyan tint inside inner circles for clear emergency zone visibility
    const innerFillMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.1,
      side: THREE.DoubleSide,
    });
    const leftInnerDisc = new THREE.Mesh(new THREE.CircleGeometry(rIn - 0.1, 48), innerFillMat);
    leftInnerDisc.rotation.x = -Math.PI / 2;
    leftInnerDisc.position.set(-r, 0.022, -r);
    const rightInnerDisc = new THREE.Mesh(new THREE.CircleGeometry(rIn - 0.1, 48), innerFillMat);
    rightInnerDisc.rotation.x = -Math.PI / 2;
    rightInnerDisc.position.set(r, 0.022, -r);
    this.fieldGroup.add(leftInnerDisc, rightInnerDisc);

    // Centerline dashed guidance circles (radius = R, passing directly through P1-P7)
    this.addDashedGroundCircle(-r, -r, r, 0xfbbf24, 32, 0.08);
    this.addDashedGroundCircle(r, -r, r, 0xfbbf24, 32, 0.08);

    // 4. H Helipad at (0, 0, 0) — South pocket midpoint between P3 and P7, directly behind P4 by R
    const padCanvas = document.createElement('canvas');
    padCanvas.width = 256;
    padCanvas.height = 256;
    const pctx = padCanvas.getContext('2d')!;
    pctx.fillStyle = '#2563eb';
    pctx.beginPath();
    pctx.arc(128, 128, 114, 0, Math.PI * 2);
    pctx.fill();

    pctx.strokeStyle = '#ffffff';
    pctx.lineWidth = 14;
    pctx.beginPath();
    pctx.arc(128, 128, 108, 0, Math.PI * 2);
    pctx.stroke();

    pctx.strokeStyle = '#00e5ff';
    pctx.lineWidth = 4;
    pctx.beginPath();
    pctx.arc(128, 128, 94, 0, Math.PI * 2);
    pctx.stroke();

    pctx.fillStyle = '#ffffff';
    pctx.font = 'bold 126px "Space Grotesk", sans-serif';
    pctx.textAlign = 'center';
    pctx.textBaseline = 'middle';
    pctx.fillText('H', 128, 134);

    const padTex = new THREE.CanvasTexture(padCanvas);
    const padRadius = Math.min(2.2, Math.max(1.4, r * 0.24));
    const padMesh = new THREE.Mesh(
      new THREE.CircleGeometry(padRadius, 48),
      new THREE.MeshBasicMaterial({ map: padTex, transparent: true })
    );
    padMesh.rotation.x = -Math.PI / 2;
    padMesh.position.set(0, 0.034, 0);
    this.fieldGroup.add(padMesh);

    // Red outward-heading triangle marker directly in front of H (matches official CAA diagram)
    const triShape = new THREE.Shape();
    triShape.moveTo(0, 0.45);
    triShape.lineTo(-0.3, -0.3);
    triShape.lineTo(0.3, -0.3);
    triShape.closePath();
    const triMesh = new THREE.Mesh(
      new THREE.ShapeGeometry(triShape),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
    );
    triMesh.rotation.x = -Math.PI / 2;
    triMesh.position.set(0, 0.036, -(padRadius + 0.65));
    this.fieldGroup.add(triMesh);

    // 5. P1 - P7 Official AC 107-005D Basic Practical Exam Cones (7 cones, no P8)
    const coneCoords: [number, number, string][] = [
      [-r, -2 * r, 'P1'],     // Left circle 12 o'clock (far north)
      [-2 * r, -r, 'P2'],     // Left circle 9 o'clock (far west)
      [-r, 0, 'P3'],          // Left circle 6 o'clock (near south, collinear with H & P7)
      [0, -r, 'P4'],          // Figure-8 center tangent intersection (directly ahead of H by R)
      [r, -2 * r, 'P5'],      // Right circle 12 o'clock (far north)
      [2 * r, -r, 'P6'],      // Right circle 3 o'clock (far east)
      [r, 0, 'P7'],           // Right circle 6 o'clock (near south, collinear with P3 & H)
    ];
    coneCoords.forEach(([cx, cz, label]) => {
      this.fieldGroup.add(this.createPylon(cx, cz, label));
    });
  }

  private buildDroneModel(): void {
    this.droneGroup.add(this.droneTiltGroup);

    const carbonMat = new THREE.MeshStandardMaterial({ color: 0x161c26, roughness: 0.38, metalness: 0.65 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 });
    const cyanTrimMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00a8c6,
      emissiveIntensity: 0.8,
      roughness: 0.2,
    });

    // Sleek central carbon chassis (Enterprise Quadcopter look)
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.56), carbonMat);
    body.position.y = 0.24;
    body.castShadow = true;
    this.droneTiltGroup.add(body);

    const topCanopy = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.42), accentMat);
    topCanopy.position.y = 0.33;
    topCanopy.castShadow = true;
    this.droneTiltGroup.add(topCanopy);

    // Top cyan trim strip & GPS mast
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.02, 0.06), cyanTrimMat);
    trim.position.set(0, 0.36, -0.14);
    this.droneTiltGroup.add(trim);

    const gpsStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 8), accentMat);
    gpsStem.position.set(0, 0.41, 0.06);
    const gpsDome = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.035, 16), carbonMat);
    gpsDome.position.set(0, 0.47, 0.06);
    this.droneTiltGroup.add(gpsStem, gpsDome);

    // Front Gimbal Camera (faces -Z = North/Forward)
    const gimbal = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 14), carbonMat);
    gimbal.position.set(0, 0.17, -0.28);
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.04, 14),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0369a1, roughness: 0.1, metalness: 0.9 })
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.17, -0.34);
    this.droneTiltGroup.add(gimbal, lens);

    // Landing skids
    [-0.22, 0.22].forEach((sx) => {
      const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 8), carbonMat);
      leg1.position.set(sx, 0.12, -0.12);
      const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 8), carbonMat);
      leg2.position.set(sx, 0.12, 0.12);
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 8), carbonMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, 0.02, 0);
      this.droneTiltGroup.add(leg1, leg2, skid);
    });

    // 4 Arms, Motors, Navigation LEDs (Front = Green, Rear = Red) & Rotors
    const armConfigs: [number, number, boolean][] = [
      [-0.44, -0.44, true],  // Front-Left
      [0.44, -0.44, true],   // Front-Right
      [-0.44, 0.44, false],  // Rear-Left
      [0.44, 0.44, false],   // Rear-Right
    ];

    const propMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.5 });
    const discMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    armConfigs.forEach(([ax, az, isFront]) => {
      // Diagonal Arm
      const armLen = Math.hypot(ax, az);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, armLen, 10), carbonMat);
      arm.position.set(ax / 2, 0.25, az / 2);
      arm.rotation.z = Math.PI / 2;
      arm.rotation.y = -Math.atan2(az, ax);
      arm.castShadow = true;
      this.droneTiltGroup.add(arm);

      // Brushless Motor Bell
      const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.09, 14), accentMat);
      motor.position.set(ax, 0.28, az);
      this.droneTiltGroup.add(motor);

      // Aviation Navigation LED under motor mount
      const ledColor = isFront ? 0x10b981 : 0xef4444;
      const led = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 10, 10),
        new THREE.MeshBasicMaterial({ color: ledColor })
      );
      led.position.set(ax, 0.21, az);
      this.droneTiltGroup.add(led);

      // Spinning Rotor Assembly
      const rotorHub = new THREE.Group();
      rotorHub.position.set(ax, 0.34, az);

      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.01, 0.055), propMat);
      rotorHub.add(blade);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 10), cyanTrimMat);
      rotorHub.add(cap);

      const disc = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.29, 28), discMat.clone());
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.005;
      rotorHub.add(disc);

      this.droneTiltGroup.add(rotorHub);
      this.rotors.push(rotorHub);
      this.rotorDiscs.push(disc);
    });

    // Ground Vertical Projection Marker (helps pilot judge position over ground)
    const dotGeo = new THREE.RingGeometry(0.18, 0.32, 24);
    const dotMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    this.shadowDot = new THREE.Mesh(dotGeo, dotMat);
    this.shadowDot.rotation.x = -Math.PI / 2;
    this.shadowDot.position.y = 0.04;
    this.scene.add(this.shadowDot);
  }

  private rebuildTrajectory(): void {
    while (this.trajectoryGroup.children.length > 0) {
      this.trajectoryGroup.remove(this.trajectoryGroup.children[0]);
    }
    this.trajectoryGroup.visible = this.showTrajectory;

    const dims = FIELD_DIMENSIONS[this.fieldClass];
    const r = dims.circleRadius;
    const halfX = dims.length * 0.36;
    const farZ = dims.farBoundaryZ * 0.86;
    const windSign = this.windDir === 270 ? -1 : 1;

    this.trajectoryPulseMat = new THREE.MeshBasicMaterial({
      color: this.activeSubject === 'F' ? 0xf59e0b : 0x00e5ff,
      transparent: true,
      opacity: 0.85,
    });

    const addTube = (pts: THREE.Vector3[], radius = 0.08, color = 0x00e5ff, closed = false) => {
      if (pts.length < 2) return;
      const curve = new THREE.CatmullRomCurve3(pts, closed);
      const geo = new THREE.TubeGeometry(curve, Math.max(48, pts.length * 10), radius, 8, closed);
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.78,
      });
      this.trajectoryGroup.add(new THREE.Mesh(geo, mat));
    };

    const addHoverHalo = (x: number, y: number, z: number, color = 0x00e5ff, haloRadius = 0.95) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(haloRadius, 0.055, 10, 36),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.88 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, y, z);
      this.trajectoryGroup.add(ring);
    };

    if (this.activeSubject === 'B') {
      addHoverHalo(0, 1.5, 0, 0x00e5ff);
      addTube([new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(0, 1.5, 0)], 0.05, 0x38bdf8);
    } else if (this.activeSubject === 'C') {
      // Official AC 107-005D Subject C:
      // H(0,0) -> forward to P4(0,-R) -> Left Circle CCW (P4->P1->P2->P3->P4) -> Right Circle CW (P4->P5->P6->P7->P4) -> reverse back to H(0,0)
      addTube([new THREE.Vector3(0, 1.55, 0), new THREE.Vector3(0, 1.55, -r)], 0.075, 0x6ffbbe, false);

      const leftPts: THREE.Vector3[] = [];
      const rightPts: THREE.Vector3[] = [];
      const segs = 44;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        leftPts.push(new THREE.Vector3(-r + Math.cos(a) * r, 1.55, -r + Math.sin(a) * r));
        rightPts.push(new THREE.Vector3(r - Math.cos(a) * r, 1.55, -r + Math.sin(a) * r));
      }
      addTube(leftPts, 0.09, 0x00e5ff, true);
      addTube(rightPts, 0.09, 0xf59e0b, true);
      addHoverHalo(0, 1.55, 0, 0x6ffbbe);
      addHoverHalo(0, 1.55, -r, 0x00e5ff);
    } else if (this.activeSubject === 'D') {
      // Lateral maneuver along P3(-R, 0) -- H(0, 0) -- P7(+R, 0)
      addTube(
        [new THREE.Vector3(-r, 1.55, 0), new THREE.Vector3(0, 1.55, 0), new THREE.Vector3(r, 1.55, 0)],
        0.09,
        0x00e5ff
      );
      addHoverHalo(-r, 1.55, 0, 0xf59e0b);
      addHoverHalo(0, 1.55, 0, 0x6ffbbe);
      addHoverHalo(r, 1.55, 0, 0xf59e0b);
    } else if (this.activeSubject === 'E') {
      // Five-leg circuit: Leg 1 & Leg 5 strictly over P3-H-P7 extension line (z = 0)
      const alt = dims.circuitAltitude;
      const pts = [
        new THREE.Vector3(0, 1.5, 0),
        new THREE.Vector3(windSign * halfX * 0.65, alt * 0.72, 0),
        new THREE.Vector3(windSign * halfX, alt, 0),
        new THREE.Vector3(windSign * halfX, alt, farZ),
        new THREE.Vector3(-windSign * halfX, alt, farZ),
        new THREE.Vector3(-windSign * halfX, alt * 0.78, 0),
        new THREE.Vector3(0, 1.5, 0),
      ];
      addTube(pts, 0.14, 0x00e5ff, false);
      addHoverHalo(0, 1.5, 0, 0x6ffbbe);
      addHoverHalo(windSign * halfX, alt, farZ, 0x00e5ff, 1.4);
      addHoverHalo(-windSign * halfX, alt, farZ, 0x00e5ff, 1.4);
    } else if (this.activeSubject === 'F') {
      const alt = dims.circuitAltitude;
      const circuitPts = [
        new THREE.Vector3(0, 1.5, 0),
        new THREE.Vector3(windSign * halfX, alt, 0),
        new THREE.Vector3(windSign * halfX, alt, farZ),
        new THREE.Vector3(-windSign * halfX, alt, farZ),
      ];
      addTube(circuitPts, 0.13, 0x38bdf8, false);
      // Emergency glide slope directly into nearer inner circle center (-R, -R) or (+R, -R)
      addTube(
        [new THREE.Vector3(windSign * halfX * 0.55, alt * 0.85, farZ * 0.7), new THREE.Vector3(windSign * r, 1.5, -r), new THREE.Vector3(windSign * r, 0.15, -r)],
        0.13,
        0xf59e0b,
        false
      );
      addHoverHalo(-r, 0.35, -r, 0xf59e0b, dims.innerRadius * 0.85);
      addHoverHalo(r, 0.35, -r, 0xf59e0b, dims.innerRadius * 0.85);
    }
  }

  // Public Configuration API
  public setFieldClass(fc: FieldClass): void {
    if (this.fieldClass === fc) return;
    this.fieldClass = fc;
    this.rebuildField();
    this.rebuildTrajectory();
  }

  public setFlightMode(mode: FlightMode): void {
    this.flightMode = mode;
  }

  public setWindDirection(dir: WindDirection): void {
    this.windDir = dir;
    this.rebuildTrajectory();
  }

  public setCameraMode(mode: CameraViewMode): void {
    this.cameraMode = mode;
  }

  public setActiveSubject(subject: SubjectId): void {
    this.activeSubject = subject;
    this.rebuildTrajectory();
  }

  public setShowTrajectory(show: boolean): void {
    this.showTrajectory = show;
    this.trajectoryGroup.visible = show;
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public setKeyboardInput(input: Partial<ControlInput>): void {
    this.keyboardInput = { ...this.keyboardInput, ...input };
  }

  public setJoystickInput(input: Partial<ControlInput>): void {
    this.joystickInput = { ...this.joystickInput, ...input };
  }

  public toggleMotors(): boolean {
    if (this.motorsArmed && this.pos.y > 0.35) {
      // Prevent mid-air accidental disarm
      return this.motorsArmed;
    }
    this.motorsArmed = !this.motorsArmed;
    this.audio.playArmChime(this.motorsArmed);
    return this.motorsArmed;
  }

  public armMotors(): void {
    if (!this.motorsArmed) {
      this.motorsArmed = true;
      this.audio.playArmChime(true);
    }
  }

  public resetDrone(keepArmed = false): void {
    this.pos.set(0, 0, 0);
    this.vel.set(0, 0, 0);
    this.yawRad = 0;
    this.pitchVisual = 0;
    this.rollVisual = 0;
    this.motorsArmed = keepArmed;
    this.batteryPct = 100;
  }

  public getTelemetry(): TelemetryData {
    let headingDeg = ((this.yawRad * 180) / Math.PI) % 360;
    if (headingDeg < 0) headingDeg += 360;

    return {
      x: this.pos.x,
      y: this.pos.y,
      z: this.pos.z,
      vx: this.vel.x,
      vy: this.vel.y,
      vz: this.vel.z,
      groundSpeed: Math.hypot(this.vel.x, this.vel.z),
      verticalSpeed: this.vel.y,
      headingDeg,
      pitchDeg: (this.pitchVisual * 180) / Math.PI,
      rollDeg: (this.rollVisual * 180) / Math.PI,
      batteryPct: this.batteryPct,
      voltage: 21.6 + (this.batteryPct / 100) * 3.6,
      motorsArmed: this.motorsArmed,
      distanceFromH: Math.hypot(this.pos.x, this.pos.z),
      pathDrift: 0,
      altError: 0,
    };
  }

  private stepPhysics(dt: number): void {
    // Combine keyboard & virtual joystick inputs
    const scale = this.keyboardInput.precision ? 0.35 : 1.0;
    const throttle = THREE.MathUtils.clamp(this.keyboardInput.throttle + this.joystickInput.throttle, -1, 1) * scale;
    const yawIn = THREE.MathUtils.clamp(this.keyboardInput.yaw + this.joystickInput.yaw, -1, 1) * scale;
    const pitchIn = THREE.MathUtils.clamp(this.keyboardInput.pitch + this.joystickInput.pitch, -1, 1) * scale;
    const rollIn = THREE.MathUtils.clamp(this.keyboardInput.roll + this.joystickInput.roll, -1, 1) * scale;

    // Auto-arm if user pushes throttle up smoothly
    if (!this.motorsArmed && throttle > 0.25) {
      this.motorsArmed = true;
      this.audio.playArmChime(true);
    }

    if (this.motorsArmed) {
      // Yaw rotation (CW positive)
      const yawRate = 1.65; // rad/s
      this.yawRad += yawIn * yawRate * dt;

      // Forward (-Z when yaw=0) & Right (+X when yaw=0) vectors in world XZ
      const forwardX = Math.sin(this.yawRad);
      const forwardZ = -Math.cos(this.yawRad);
      const rightX = Math.cos(this.yawRad);
      const rightZ = Math.sin(this.yawRad);

      const isGps = this.flightMode === 'gps';
      const maxHorizAccel = isGps ? 12.5 : 8.5;
      const horizDamping = isGps ? 3.8 : 0.75; // ATTI slides smoothly with inertia

      // Control horizontal acceleration
      const ax = (forwardX * pitchIn + rightX * rollIn) * maxHorizAccel;
      const az = (forwardZ * pitchIn + rightZ * rollIn) * maxHorizAccel;

      // Wind drift (270° west wind pushes +X east; 90° east wind pushes -X west)
      const windPushX = this.pos.y > 0.2 ? (this.windDir === 270 ? 1 : -1) * (isGps ? 0.08 : 1.15) : 0;

      this.vel.x += (ax + windPushX) * dt;
      this.vel.z += az * dt;

      // Damping
      const dampFactor = Math.exp(-horizDamping * dt);
      this.vel.x *= dampFactor;
      this.vel.z *= dampFactor;

      // Clamp max horizontal speed
      const maxSpeed = isGps ? 6.5 : 8.2;
      const curSpd = Math.hypot(this.vel.x, this.vel.z);
      if (curSpd > maxSpeed) {
        this.vel.x = (this.vel.x / curSpd) * maxSpeed;
        this.vel.z = (this.vel.z / curSpd) * maxSpeed;
      }

      // Vertical velocity control
      const targetVy = throttle * 4.2;
      this.vel.y = THREE.MathUtils.lerp(this.vel.y, targetVy, Math.min(1, dt * 6.5));

      // Update Position
      this.pos.addScaledVector(this.vel, dt);

      // Ground contact & ceiling
      if (this.pos.y <= 0) {
        this.pos.y = 0;
        if (this.vel.y < 0) this.vel.y = 0;
        this.vel.x *= 0.8;
        this.vel.z *= 0.8;
      }
      if (this.pos.y > 45) {
        this.pos.y = 45;
        this.vel.y = Math.min(0, this.vel.y);
      }

      // Arena boundary soft clamp
      const maxRange = 140;
      this.pos.x = THREE.MathUtils.clamp(this.pos.x, -maxRange, maxRange);
      this.pos.z = THREE.MathUtils.clamp(this.pos.z, -maxRange, maxRange);

      // Visual attitude tilt (smooth body pitch/roll)
      const targetPitch = -pitchIn * 0.24;
      const targetRoll = -rollIn * 0.24;
      this.pitchVisual = THREE.MathUtils.lerp(this.pitchVisual, this.pos.y > 0.08 ? targetPitch : 0, Math.min(1, dt * 8));
      this.rollVisual = THREE.MathUtils.lerp(this.rollVisual, this.pos.y > 0.08 ? targetRoll : 0, Math.min(1, dt * 8));

      // Gentle battery drain
      const drainRate = 0.035 + (Math.abs(throttle) + Math.abs(pitchIn) + Math.abs(rollIn)) * 0.015;
      this.batteryPct = Math.max(5, this.batteryPct - drainRate * dt);

      this.rotorSpinSpeed = THREE.MathUtils.lerp(this.rotorSpinSpeed, 38 + Math.abs(throttle) * 16, dt * 6);
      this.audio.updateMotorSound(true, 0.45 + Math.abs(throttle) * 0.55 + curSpd * 0.05, this.pos.y);
    } else {
      // Gravity when disarmed
      if (this.pos.y > 0) {
        this.vel.y -= 9.8 * dt;
        this.pos.addScaledVector(this.vel, dt);
        if (this.pos.y <= 0) {
          this.pos.y = 0;
          this.vel.set(0, 0, 0);
        }
      } else {
        this.vel.set(0, 0, 0);
      }
      this.pitchVisual = THREE.MathUtils.lerp(this.pitchVisual, 0, dt * 8);
      this.rollVisual = THREE.MathUtils.lerp(this.rollVisual, 0, dt * 8);
      this.rotorSpinSpeed = THREE.MathUtils.lerp(this.rotorSpinSpeed, 0, dt * 4);
      this.audio.updateMotorSound(false, 0, this.pos.y);
    }

    // Apply transforms to Drone 3D Model
    this.droneGroup.position.copy(this.pos);
    this.droneGroup.rotation.y = -this.yawRad;
    this.droneTiltGroup.rotation.x = this.pitchVisual;
    this.droneTiltGroup.rotation.z = this.rollVisual;

    // Spin rotors & update blur disc opacity
    const discAlpha = THREE.MathUtils.clamp((this.rotorSpinSpeed - 8) / 30, 0, 0.28);
    this.rotors.forEach((rObj, idx) => {
      rObj.rotation.y += (idx % 2 === 0 ? 1 : -1) * this.rotorSpinSpeed * dt;
    });
    this.rotorDiscs.forEach((disc) => {
      (disc.material as THREE.MeshBasicMaterial).opacity = discAlpha;
    });

    // Update ground projection ring
    this.shadowDot.position.set(this.pos.x, 0.04, this.pos.z);
    this.shadowDot.visible = this.pos.y > 0.15;
  }

  private updateWindsock(): void {
    if (!this.windsockPivot) return;
    // 270° west wind blows toward +X (rotY = 0); 90° east wind blows toward -X (rotY = PI)
    const targetRotY = this.windDir === 270 ? 0 : Math.PI;
    this.windsockPivot.rotation.y = THREE.MathUtils.lerp(this.windsockPivot.rotation.y, targetRotY, 0.08);
    this.windsockSegments.forEach((seg, idx) => {
      const wave = Math.sin(this.elapsedClock * 5.2 - idx * 0.7) * (0.04 + idx * 0.025);
      seg.position.z = wave;
      seg.position.y = -idx * 0.04 + Math.cos(this.elapsedClock * 4.1 - idx * 0.5) * 0.02;
    });
  }

  private updateCamera(dt: number): void {
    const dims = FIELD_DIMENSIONS[this.fieldClass];
    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();

    const forwardX = Math.sin(this.yawRad);
    const forwardZ = -Math.cos(this.yawRad);

    if (this.cameraMode === 'visual') {
      // Pilot standing behind safety line south of H looking north across H & figure-8 field
      const pilotZ = dims.pilotSafetyZ + dims.circleRadius * 1.18;
      desiredPos.set(0, 3.0 + dims.circleRadius * 0.12, pilotZ);
      desiredLook.set(
        this.pos.x * 0.72,
        Math.max(0.8, this.pos.y * 0.88),
        Math.min(-dims.circleRadius * 0.65, this.pos.z * 0.72 - dims.circleRadius * 0.45)
      );
    } else if (this.cameraMode === 'chase') {
      // Smooth third-person behind drone tail
      desiredPos.set(this.pos.x - forwardX * 5.2, this.pos.y + 2.1, this.pos.z - forwardZ * 5.2);
      desiredLook.set(this.pos.x + forwardX * 4.0, this.pos.y + 0.3, this.pos.z + forwardZ * 4.0);
    } else if (this.cameraMode === 'fpv') {
      // Front gimbal first-person cockpit perspective
      desiredPos.set(this.pos.x + forwardX * 0.4, this.pos.y + 0.25, this.pos.z + forwardZ * 0.4);
      desiredLook.set(
        this.pos.x + forwardX * 20,
        this.pos.y + 0.25 - Math.sin(this.pitchVisual) * 14,
        this.pos.z + forwardZ * 20
      );
    } else {
      // Top-down tactical overview centered on figure-8 field (0, -R)
      const topHeight = dims.circleRadius * 5.4;
      desiredPos.set(0, topHeight, -dims.circleRadius * 0.85);
      desiredLook.set(0, 0, -dims.circleRadius * 0.9);
    }

    const lerpSpeed = this.cameraMode === 'fpv' ? 18 : 6.5;
    this.camPosCurrent.lerp(desiredPos, Math.min(1, dt * lerpSpeed));
    this.camLookCurrent.lerp(desiredLook, Math.min(1, dt * lerpSpeed));
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (!this.paused) {
      this.elapsedClock += dt;
      this.stepPhysics(dt);
      this.updateWindsock();
    }

    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    // Emit telemetry at ~20Hz for smooth HUD without unnecessary React overhead
    this.telemetryAccumulator += dt;
    if (this.telemetryAccumulator >= 0.05) {
      const stepDt = this.paused ? 0 : this.telemetryAccumulator;
      this.telemetryAccumulator = 0;
      if (this.telemetryCallback) {
        this.telemetryCallback(this.getTelemetry(), stepDt);
      }
    }
  };

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
