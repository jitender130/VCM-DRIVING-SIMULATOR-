import {
  AIRPORT_INTERVAL,
  BiomeDef,
  BREAKERS_10KM,
  BUS_STOP_POSITIONS_10KM,
  BusStopDef,
  clamp,
  ControlPanelMode,
  getBiomeInfo,
  getMacroHeight,
  getRoadHeight,
  getSignalState,
  getVehMaxDialSpd,
  isAirportZone,
  lerpColor,
  MAP_LEN_M,
  PETROL_PUMPS,
  PlayMode,
  RUNWAY_LEN,
  TOLL_PLAZAS,
  TollPlazaDef,
  TRAFFIC_SIGNALS,
  TrafficSignalDef,
  TrafficVehicle,
  TrailerType,
  VehicleDef,
  WeatherMode,
} from './data';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  kind: 'fire' | 'dark' | 'tire' | 'grey' | 'spark';
}

export interface WeatherDrop {
  x: number;
  y: number;
  l: number;
  s: number;
}

export interface CloudDef {
  x: number;
  y: number;
  w: number;
}

export interface RenderContextState {
  currentVeh: VehicleDef;
  controlPanelMode: ControlPanelMode;
  driveMode: '4x2' | '4x4';
  weatherMode: WeatherMode;
  playMode: PlayMode;
  parkBrake: boolean;
  beamLevel: number;
  hazardOn: boolean;
  wiperOn: boolean;
  wiperPhase: number;
  propPhase: number;
  smoothCamH: number;
  camPanX: number;
  camZoomVal: number;
  interiorView?: boolean;
  macroSlope?: number;
  playerLaneX?: number;
  steerInput?: number;
  steerAngle?: number;
  vehHealth?: number;
  gameState: {
    engineRunning: boolean;
    speed: number;
    distance: number;
    gear?: number;
    rpm?: number;
    brake: number;
    pitchAngle: number;
    tireSlip: number;
    suspensionOffset: number;
    verticalOffset: number;
    dynPitch: number;
    camShake: number;
  };
  planeState: {
    altitude: number;
    pitchDeg: number;
    throttle: number;
    gearDown: boolean;
    flapsDeg: number;
    spoilerOn: boolean;
    afterburner: boolean;
  };
  activeMission: {
    type: 'bus_loop' | 'delivery' | 'flight';
    title?: string;
    visual?: string;
    targetM?: number;
  } | null;
  busPassengers: Array<{ shirt: string }>;
  getBusStopAtIndex: (idx: number) => BusStopDef;
  simTime?: number;
  trafficVehicles?: TrafficVehicle[];
  tollBarriers?: Record<number, number>;
  nextLandmarkText?: string;
  particles: Particle[];
  weatherDrops: WeatherDrop[];
  clouds: CloudDef[];
}

function roundRectPath(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number | [number, number, number, number]): void {
  const d = Array.isArray(r) ? r : [r, r, r, r];
  c.beginPath();
  c.moveTo(x + d[0], y);
  c.lineTo(x + w - d[1], y);
  c.quadraticCurveTo(x + w, y, x + w, y + d[1]);
  c.lineTo(x + w, y + h - d[2]);
  c.quadraticCurveTo(x + w, y + h, x + w - d[2], y + h);
  c.lineTo(x + d[3], y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - d[3]);
  c.lineTo(x, y + d[0]);
  c.quadraticCurveTo(x, y, x + d[0], y);
  c.closePath();
}

export function drawSpeedometer(sCtx: CanvasRenderingContext2D, speedoCanvas: HTMLCanvasElement, state: RenderContextState): void {
  const w = speedoCanvas.width;
  const h = speedoCanvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const r = w * 0.44;
  sCtx.clearRect(0, 0, w, h);

  const isA = state.controlPanelMode === 'advance' || state.currentVeh.cat === 'plane';
  const g = sCtx.createRadialGradient(cx, cy, r * 0.72, cx, cy, r);
  if (isA) {
    g.addColorStop(0, '#0f172a');
    g.addColorStop(0.86, '#1e293b');
    g.addColorStop(1, '#38bdf8');
  } else {
    g.addColorStop(0, '#fff');
    g.addColorStop(0.86, '#f1f5f9');
    g.addColorStop(1, '#94a3b8');
  }
  sCtx.fillStyle = g;
  sCtx.beginPath();
  sCtx.arc(cx, cy, r, 0, Math.PI * 2);
  sCtx.fill();
  sCtx.strokeStyle = isA ? '#38bdf8' : '#334155';
  sCtx.lineWidth = 4;
  sCtx.stroke();

  const maxS = getVehMaxDialSpd(state.currentVeh);
  const sA = Math.PI * 0.75;
  const sw = Math.PI * 1.5;

  for (let i = 0; i <= 10; i++) {
    const a = sA + (i / 10) * sw;
    sCtx.strokeStyle = i >= 8 ? '#ef4444' : isA ? '#94a3b8' : '#334155';
    sCtx.lineWidth = i % 2 === 0 ? 3.5 : 1.5;
    sCtx.beginPath();
    sCtx.moveTo(cx + Math.cos(a) * (r * 0.73), cy + Math.sin(a) * (r * 0.73));
    sCtx.lineTo(cx + Math.cos(a) * (r * 0.9), cy + Math.sin(a) * (r * 0.9));
    sCtx.stroke();
  }

  const val =
    state.currentVeh.cat === 'plane'
      ? Math.round(Math.abs(state.gameState.speed) * 1.94)
      : Math.round(Math.abs(state.gameState.speed) * 3.6);
  sCtx.fillStyle = isA ? '#f8fafc' : '#0f172a';
  sCtx.font = 'bold 38px sans-serif';
  sCtx.textAlign = 'center';
  sCtx.fillText(String(val), cx, cy + 34);
  sCtx.fillStyle = isA ? '#38bdf8' : '#64748b';
  sCtx.font = 'bold 14px sans-serif';
  sCtx.fillText(state.currentVeh.cat === 'plane' ? 'KTS' : 'km/h', cx, cy + 52);
  sCtx.fillStyle = state.currentVeh.cat === 'plane' ? '#facc15' : state.driveMode === '4x4' ? '#ea580c' : '#0284c7';
  sCtx.font = 'bold 14px sans-serif';
  sCtx.fillText(state.currentVeh.cat === 'plane' ? 'AIR' : state.driveMode, cx, cy - 22);

  const nA = sA + clamp(val / maxS, 0, 1) * sw;
  sCtx.strokeStyle = '#ef4444';
  sCtx.lineWidth = 4.5;
  sCtx.beginPath();
  sCtx.moveTo(cx, cy);
  sCtx.lineTo(cx + Math.cos(nA) * (r * 0.76), cy + Math.sin(nA) * (r * 0.76));
  sCtx.stroke();
  sCtx.fillStyle = isA ? '#38bdf8' : '#1e293b';
  sCtx.beginPath();
  sCtx.arc(cx, cy, 8, 0, Math.PI * 2);
  sCtx.fill();
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  dt: number,
  activeTrailer: TrailerType,
  activeCargo: number,
  biome: BiomeDef,
  state: RenderContextState,
  previewOnly = false
): void {
  const par = canvas.parentElement;
  const w = previewOnly ? canvas.width : par ? par.clientWidth : 0;
  const h = previewOnly ? canvas.height : par ? par.clientHeight : 0;
  if (!w || !h) return;

  const F = (c: string | CanvasGradient) => {
    ctx.fillStyle = c;
  };
  const R = (x: number, y: number, rw: number, rh: number) => {
    ctx.fillRect(x, y, rw, rh);
  };

  ctx.clearRect(0, 0, w, h);

  const { currentVeh, gameState, planeState, weatherMode, playMode, activeMission } = state;
  const isPlane = currentVeh.cat === 'plane';
  const baseRoadY = h * (isPlane ? 0.7 : 0.65);
  const pxM = isPlane ? 12 : 15;
  const vehX = w * 0.48;
  const camOff = gameState.distance * pxM;
  const nextB = getBiomeInfo(gameState.distance + 45);
  const isNight = weatherMode === 'night';
  const isRain = weatherMode === 'rain';
  const altBlend = isPlane ? clamp(planeState.altitude / 160, 0, 1) : 0;

  if (!previewOnly) {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.84);
    sky.addColorStop(0, isNight ? '#020617' : isRain ? '#334155' : lerpColor(lerpColor(biome.skyTop, nextB.skyTop, 0.25), '#0369a1', altBlend));
    sky.addColorStop(0.68, isNight ? '#0f172a' : isRain ? '#64748b' : lerpColor(lerpColor(biome.skyBot, nextB.skyBot, 0.25), '#7dd3fc', altBlend));
    sky.addColorStop(1, isNight ? '#1e293b' : isRain ? '#94a3b8' : lerpColor(lerpColor(biome.skyBot, nextB.skyBot, 0.25), '#bae6fd', altBlend));
    F(sky);
    R(0, 0, w, h);

    if (isNight) {
      F('#f8fafc');
      for (let s = 0; s < 32; s++) {
        ctx.globalAlpha = 0.55 + ((s * 17) % 10) * 0.045;
        R((s * 97) % w, (s * 53) % (h * 0.42), s % 4 === 0 ? 2.5 : 1.7, s % 4 === 0 ? 2.5 : 1.7);
      }
      ctx.globalAlpha = 1;
      const mg = ctx.createRadialGradient(w * 0.86, h * 0.16, 12, w * 0.86, h * 0.16, 86);
      mg.addColorStop(0, 'rgba(254,249,195,0.42)');
      mg.addColorStop(1, 'rgba(254,249,195,0)');
      F(mg);
      ctx.beginPath();
      ctx.arc(w * 0.86, h * 0.16, 86, 0, Math.PI * 2);
      ctx.fill();
      F('#fef9c3');
      ctx.beginPath();
      ctx.arc(w * 0.86, h * 0.16, 19, 0, Math.PI * 2);
      ctx.fill();
    } else if (!isRain) {
      const sg = ctx.createRadialGradient(w * 0.88, h * 0.16, 14, w * 0.88, h * 0.16, 118);
      sg.addColorStop(0, 'rgba(254,240,138,0.52)');
      sg.addColorStop(0.45, 'rgba(253,224,71,0.16)');
      sg.addColorStop(1, 'rgba(253,224,71,0)');
      F(sg);
      ctx.beginPath();
      ctx.arc(w * 0.88, h * 0.16, 118, 0, Math.PI * 2);
      ctx.fill();
      F('#fef08a');
      ctx.beginPath();
      ctx.arc(w * 0.88, h * 0.16, 23, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ====== FIRST-PERSON INTERIOR COCKPIT CAMERA (ALL VEHICLES — NO MAP, EXACT LANE & SPEED SYNC) ======
  if (!previewOnly && state.interiorView) {
    const tNow = performance.now();
    const simTime = state.simTime ?? tNow / 1000;
    const laneX = isPlane ? 0 : (state.playerLaneX ?? -2.45);
    const steerIn = isPlane ? 0 : (state.steerInput ?? 0);
    const steerAng = isPlane ? 0 : (state.steerAngle ?? 0);
    const vehHp = state.vehHealth ?? 100;
    const shake = (gameState.camShake > 0 ? (Math.random() - 0.5) * gameState.camShake * 1.25 : 0) + (gameState.engineRunning ? Math.sin(tNow * 0.055) * 0.72 : 0);
    const spdKmh = Math.round(Math.abs(gameState.speed) * 3.6);
    const spdKts = Math.round(Math.abs(gameState.speed) * 1.94);
    const gearVal = gameState.gear ?? 0;
    const gearTxt = gearVal === 0 ? 'N' : gearVal === -1 ? 'R' : String(gearVal);
    const rpmVal = Math.round(gameState.rpm ?? 0);
    const isHeavy = currentVeh.cat === 'truck' || currentVeh.cat === 'bus' || currentVeh.cat === 'tractor';
    const slopeTilt = isPlane ? -planeState.pitchDeg * 2.1 : -(state.macroSlope || 0) * 240;
    const swayX = -steerAng * 18;
    const horY = clamp(h * (isPlane ? 0.49 + planeState.altitude * 0.0012 : 0.445) + slopeTilt + shake, h * 0.18, h * 0.68);
    const vpX = w * 0.5 + state.camPanX * 0.28 + swayX;
    const focal = h * 0.72;
    const camGroundH = isPlane ? planeState.altitude : getMacroHeight(gameState.distance, false);
    const camEyeH = isPlane ? Math.max(2.6, planeState.altitude + 2.4) : currentVeh.cat === 'bus' || currentVeh.cat === 'truck' ? 2.55 : currentVeh.cat === 'tractor' ? 2.15 : currentVeh.cat === 'bike' ? 1.35 : 1.5;
    const halfRoadM = isPlane ? 6.5 : 5.2;
    const maxDrawDist = isPlane ? 360 : 250;

    // Exact 3D perspective projection matching real-world meters AND lateral steering lane position!
    const proj = (worldM: number, latM: number, hM = 0) => {
      const dz = worldM - gameState.distance;
      if (dz <= 0.8) return null;
      const worldH = isPlane ? 0 : getMacroHeight(worldM, false);
      const dy = camEyeH - (worldH - camGroundH) - hM;
      const sc = focal / dz;
      return {
        x: vpX + (latM - laneX) * sc,
        y: horY + dy * sc,
        sc,
        dz,
      };
    };

    // Distant biome hills along horizon
    F(isNight ? '#0f172a' : biome.id === 'desert' ? '#ca8a04' : biome.id === 'snow' ? '#e2e8f0' : biome.id === 'mountain' ? '#475569' : '#15803d');
    ctx.beginPath();
    ctx.moveTo(0, horY + 20);
    for (let hx = 0; hx <= w + 40; hx += 40) {
      const ridge = Math.sin(hx * 0.011 + gameState.distance * 0.002) * 18 + Math.cos(hx * 0.025) * 10;
      ctx.lineTo(hx, horY - 12 - Math.abs(ridge));
    }
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Ground plane
    const gCol = isNight ? '#111827' : biome.id === 'desert' ? '#eab308' : biome.id === 'snow' ? '#f1f5f9' : '#22c55e';
    F(gCol);
    R(0, horY, w, h - horY);

    // Perspective 3D highway / airport runway strips using real distance segments
    const nearM = gameState.distance + 1.8;
    const farM = gameState.distance + maxDrawDist;
    const roadStepCount = 24;
    for (let i = roadStepCount - 1; i >= 0; i--) {
      // Exponential spacing gives sharp curves nearby and smooth distant horizon
      const t0 = Math.pow(i / roadStepCount, 1.8);
      const t1 = Math.pow((i + 1) / roadStepCount, 1.8);
      const m0 = nearM + t0 * (farM - nearM);
      const m1 = nearM + t1 * (farM - nearM);
      const p0L = proj(m0, -halfRoadM, 0);
      const p0R = proj(m0, halfRoadM, 0);
      const p1L = proj(m1, -halfRoadM, 0);
      const p1R = proj(m1, halfRoadM, 0);
      if (!p0L || !p0R || !p1L || !p1R) continue;
      const segBiome = getBiomeInfo(m0);
      const isAlt = Math.floor(m0 / 12) % 2 === 0;
      // Shoulder ground matching biome
      F(isNight ? (isAlt ? '#0f172a' : '#172033') : segBiome.id === 'desert' ? (isAlt ? '#eab308' : '#ca8a04') : segBiome.id === 'snow' ? (isAlt ? '#f8fafc' : '#e2e8f0') : isAlt ? '#22c55e' : '#16a34a');
      ctx.beginPath();
      ctx.moveTo(0, p1L.y);
      ctx.lineTo(w, p1R.y);
      ctx.lineTo(w, p0R.y + 1);
      ctx.lineTo(0, p0L.y + 1);
      ctx.closePath();
      ctx.fill();

      // Asphalt surface with wet rain shimmer
      const inAir = isAirportZone(m0, isPlane);
      F(
        inAir
          ? '#1e293b'
          : segBiome.id === 'snow'
            ? isAlt
              ? '#64748b'
              : '#475569'
            : isRain
              ? isAlt
                ? '#111827'
                : '#1f2937'
              : isAlt
                ? '#1e293b'
                : '#263345'
      );
      ctx.beginPath();
      ctx.moveTo(p1L.x, p1L.y);
      ctx.lineTo(p1R.x, p1R.y);
      ctx.lineTo(p0R.x, p0R.y + 1);
      ctx.lineTo(p0L.x, p0L.y + 1);
      ctx.closePath();
      ctx.fill();
      if (isRain && isAlt && !inAir) {
        F('rgba(148,163,184,0.12)');
        ctx.beginPath();
        ctx.moveTo(p1L.x + (p1R.x - p1L.x) * 0.25, p1L.y);
        ctx.lineTo(p1L.x + (p1R.x - p1L.x) * 0.75, p1R.y);
        ctx.lineTo(p0L.x + (p0R.x - p0L.x) * 0.78, p0R.y + 1);
        ctx.lineTo(p0L.x + (p0R.x - p0L.x) * 0.22, p0L.y + 1);
        ctx.closePath();
        ctx.fill();
      }

      // White edge lines
      F('rgba(248,250,252,0.88)');
      const ew0 = Math.max(1, 0.22 * p0L.sc);
      const ew1 = Math.max(1, 0.22 * p1L.sc);
      ctx.beginPath();
      ctx.moveTo(p1L.x, p1L.y);
      ctx.lineTo(p1L.x + ew1, p1L.y);
      ctx.lineTo(p0L.x + ew0, p0L.y + 1);
      ctx.lineTo(p0L.x, p0L.y + 1);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(p1R.x - ew1, p1R.y);
      ctx.lineTo(p1R.x, p1R.y);
      ctx.lineTo(p0R.x, p0R.y + 1);
      ctx.lineTo(p0R.x - ew0, p0R.y + 1);
      ctx.closePath();
      ctx.fill();
    }

    // Crisp two-way highway center divider (double-yellow median lines separating GO left lane from COME right lane)
    const dStart = Math.max(0, Math.floor(nearM / 6));
    const dEnd = Math.ceil(farM / 6);
    for (let d = dEnd; d >= dStart; d--) {
      const m1 = d * 6;
      const m2 = m1 + 3.2;
      if (m1 > MAP_LEN_M && !isPlane) continue;
      if (isPlane || isAirportZone(m1, isPlane)) {
        const p1 = proj(m1, 0, 0);
        const p2 = proj(m2, 0, 0);
        if (!p1 || !p2) continue;
        const dw1 = Math.max(0.8, 0.16 * p1.sc);
        const dw2 = Math.max(0.8, 0.16 * p2.sc);
        F('#f8fafc');
        ctx.beginPath();
        ctx.moveTo(p2.x - dw2, p2.y);
        ctx.lineTo(p2.x + dw2, p2.y);
        ctx.lineTo(p1.x + dw1, p1.y);
        ctx.lineTo(p1.x - dw1, p1.y);
        ctx.closePath();
        ctx.fill();
      } else {
        // Two crisp parallel yellow median stripes at latM = -0.18 and +0.18
        for (const offset of [-0.18, 0.18]) {
          const p1 = proj(m1, offset, 0);
          const p2 = proj(m2, offset, 0);
          if (!p1 || !p2) continue;
          const dw1 = Math.max(0.7, 0.08 * p1.sc);
          const dw2 = Math.max(0.7, 0.08 * p2.sc);
          F('#facc15');
          ctx.beginPath();
          ctx.moveTo(p2.x - dw2, p2.y);
          ctx.lineTo(p2.x + dw2, p2.y);
          ctx.lineTo(p1.x + dw1, p1.y);
          ctx.lineTo(p1.x - dw1, p1.y);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Collect EVERY world object in [nearM, farM] and sort back-to-front (painter's order)
    type DrawItem = { m: number; draw: () => void };
    const drawQueue: DrawItem[] = [];

    // 1. Roadway flat markings first (speed breakers, red stop lines, zebra crossings)
    if (!isPlane) {
      BREAKERS_10KM.forEach((sbM) => {
        if (sbM >= nearM && sbM <= farM) {
          drawQueue.push({
            m: sbM,
            draw: () => {
              const pF = proj(sbM + 1.2, 0, 0);
              const pN = proj(sbM - 1.2, 0, 0);
              const pL = proj(sbM, -halfRoadM * 0.96, 0);
              const pR = proj(sbM, halfRoadM * 0.96, 0);
              if (!pF || !pN || !pL || !pR) return;
              const stripeN = 10;
              for (let k = 0; k < stripeN; k++) {
                const l0 = -halfRoadM * 0.96 + (k / stripeN) * halfRoadM * 1.92;
                const l1 = -halfRoadM * 0.96 + ((k + 1) / stripeN) * halfRoadM * 1.92;
                const a = proj(sbM + 0.9, l0, 0.14);
                const b = proj(sbM + 0.9, l1, 0.14);
                const c = proj(sbM - 0.9, l1, 0.02);
                const d2 = proj(sbM - 0.9, l0, 0.02);
                if (!a || !b || !c || !d2) continue;
                F(k % 2 === 0 ? '#facc15' : '#0f172a');
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.lineTo(c.x, c.y);
                ctx.lineTo(d2.x, d2.y);
                ctx.closePath();
                ctx.fill();
              }
            },
          });
          // Warning sign 24m before breaker
          const sM = sbM - 24;
          if (sM >= nearM && sM <= farM) {
            drawQueue.push({
              m: sM,
              draw: () => {
                const p = proj(sM, -halfRoadM - 1.2, 0);
                if (!p) return;
                const u = p.sc;
                F('#475569');
                R(p.x - 0.08 * u, p.y - 2.6 * u, Math.max(1.5, 0.16 * u), 2.6 * u);
                F('#facc15');
                ctx.strokeStyle = '#0f172a';
                ctx.lineWidth = Math.max(1, 0.08 * u);
                roundRectPath(ctx, p.x - 0.9 * u, p.y - 3.6 * u, 1.8 * u, 1.15 * u, 0.15 * u);
                ctx.fill();
                ctx.stroke();
                if (u > 7) {
                  F('#0f172a');
                  ctx.font = `bold ${Math.max(6, Math.round(0.45 * u))}px sans-serif`;
                  ctx.textAlign = 'center';
                  ctx.fillText('BUMP', p.x, p.y - 2.86 * u);
                  ctx.textAlign = 'left';
                }
              },
            });
          }
        }
      });

      // 2. Traffic signals + bold RED STOP LINE + zebra crossing
      TRAFFIC_SIGNALS.forEach((sig) => {
        if (sig.m >= nearM && sig.m <= farM) {
          drawQueue.push({
            m: sig.m,
            draw: () => {
              const st = getSignalState(sig, simTime);
              // Zebra stripes
              for (let z = 0; z < 6; z++) {
                const lz = -halfRoadM * 0.85 + z * (halfRoadM * 1.7 / 6);
                const z0 = proj(sig.m - 1.2, lz, 0);
                const z1 = proj(sig.m - 1.2, lz + 0.9, 0);
                const z2 = proj(sig.m + 1.8, lz + 0.9, 0);
                const z3 = proj(sig.m + 1.8, lz, 0);
                if (!z0 || !z1 || !z2 || !z3) continue;
                F('rgba(248,250,252,0.88)');
                ctx.beginPath();
                ctx.moveTo(z3.x, z3.y);
                ctx.lineTo(z2.x, z2.y);
                ctx.lineTo(z1.x, z1.y);
                ctx.lineTo(z0.x, z0.y);
                ctx.closePath();
                ctx.fill();
              }
              // Bold RED STOP LINE across highway
              const rl0 = proj(sig.m - 2.8, -halfRoadM * 0.96, 0);
              const rl1 = proj(sig.m - 2.8, halfRoadM * 0.96, 0);
              const rl2 = proj(sig.m - 1.8, halfRoadM * 0.96, 0);
              const rl3 = proj(sig.m - 1.8, -halfRoadM * 0.96, 0);
              if (rl0 && rl1 && rl2 && rl3) {
                F(st.phase === 'red' ? '#ef4444' : '#b91c1c');
                ctx.beginPath();
                ctx.moveTo(rl3.x, rl3.y);
                ctx.lineTo(rl2.x, rl2.y);
                ctx.lineTo(rl1.x, rl1.y);
                ctx.lineTo(rl0.x, rl0.y);
                ctx.closePath();
                ctx.fill();
              }
              // Overhead gantry + live R/Y/G signal box
              const pL = proj(sig.m, -halfRoadM - 0.8, 0);
              const pR = proj(sig.m, halfRoadM + 0.8, 0);
              const pTop = proj(sig.m, 0, 6.2);
              if (!pL || !pR || !pTop) return;
              const u = pL.sc;
              F('#334155');
              R(pL.x - 0.2 * u, pTop.y, Math.max(2, 0.4 * u), pL.y - pTop.y);
              R(pR.x - 0.2 * u, pTop.y, Math.max(2, 0.4 * u), pR.y - pTop.y);
              R(pL.x, pTop.y, pR.x - pL.x, Math.max(2, 0.35 * u));
              // Center signal housing
              const bw = Math.max(10, 1.5 * u);
              const bh = Math.max(22, 3.2 * u);
              const bx = pTop.x - bw * 0.5;
              const by = pTop.y - bh * 0.2;
              F('#0f172a');
              roundRectPath(ctx, bx, by, bw, bh, Math.max(2, 0.22 * u));
              ctx.fill();
              ctx.strokeStyle = '#64748b';
              ctx.lineWidth = 1.5;
              ctx.stroke();
              const bulbR = Math.max(2.5, 0.34 * u);
              // Red / Yellow / Green bulbs
              const cols: Array<[number, boolean, string]> = [
                [0.22, st.phase === 'red', '#ef4444'],
                [0.5, st.phase === 'yellow', '#facc15'],
                [0.78, st.phase === 'green', '#22c55e'],
              ];
              cols.forEach(([fy, on, col]) => {
                F(on ? col : '#1f2937');
                ctx.beginPath();
                ctx.arc(pTop.x, by + bh * fy, bulbR, 0, Math.PI * 2);
                ctx.fill();
                if (on) {
                  ctx.save();
                  ctx.globalAlpha = 0.32;
                  F(col);
                  ctx.beginPath();
                  ctx.arc(pTop.x, by + bh * fy, bulbR * 2.1, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.restore();
                }
              });
              if (u > 5) {
                F(st.phase === 'red' ? '#fca5a5' : st.phase === 'yellow' ? '#fde047' : '#86efac');
                ctx.font = `bold ${Math.max(8, Math.round(0.68 * u))}px monospace`;
                ctx.textAlign = 'center';
                ctx.fillText(`${st.phase.toUpperCase()} ${st.timeLeft}s`, pTop.x, by - Math.max(3, 0.3 * u));
                ctx.textAlign = 'left';
              }
            },
          });
        }
      });

      // 3. Toll Tax Plazas (NHAI FASTag overhead gantry + booths + animated barrier arm)
      TOLL_PLAZAS.forEach((toll) => {
        if (toll.m >= nearM && toll.m <= farM) {
          drawQueue.push({
            m: toll.m,
            draw: () => {
              const pL = proj(toll.m, -halfRoadM - 1.5, 0);
              const pR = proj(toll.m, halfRoadM + 1.5, 0);
              const pRoof = proj(toll.m, 0, 5.8);
              if (!pL || !pR || !pRoof) return;
              const u = pL.sc;
              // Booths on both sides & center divider
              [-halfRoadM - 0.8, 0, halfRoadM + 0.8].forEach((bxM) => {
                const pb = proj(toll.m, bxM, 0);
                if (!pb) return;
                F('#e2e8f0');
                R(pb.x - 0.7 * u, pb.y - 2.6 * u, 1.4 * u, 2.6 * u);
                F('#1d4ed8');
                R(pb.x - 0.75 * u, pb.y - 2.8 * u, 1.5 * u, 0.5 * u);
                F('#38bdf8');
                R(pb.x - 0.5 * u, pb.y - 2.1 * u, 1.0 * u, 0.8 * u);
              });
              // Overhead gantry canopy
              F('#1e3a8a');
              const gw = pR.x - pL.x + 1.2 * u;
              R(pL.x - 0.6 * u, pRoof.y - 0.8 * u, gw, Math.max(5, 1.6 * u));
              F('#facc15');
              R(pL.x - 0.6 * u, pRoof.y + 0.5 * u, gw, Math.max(2, 0.3 * u));
              if (u > 3.8) {
                F('#fff');
                ctx.font = `bold ${Math.max(8, Math.round(0.75 * u))}px sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillText(`TOLL TAX • FASTag (Rs ${toll.fee})`, pRoof.x, pRoof.y + 0.1 * u);
                ctx.textAlign = 'left';
              }
              // Animated boom barrier arm in left lane
              const openAng = clamp((state.tollBarriers?.[toll.idx] ?? 0), 0, 1) * (Math.PI * 0.46);
              const hinge = proj(toll.m, -halfRoadM + 0.2, 1.1);
              if (hinge) {
                ctx.save();
                ctx.translate(hinge.x, hinge.y);
                ctx.rotate(-openAng);
                const armLen = Math.max(12, halfRoadM * 0.92 * u);
                for (let b = 0; b < 6; b++) {
                  F(b % 2 === 0 ? '#ef4444' : '#f8fafc');
                  R((b / 6) * armLen, -Math.max(1.5, 0.14 * u), armLen / 6 + 1, Math.max(3, 0.28 * u));
                }
                ctx.restore();
              }
            },
          });
        }
      });

      // 4. Petrol Pumps
      PETROL_PUMPS.forEach((pm) => {
        if (pm >= nearM && pm <= farM) {
          drawQueue.push({
            m: pm,
            draw: () => {
              const pBase = proj(pm, -halfRoadM - 4.4, 0);
              const pTop = proj(pm, -halfRoadM - 4.4, 6.2);
              if (!pBase || !pTop) return;
              const u = pBase.sc;
              // Concrete island & pillars
              F('#94a3b8');
              R(pBase.x - 4.2 * u, pBase.y - 0.35 * u, 8.4 * u, 0.45 * u);
              F('#e2e8f0');
              R(pBase.x - 3.2 * u, pTop.y + 1.0 * u, 0.45 * u, pBase.y - pTop.y - 1.0 * u);
              R(pBase.x + 2.8 * u, pTop.y + 1.0 * u, 0.45 * u, pBase.y - pTop.y - 1.0 * u);
              // Dispensers
              [-1.4, 0.4, 2.0].forEach((dx, di) => {
                F(di === 1 ? '#0284c7' : '#dc2626');
                R(pBase.x + dx * u, pBase.y - 2.1 * u, 0.9 * u, 1.9 * u);
                F('#0f172a');
                R(pBase.x + (dx + 0.12) * u, pBase.y - 1.85 * u, 0.66 * u, 0.5 * u);
              });
              // Canopy banner
              F('#1d4ed8');
              R(pBase.x - 4.6 * u, pTop.y, 9.2 * u, Math.max(4, 1.3 * u));
              F('#f97316');
              R(pBase.x - 4.6 * u, pTop.y + 0.7 * u, 9.2 * u, Math.max(2, 0.45 * u));
              if (u > 4.5) {
                F('#fff');
                ctx.font = `bold ${Math.max(7, Math.round(0.55 * u))}px sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillText('INDIAN PETROL PUMP', pBase.x, pTop.y + 0.6 * u);
                ctx.textAlign = 'left';
              }
              // Tall totem pole sign
              F('#ea580c');
              R(pBase.x + 4.4 * u, pTop.y - 1.4 * u, 1.5 * u, 3.0 * u);
              if (u > 6) {
                F('#fef08a');
                ctx.font = `bold ${Math.max(6, Math.round(0.4 * u))}px sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillText('FUEL', pBase.x + 5.15 * u, pTop.y + 0.3 * u);
                ctx.textAlign = 'left';
              }
              if (isNight) {
                F('rgba(254,249,195,0.22)');
                R(pBase.x - 4.2 * u, pTop.y + 1.2 * u, 8.4 * u, pBase.y - pTop.y - 1.2 * u);
              }
            },
          });
        }
      });

      // 5. All 16 Bus Stops (visible to every vehicle!)
      BUS_STOP_POSITIONS_10KM.forEach((bm, idx) => {
        if (bm >= nearM && bm <= farM) {
          drawQueue.push({
            m: bm,
            draw: () => {
              const st = state.getBusStopAtIndex(idx);
              const p = proj(bm, -halfRoadM - 2.3, 0);
              if (!p) return;
              const u = p.sc;
              F('#475569');
              R(p.x - 2.2 * u, p.y - 3.2 * u, Math.max(1.5, 0.25 * u), 3.2 * u);
              R(p.x + 2.0 * u, p.y - 3.2 * u, Math.max(1.5, 0.25 * u), 3.2 * u);
              F('#0284c7');
              R(p.x - 2.5 * u, p.y - 3.65 * u, 5.0 * u, Math.max(3, 0.72 * u));
              if (u > 4.2) {
                F('#fff');
                ctx.font = `bold ${Math.max(6, Math.round(0.42 * u))}px sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillText(st.name.slice(0, 16), p.x, p.y - 3.16 * u);
                ctx.textAlign = 'left';
              }
              // Waiting passengers
              st.waiting.slice(0, 6).forEach((wPax, wi) => {
                const px = p.x - 1.8 * u + wi * 0.72 * u;
                F(wPax.shirt);
                R(px - 0.16 * u, p.y - 1.25 * u, Math.max(2, 0.34 * u), Math.max(4, 0.9 * u));
                F('#fcd34d');
                ctx.beginPath();
                ctx.arc(px, p.y - 1.48 * u, Math.max(1.5, 0.18 * u), 0, Math.PI * 2);
                ctx.fill();
              });
            },
          });
        }
      });

      // 6. KM Milestone stones (every 1 km up to 10 km)
      for (let km = 1; km <= 10; km++) {
        const kmM = km * 1000;
        if (kmM >= nearM && kmM <= farM) {
          drawQueue.push({
            m: kmM,
            draw: () => {
              const p = proj(kmM, halfRoadM + 1.4, 0);
              if (!p) return;
              const u = p.sc;
              F('#f8fafc');
              roundRectPath(ctx, p.x - 0.48 * u, p.y - 1.25 * u, 0.96 * u, 1.25 * u, [0.42 * u, 0.42 * u, 0, 0]);
              ctx.fill();
              F('#facc15');
              roundRectPath(ctx, p.x - 0.48 * u, p.y - 1.25 * u, 0.96 * u, 0.5 * u, [0.42 * u, 0.42 * u, 0, 0]);
              ctx.fill();
              if (u > 6) {
                F('#0f172a');
                ctx.font = `bold ${Math.max(6, Math.round(0.4 * u))}px sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillText(`${km}KM`, p.x, p.y - 0.3 * u);
                ctx.textAlign = 'left';
              }
            },
          });
        }
      }

      // 7. 10 KM Finish Arch
      if (MAP_LEN_M >= nearM && MAP_LEN_M <= farM) {
        drawQueue.push({
          m: MAP_LEN_M,
          draw: () => {
            const pL = proj(MAP_LEN_M, -halfRoadM - 1.2, 0);
            const pR = proj(MAP_LEN_M, halfRoadM + 1.2, 0);
            const pT = proj(MAP_LEN_M, 0, 6.8);
            if (!pL || !pR || !pT) return;
            const u = pL.sc;
            F('#15803d');
            R(pL.x - 0.4 * u, pT.y, Math.max(3, 0.8 * u), pL.y - pT.y);
            R(pR.x - 0.4 * u, pT.y, Math.max(3, 0.8 * u), pR.y - pT.y);
            F('#166534');
            R(pL.x - 0.5 * u, pT.y - 0.9 * u, pR.x - pL.x + u, Math.max(8, 1.8 * u));
            if (u > 3) {
              F('#fef08a');
              ctx.font = `bold ${Math.max(9, Math.round(0.8 * u))}px sans-serif`;
              ctx.textAlign = 'center';
              ctx.fillText('10 KM HIGHWAY TERMINAL', pT.x, pT.y + 0.35 * u);
              ctx.textAlign = 'left';
            }
          },
        });
      }
    }

    // 8. Roadside biome props at exact `idx * 22` positions (matching exterior!)
    const propStart = Math.max(0, Math.floor(nearM / 22));
    const propEnd = Math.ceil(farM / 22);
    for (let idx = propStart; idx <= propEnd; idx++) {
      const wm = idx * 22;
      if (isAirportZone(wm, isPlane) || wm > MAP_LEN_M + 40) continue;
      if (Math.abs(wm - nearM) > maxDrawDist) continue;
      drawQueue.push({
        m: wm,
        draw: () => {
          const bi = getBiomeInfo(wm);
          const k = Math.abs(idx * 23) % 5;
          [-1, 1].forEach((side) => {
            const p = proj(wm, side * (halfRoadM + 5.8 + (idx % 3) * 1.4), 0);
            if (!p) return;
            const u = p.sc;
            if (bi.id === 'desert') {
              F('#15803d');
              R(p.x - 0.2 * u, p.y - 2.6 * u, Math.max(1.5, 0.4 * u), 2.6 * u);
            } else if (bi.id === 'city') {
              const bh = 7 + k * 2.2;
              const bw = 4.2 + (k % 2) * 1.5;
              F(isNight ? '#1e293b' : '#94a3b8');
              R(p.x - (bw * u) / 2, p.y - bh * u, bw * u, bh * u);
              F(isNight ? '#fde047' : '#38bdf8');
              R(p.x - 0.9 * u, p.y - bh * 0.72 * u, 0.7 * u, 0.9 * u);
              R(p.x + 0.3 * u, p.y - bh * 0.52 * u, 0.7 * u, 0.9 * u);
            } else if (bi.id === 'farms' && side === -1 && k === 3) {
              F('#fef3c7');
              R(p.x - 2.4 * u, p.y - 3.0 * u, 4.8 * u, 3.0 * u);
              F('#dc2626');
              ctx.beginPath();
              ctx.moveTo(p.x - 2.8 * u, p.y - 3.0 * u);
              ctx.lineTo(p.x, p.y - 4.4 * u);
              ctx.lineTo(p.x + 2.8 * u, p.y - 3.0 * u);
              ctx.closePath();
              ctx.fill();
            } else {
              F('#5c3a21');
              R(p.x - 0.18 * u, p.y - 1.9 * u, Math.max(1.5, 0.36 * u), 1.9 * u);
              F(isNight ? '#14532d' : bi.id === 'snow' ? '#e2e8f0' : '#15803d');
              ctx.beginPath();
              ctx.moveTo(p.x - 1.6 * u, p.y - 1.5 * u);
              ctx.lineTo(p.x, p.y - (5.2 + k * 0.4) * u);
              ctx.lineTo(p.x + 1.6 * u, p.y - 1.5 * u);
              ctx.closePath();
              ctx.fill();
            }
          });
        },
      });
    }

    // 9. Mission DROP/LAND green flag
    if (playMode === 'mission' && activeMission && activeMission.targetM !== undefined && activeMission.targetM >= nearM && activeMission.targetM <= farM) {
      const tm = activeMission.targetM;
      drawQueue.push({
        m: tm,
        draw: () => {
          const p = proj(tm, -halfRoadM - 0.6, 0);
          if (!p) return;
          const u = p.sc;
          F('#1e293b');
          R(p.x - 0.12 * u, p.y - 6.5 * u, Math.max(2, 0.25 * u), 6.5 * u);
          F('#22c55e');
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - 6.5 * u);
          ctx.lineTo(p.x + 3.2 * u, p.y - 5.4 * u);
          ctx.lineTo(p.x, p.y - 4.3 * u);
          ctx.closePath();
          ctx.fill();
          if (u > 4.5) {
            F('#fff');
            ctx.font = `bold ${Math.max(7, Math.round(0.65 * u))}px sans-serif`;
            ctx.fillText(isPlane ? 'LAND' : 'DROP', p.x + 0.35 * u, p.y - 5.2 * u);
          }
        },
      });
    }

    // 10. Exact synced ambient traffic vehicles (upgraded metallic details + lights)
    if (!isPlane && state.trafficVehicles) {
      state.trafficVehicles.forEach((tv) => {
        if (tv.m >= nearM && tv.m <= farM) {
          drawQueue.push({
            m: tv.m,
            draw: () => {
              const p = proj(tv.m, tv.laneOffset, 0);
              if (!p) return;
              const u = p.sc;
              const vw = (tv.kind === 'truck' || tv.kind === 'bus' ? 2.45 : tv.kind === 'auto' ? 1.4 : 1.85) * u;
              const vh = (tv.kind === 'truck' || tv.kind === 'bus' ? 2.95 : tv.kind === 'auto' ? 1.75 : 1.45) * u;
              // Soft ground contact shadow
              F('rgba(2,6,23,0.52)');
              ctx.beginPath();
              ctx.ellipse(p.x, p.y + 0.04 * u, vw * 0.56, Math.max(1.5, 0.24 * u), 0, 0, Math.PI * 2);
              ctx.fill();
              // Tires
              F('#020617');
              R(p.x - vw * 0.46, p.y - vh * 0.23, vw * 0.21, vh * 0.25);
              R(p.x + vw * 0.25, p.y - vh * 0.23, vw * 0.21, vh * 0.25);
              // Metallic shaded body
              const bGrad = ctx.createLinearGradient(p.x - vw * 0.5, p.y - vh, p.x + vw * 0.5, p.y);
              bGrad.addColorStop(0, tv.color);
              bGrad.addColorStop(0.55, tv.color);
              bGrad.addColorStop(1, '#0f172a');
              F(bGrad);
              roundRectPath(ctx, p.x - vw * 0.5, p.y - vh, vw, vh * 0.87, Math.max(2, vw * 0.1));
              ctx.fill();
              ctx.strokeStyle = 'rgba(255,255,255,0.22)';
              ctx.lineWidth = Math.max(0.8, u * 0.05);
              ctx.stroke();
              // Side mirrors
              F('#0f172a');
              R(p.x - vw * 0.56, p.y - vh * 0.62, vw * 0.08, vh * 0.12);
              R(p.x + vw * 0.48, p.y - vh * 0.62, vw * 0.08, vh * 0.12);
              // Roof AC / luggage rack for buses & trucks
              if (tv.kind === 'bus' || tv.kind === 'truck') {
                F('#cbd5e1');
                R(p.x - vw * 0.28, p.y - vh - vh * 0.07, vw * 0.56, vh * 0.08);
              }
              // Windshield / Rear window with specular glare
              F(tv.dir === -1 ? '#38bdf8' : '#0f172a');
              roundRectPath(ctx, p.x - vw * 0.4, p.y - vh * 0.86, vw * 0.8, vh * 0.34, Math.max(1, vw * 0.04));
              ctx.fill();
              F('rgba(255,255,255,0.28)');
              ctx.beginPath();
              ctx.moveTo(p.x - vw * 0.32, p.y - vh * 0.85);
              ctx.lineTo(p.x - vw * 0.12, p.y - vh * 0.85);
              ctx.lineTo(p.x - vw * 0.26, p.y - vh * 0.54);
              ctx.lineTo(p.x - vw * 0.38, p.y - vh * 0.54);
              ctx.closePath();
              ctx.fill();
              // Front grille / license plate
              F('#020617');
              R(p.x - vw * 0.22, p.y - vh * 0.42, vw * 0.44, vh * 0.16);
              F('#f8fafc');
              R(p.x - vw * 0.14, p.y - vh * 0.24, vw * 0.28, Math.max(1.5, vh * 0.07));
              // Headlights (oncoming) or LED taillights (ahead) + glow bloom & horn flash
              const honkPulse = tv.isStoppedHonking ? Math.sin(performance.now() * 0.022) > 0 : false;
              const lampCol = honkPulse ? '#ffffff' : tv.dir === -1 ? '#fef08a' : '#ef4444';
              if (isNight || isRain || tv.dir === -1 || tv.isStoppedHonking) {
                ctx.save();
                ctx.globalAlpha = honkPulse ? 0.85 : isNight ? 0.45 : 0.2;
                F(lampCol);
                ctx.beginPath();
                ctx.arc(p.x - vw * 0.33, p.y - vh * 0.34, Math.max(3, vw * (honkPulse ? 0.28 : 0.19)), 0, Math.PI * 2);
                ctx.arc(p.x + vw * 0.33, p.y - vh * 0.34, Math.max(3, vw * (honkPulse ? 0.28 : 0.19)), 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }
              F(lampCol);
              R(p.x - vw * 0.42, p.y - vh * 0.38, vw * 0.2, Math.max(2, vh * 0.095));
              R(p.x + vw * 0.22, p.y - vh * 0.38, vw * 0.2, Math.max(2, vh * 0.095));
              // Visual horn wave badge when stopped & honking
              if (tv.isStoppedHonking) {
                const waveR = Math.max(10, vw * 0.42);
                ctx.save();
                ctx.strokeStyle = honkPulse ? '#fef08a' : '#f59e0b';
                ctx.lineWidth = Math.max(1.5, u * 0.07);
                ctx.beginPath();
                ctx.arc(p.x, p.y - vh * 0.96, waveR * 0.42, Math.PI * 1.15, Math.PI * 1.85);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(p.x, p.y - vh * 0.96, waveR * 0.68, Math.PI * 1.15, Math.PI * 1.85);
                ctx.stroke();
                F('#fef08a');
                ctx.font = `bold ${Math.max(8, Math.round(0.45 * u))}px sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillText('HORN!', p.x, p.y - vh * 1.24);
                ctx.textAlign = 'left';
                ctx.restore();
              }
            },
          });
        }
      });
    }

    // Sort strictly back-to-front (largest worldM first!)
    drawQueue.sort((a, b) => b.m - a.m);
    drawQueue.forEach((item) => item.draw());

    // Forward headlight cone glow at night / rain / high beam
    if ((isNight || isRain || state.beamLevel === 2) && state.beamLevel > 0) {
      const hg = ctx.createRadialGradient(vpX, horY + 40, 12, vpX, h * 0.85, w * 0.45);
      hg.addColorStop(0, state.beamLevel === 2 ? 'rgba(254,240,138,0.28)' : 'rgba(254,240,138,0.16)');
      hg.addColorStop(1, 'rgba(254,240,138,0)');
      F(hg);
      ctx.beginPath();
      ctx.moveTo(w * 0.1, h * 0.9);
      ctx.lineTo(vpX - 30, horY);
      ctx.lineTo(vpX + 30, horY);
      ctx.lineTo(w * 0.9, h * 0.9);
      ctx.closePath();
      ctx.fill();
    }

    // Rain / snow rushing onto windshield
    if (isRain || biome.id === 'snow') {
      const isSnow = biome.id === 'snow' && !isRain;
      ctx.strokeStyle = 'rgba(226,232,240,0.58)';
      F('rgba(255,255,255,0.85)');
      ctx.lineWidth = 1.6;
      state.weatherDrops.forEach((d) => {
        d.y += dt * (isSnow ? 0.35 : 1.7) * d.s;
        if (d.y > 1) d.y = 0;
        const sx = d.x * w;
        const sy = d.y * h * 0.85;
        if (isSnow) {
          ctx.beginPath();
          ctx.arc(sx, sy, 2.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - 3, sy + d.l * 1.4);
          ctx.stroke();
        }
      });
    }

    // Windshield wipers inside interior view
    if (state.wiperOn && !isPlane) {
      const ang = -Math.PI * 0.15 - Math.abs(Math.sin(state.wiperPhase)) * Math.PI * 0.68;
      ctx.strokeStyle = 'rgba(15,23,42,0.82)';
      ctx.lineWidth = 5;
      [w * 0.32, w * 0.68].forEach((wx) => {
        ctx.beginPath();
        ctx.moveTo(wx, h * 0.72);
        ctx.lineTo(wx + Math.cos(ang) * h * 0.44, h * 0.72 + Math.sin(ang) * h * 0.44);
        ctx.stroke();
      });
    }

    // Subtle collision sparks visible even from interior view!
    const fpInt = dt * 60;
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      if (pt.kind === 'spark') {
        pt.x += pt.vx * fpInt;
        pt.y += pt.vy * fpInt;
        pt.vy += 0.22 * fpInt;
        pt.alpha -= dt * 2.4;
        if (pt.alpha <= 0) {
          state.particles.splice(i, 1);
          continue;
        }
        F(`rgba(254,240,138,${pt.alpha})`);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1.5, pt.r * 0.7), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Windshield diagonal glass glare reflection
    if (!isNight) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.moveTo(w * 0.16, 0);
      ctx.lineTo(w * 0.28, 0);
      ctx.lineTo(w * 0.08, h * 0.65);
      ctx.lineTo(0, h * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w * 0.31, 0);
      ctx.lineTo(w * 0.345, 0);
      ctx.lineTo(w * 0.14, h * 0.65);
      ctx.lineTo(w * 0.11, h * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Draw vehicle-specific interior cockpit frame (NO dashboard map!)
    ctx.save();
    ctx.translate(0, shake);
    const turnBlink = Math.floor(tNow / 300) % 2 === 0;

    if (isPlane) {
      // Aviation canopy pillars & glareshield
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(w * 0.12, 0);
      ctx.lineTo(w * 0.03, h * 0.72);
      ctx.moveTo(w * 0.88, 0);
      ctx.lineTo(w * 0.97, h * 0.72);
      ctx.moveTo(w * 0.5, 0);
      ctx.lineTo(w * 0.5, h * 0.28);
      ctx.stroke();
      F('#0f172a');
      ctx.beginPath();
      ctx.moveTo(0, h * 0.62);
      ctx.quadraticCurveTo(w * 0.5, h * 0.55, w, h * 0.62);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Central PFD Artificial Horizon
      const px = w * 0.5 - 64;
      const py = h * 0.63;
      F('#020617');
      roundRectPath(ctx, px, py, 128, 74, 10);
      ctx.fill();
      ctx.save();
      roundRectPath(ctx, px + 4, py + 4, 120, 66, 7);
      ctx.clip();
      ctx.translate(w * 0.5, py + 37 + clamp(planeState.pitchDeg * 0.9, -22, 22));
      F('#0284c7');
      R(-80, -80, 160, 80);
      F('#92400e');
      R(-80, 0, 160, 80);
      F('#fff');
      R(-50, -1, 100, 2);
      ctx.restore();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      roundRectPath(ctx, px, py, 128, 74, 10);
      ctx.stroke();
      F('#facc15');
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`ALT ${Math.round(planeState.altitude * 3.28)}FT • ${spdKts} KTS`, w * 0.5, py - 7);
      ctx.textAlign = 'left';
    } else if (currentVeh.cat === 'bike') {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w * 0.24, h * 0.64);
      ctx.lineTo(w * 0.36, h * 0.6);
      ctx.lineTo(w * 0.64, h * 0.6);
      ctx.lineTo(w * 0.76, h * 0.64);
      ctx.stroke();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(w * 0.16, h * 0.66);
      ctx.lineTo(w * 0.27, h * 0.63);
      ctx.moveTo(w * 0.73, h * 0.63);
      ctx.lineTo(w * 0.84, h * 0.66);
      ctx.stroke();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(w * 0.3, h * 0.6);
      ctx.lineTo(w * 0.22, h * 0.45);
      ctx.moveTo(w * 0.7, h * 0.6);
      ctx.lineTo(w * 0.78, h * 0.45);
      ctx.stroke();
      [w * 0.21, w * 0.79].forEach((mx) => {
        F('#0f172a');
        ctx.beginPath();
        ctx.ellipse(mx, h * 0.44, 34, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        F('#38bdf8');
        ctx.beginPath();
        ctx.ellipse(mx, h * 0.44, 28, 13, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      // Digital cluster pod (clean, NO map!) + turn indicator arrows
      F('#0f172a');
      roundRectPath(ctx, w * 0.5 - 66, h * 0.54, 132, 62, 14);
      ctx.fill();
      ctx.strokeStyle = vehHp < 35 ? '#ef4444' : '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      F(steerIn < -0.1 && turnBlink ? '#22c55e' : '#334155');
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('◄', w * 0.5 - 56, h * 0.54 + 22);
      F(steerIn > 0.1 && turnBlink ? '#22c55e' : '#334155');
      ctx.textAlign = 'right';
      ctx.fillText('►', w * 0.5 + 56, h * 0.54 + 22);
      F('#f8fafc');
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${spdKmh}`, w * 0.5, h * 0.54 + 28);
      F('#38bdf8');
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`KM/H • G:${gearTxt} • ${rpmVal}`, w * 0.5, h * 0.54 + 48);
      ctx.textAlign = 'left';
      // Painted fuel tank
      F(currentVeh.color);
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.86, 98, 72, 0, Math.PI, 0);
      ctx.fill();
    } else {
      // Truck / Bus / Tractor / Car cabin interior
      const pillarW = isHeavy ? 28 : 20;

      if (currentVeh.cat === 'tractor') {
        F(currentVeh.color);
        ctx.beginPath();
        ctx.moveTo(w * 0.36, h * 0.58);
        ctx.lineTo(w * 0.44, h * 0.44);
        ctx.lineTo(w * 0.56, h * 0.44);
        ctx.lineTo(w * 0.64, h * 0.58);
        ctx.closePath();
        ctx.fill();
        F('#0f172a');
        R(w * 0.41, h * 0.25, 11, h * 0.22);
      }

      // Top windshield visor & A-pillars
      F('#0f172a');
      R(0, 0, w, isHeavy ? 22 : 16);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(pillarW + 18, 0);
      ctx.lineTo(pillarW, h * 0.72);
      ctx.lineTo(0, h * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w, 0);
      ctx.lineTo(w - pillarW - 18, 0);
      ctx.lineTo(w - pillarW, h * 0.72);
      ctx.lineTo(w, h * 0.72);
      ctx.closePath();
      ctx.fill();

      // Rearview mirror + Indian truck hanging ribbon charm
      F('#1e293b');
      R(w * 0.5 - 4, 0, 8, 28);
      roundRectPath(ctx, w * 0.5 - 48, 24, 96, 22, 6);
      ctx.fill();
      F(isNight ? '#1e293b' : '#94a3b8');
      R(w * 0.5 - 42, 28, 84, 14);
      if (isHeavy) {
        const sway = Math.sin(tNow * 0.005 + gameState.distance * 0.08) * clamp(4 + gameState.speed * 0.35, 4, 16);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w * 0.5, 46);
        ctx.quadraticCurveTo(w * 0.5 + sway * 0.4, 62, w * 0.5 + sway, 76);
        ctx.stroke();
        F('#facc15');
        ctx.beginPath();
        ctx.arc(w * 0.5 + sway, 79, 5.5, 0, Math.PI * 2);
        ctx.fill();
        F('#ef4444');
        ctx.beginPath();
        ctx.arc(w * 0.5 + sway, 79, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Main sculpted dashboard shell
      const dashTop = h * 0.57;
      const dGrad = ctx.createLinearGradient(0, dashTop, 0, h);
      dGrad.addColorStop(0, '#475569');
      dGrad.addColorStop(0.14, '#1e293b');
      dGrad.addColorStop(0.5, '#0f172a');
      dGrad.addColorStop(1, '#020617');
      F(dGrad);
      ctx.beginPath();
      ctx.moveTo(0, h * 0.62);
      ctx.quadraticCurveTo(w * 0.36, dashTop - 10, w * 0.52, dashTop + 4);
      ctx.quadraticCurveTo(w * 0.78, dashTop + 2, w, h * 0.62);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isHeavy ? '#eab308' : '#38bdf8';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Subtle ambient LED dashboard accent glow strip
      ctx.save();
      ctx.strokeStyle = vehHp < 35 ? 'rgba(239,68,68,0.55)' : isHeavy ? 'rgba(250,204,21,0.45)' : 'rgba(56,189,248,0.52)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * 0.08, h * 0.618);
      ctx.quadraticCurveTo(w * 0.5, dashTop + 14, w * 0.92, h * 0.618);
      ctx.stroke();
      ctx.restore();

      const uiScale = clamp(w / 920, 0.55, 1.05);
      const drvX = w * 0.34;
      const radX = w * 0.68;

      // Helper for realistic analog gauges (exact match with exterior drawSpeedometer!)
      const drawAnalogGauge = (gx: number, gy: number, gr: number, val: number, maxVal: number, label: string, subText: string, accent: string, redStart = 0.78) => {
        ctx.save();
        ctx.translate(gx, gy);
        const bg = ctx.createRadialGradient(0, 0, gr * 0.15, 0, 0, gr);
        bg.addColorStop(0, '#1e293b');
        bg.addColorStop(0.84, '#020617');
        bg.addColorStop(1, '#334155');
        F(bg);
        ctx.beginPath();
        ctx.arc(0, 0, gr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = Math.max(2, gr * 0.08);
        ctx.stroke();

        const a0 = Math.PI * 0.75;
        const sw = Math.PI * 1.5;
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = Math.max(2, gr * 0.09);
        ctx.beginPath();
        ctx.arc(0, 0, gr * 0.78, a0 + sw * redStart, a0 + sw);
        ctx.stroke();

        for (let i = 0; i <= 10; i++) {
          const a = a0 + (i / 10) * sw;
          ctx.strokeStyle = i / 10 >= redStart ? '#ef4444' : '#e2e8f0';
          ctx.lineWidth = i % 2 === 0 ? 2.2 : 1.1;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (gr * 0.68), Math.sin(a) * (gr * 0.68));
          ctx.lineTo(Math.cos(a) * (gr * 0.87), Math.sin(a) * (gr * 0.87));
          ctx.stroke();
        }
        F('#f8fafc');
        ctx.font = `bold ${Math.round(gr * 0.4)}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(subText, 0, gr * 0.36);
        F(accent);
        ctx.font = `bold ${Math.round(gr * 0.22)}px sans-serif`;
        ctx.fillText(label, 0, gr * 0.62);
        const na = a0 + clamp(val / Math.max(1, maxVal), 0, 1) * sw;
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = Math.max(2, gr * 0.08);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(na) * (gr * 0.74), Math.sin(na) * (gr * 0.74));
        ctx.stroke();
        F('#cbd5e1');
        ctx.beginPath();
        ctx.arc(0, 0, gr * 0.13, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      const bW = 204 * uiScale;
      const bH = 82 * uiScale;
      const bY = dashTop - 4 * uiScale;
      F('#020617');
      roundRectPath(ctx, drvX - bW * 0.5, bY, bW, bH, 26 * uiScale);
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      const maxDialSpd = getVehMaxDialSpd(currentVeh);
      const dialR = 31 * uiScale;
      drawAnalogGauge(drvX - 54 * uiScale, bY + bH * 0.5, dialR, spdKmh, maxDialSpd, 'KM/H', String(spdKmh), '#38bdf8', 0.8);
      drawAnalogGauge(drvX + 54 * uiScale, bY + bH * 0.5, dialR, rpmVal, currentVeh.maxRpm, 'RPM', `G:${gearTxt}`, '#facc15', 0.76);

      // Warning LEDs + blinking L/R lane-change arrows + HP warning lamp
      F(steerIn < -0.1 && turnBlink ? '#22c55e' : '#1e293b');
      ctx.font = `bold ${Math.round(13 * uiScale)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('◄', drvX - 9 * uiScale, bY + bH * 0.28);
      F(steerIn > 0.1 && turnBlink ? '#22c55e' : '#1e293b');
      ctx.fillText('►', drvX + 9 * uiScale, bY + bH * 0.28);
      ctx.textAlign = 'left';

      F(state.parkBrake ? '#ef4444' : '#334155');
      ctx.beginPath();
      ctx.arc(drvX, bY + bH * 0.44, 4.2 * uiScale, 0, Math.PI * 2);
      ctx.fill();
      F(state.beamLevel === 2 ? '#38bdf8' : state.beamLevel === 1 ? '#22c55e' : '#334155');
      ctx.beginPath();
      ctx.arc(drvX, bY + bH * 0.62, 4.2 * uiScale, 0, Math.PI * 2);
      ctx.fill();
      F(vehHp < 40 && turnBlink ? '#ef4444' : vehHp < 70 ? '#f59e0b' : '#22c55e');
      ctx.beginPath();
      ctx.arc(drvX, bY + bH * 0.8, 3.8 * uiScale, 0, Math.PI * 2);
      ctx.fill();

      // Center Console Radio / Stereo + AC vents + Hazard
      const cW = 198 * uiScale;
      const cH = 98 * uiScale;
      const cX = radX - cW * 0.5;
      const cY = dashTop + 10 * uiScale;
      F('#0f172a');
      roundRectPath(ctx, cX, cY, cW, cH, 12 * uiScale);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.stroke();

      [cX + 6 * uiScale, cX + cW - 30 * uiScale].forEach((vx) => {
        const vw = 24 * uiScale;
        const vh = 32 * uiScale;
        const vy = cY + 10 * uiScale;
        F('#020617');
        roundRectPath(ctx, vx, vy, vw, vh, 4 * uiScale);
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.strokeStyle = '#64748b';
        for (let s = 1; s <= 4; s++) {
          ctx.beginPath();
          ctx.moveTo(vx + 3 * uiScale, vy + (vh / 5) * s);
          ctx.lineTo(vx + vw - 3 * uiScale, vy + (vh / 5) * s);
          ctx.stroke();
        }
      });

      const hzW = 24 * uiScale;
      const hzH = 18 * uiScale;
      const hzBlink = state.hazardOn && Math.floor(tNow / 320) % 2 === 0;
      F(hzBlink ? '#ef4444' : '#7f1d1d');
      roundRectPath(ctx, radX - hzW * 0.5, cY + 8 * uiScale, hzW, hzH, 4 * uiScale);
      ctx.fill();
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(radX, cY + 11 * uiScale);
      ctx.lineTo(radX - 6 * uiScale, cY + 23 * uiScale);
      ctx.lineTo(radX + 6 * uiScale, cY + 23 * uiScale);
      ctx.closePath();
      ctx.stroke();

      const rX = cX + 10 * uiScale;
      const rY = cY + 46 * uiScale;
      const rW = cW - 20 * uiScale;
      const rH = 44 * uiScale;
      F('#020617');
      roundRectPath(ctx, rX, rY, rW, rH, 7 * uiScale);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      [rX + 14 * uiScale, rX + rW - 14 * uiScale].forEach((kx) => {
        const kg = ctx.createRadialGradient(kx - 2, rY + rH * 0.5 - 2, 1, kx, rY + rH * 0.5, 9 * uiScale);
        kg.addColorStop(0, '#f8fafc');
        kg.addColorStop(0.6, '#64748b');
        kg.addColorStop(1, '#1e293b');
        F(kg);
        ctx.beginPath();
        ctx.arc(kx, rY + rH * 0.5, 8.5 * uiScale, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      const scX = rX + 27 * uiScale;
      const scY = rY + 5 * uiScale;
      const scW = rW - 54 * uiScale;
      const scH = 21 * uiScale;
      F(isHeavy ? '#451a03' : '#082f49');
      roundRectPath(ctx, scX, scY, scW, scH, 3 * uiScale);
      ctx.fill();
      ctx.strokeStyle = isHeavy ? '#f59e0b' : '#38bdf8';
      ctx.lineWidth = 1;
      ctx.stroke();

      const station = currentVeh.cat === 'truck' ? '98.3 HIGHWAY FM' : currentVeh.cat === 'bus' ? '92.7 VOLVO MIX' : currentVeh.cat === 'tractor' ? '104.2 DESI BEAT' : '93.5 TURBO FM';
      F(isHeavy ? '#fde047' : '#7dd3fc');
      ctx.font = `bold ${Math.max(7, Math.round(8.5 * uiScale))}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(station, scX + scW * 0.5, scY + 13.5 * uiScale);
      ctx.textAlign = 'left';

      const eqCount = 10;
      const eqGap = scW / eqCount;
      for (let b = 0; b < eqCount; b++) {
        const amp = gameState.engineRunning ? 0.25 + Math.abs(Math.sin(tNow * 0.008 + b * 0.9)) * 0.75 : 0.12;
        const bh = 9 * uiScale * amp;
        F(b >= 7 ? '#ef4444' : isHeavy ? '#facc15' : '#22c55e');
        R(scX + b * eqGap + 1, scY + scH + 11 * uiScale - bh, Math.max(2, eqGap - 3), bh);
      }

      for (let p = 0; p < 4; p++) {
        F(p === 1 ? '#38bdf8' : '#334155');
        R(rX + 27 * uiScale + p * 12 * uiScale, rY + rH - 4.5 * uiScale, 8 * uiScale, 2.5 * uiScale);
      }

      // Steering column shaft behind wheel
      F('#0f172a');
      R(drvX - 14 * uiScale, dashTop + 56 * uiScale, 28 * uiScale, h * 0.36);

      // Realistic Luxury 3D Steering Wheel driven by actual player steering angle!
      ctx.save();
      ctx.translate(drvX, h * 0.78);
      ctx.rotate(steerAng * 1.45);
      const swR = (isHeavy ? 72 : 62) * uiScale;
      // Outer dark leather rim
      ctx.strokeStyle = '#040507';
      ctx.lineWidth = (isHeavy ? 21 : 18) * uiScale;
      ctx.beginPath();
      ctx.arc(0, 0, swR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#1f2329';
      ctx.lineWidth = (isHeavy ? 17 : 14) * uiScale;
      ctx.beginPath();
      ctx.arc(0, 0, swR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2.8 * uiScale;
      ctx.beginPath();
      ctx.arc(0, 0, swR - 2 * uiScale, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      // Lower brushed-chrome U-spoke
      F('#cbd5e1');
      ctx.beginPath();
      ctx.moveTo(-16 * uiScale, 12 * uiScale);
      ctx.lineTo(16 * uiScale, 12 * uiScale);
      ctx.lineTo(12 * uiScale, swR - 6 * uiScale);
      ctx.lineTo(-12 * uiScale, swR - 6 * uiScale);
      ctx.closePath();
      ctx.fill();
      F('#0b0d11');
      R(-6 * uiScale, 20 * uiScale, 12 * uiScale, swR - 32 * uiScale);
      // Side spoke button pods
      F('#181a20');
      R(-swR + 6 * uiScale, -9 * uiScale, swR - 24 * uiScale, 18 * uiScale);
      R(18 * uiScale, -9 * uiScale, swR - 24 * uiScale, 18 * uiScale);
      ctx.strokeStyle = 'rgba(203,213,225,0.45)';
      ctx.lineWidth = 1.2 * uiScale;
      ctx.strokeRect(-swR + 10 * uiScale, -6 * uiScale, 18 * uiScale, 12 * uiScale);
      ctx.strokeRect(swR - 28 * uiScale, -6 * uiScale, 18 * uiScale, 12 * uiScale);
      // Sculpted center airbag hub
      F('#14171c');
      ctx.beginPath();
      ctx.arc(0, 0, 24 * uiScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.8 * uiScale;
      ctx.stroke();
      // Chrome circular emblem ring + 3-pointed star
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2 * uiScale;
      ctx.beginPath();
      ctx.arc(0, 0, 11.5 * uiScale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2.2 * uiScale;
      for (const aDeg of [-90, 30, 150]) {
        const a = (aDeg * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 10.5 * uiScale, Math.sin(a) * 10.5 * uiScale);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  const drawWheel = (wx: number, wy: number, r: number, rot: number, hubC = '#cbd5e1', rim: string | null = null) => {
    ctx.save();
    ctx.translate(wx, wy);
    F('rgba(15,23,42,.42)');
    ctx.beginPath();
    ctx.ellipse(0, r + 1, r * 0.9, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(rot);
    F('#0f172a');
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (rim) {
      ctx.strokeStyle = rim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
      ctx.stroke();
    }
    const rg = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 0.58);
    rg.addColorStop(0, '#f8fafc');
    rg.addColorStop(1, hubC);
    F(rg);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
    ctx.fill();
    F('#475569');
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5);
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawAirportZone = (axS: number, axE: number, ay: number, idx: number) => {
    const aw = axE - axS;
    const tx = axS + aw * 0.32;
    F('#cbd5e1');
    R(tx, ay - 145, 22, 145);
    F('#475569');
    roundRectPath(ctx, tx - 14, ay - 170, 50, 26, 4);
    ctx.fill();
    F(isNight ? '#fde047' : '#38bdf8');
    R(tx - 10, ay - 165, 42, 14);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx + 11, ay - 170);
    ctx.lineTo(tx + 11, ay - 192);
    ctx.stroke();
    F('#64748b');
    ctx.beginPath();
    ctx.arc(axS + aw * 0.65, ay, 78, Math.PI, 0);
    ctx.fill();
    F('#1e293b');
    R(axS + aw * 0.65 - 42, ay - 48, 84, 48);
    F('#f8fafc');
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`AIRPORT ${idx === 0 ? 'DELHI INTL' : 'STRIP #' + idx}`, axS + aw * 0.5, ay - 182);
    ctx.textAlign = 'left';
    const wx = axS + 140;
    F('#334155');
    R(wx, ay - 48, 3, 48);
    F('#f97316');
    ctx.beginPath();
    ctx.moveTo(wx + 3, ay - 48);
    ctx.lineTo(wx + 28, ay - 43);
    ctx.lineTo(wx + 28, ay - 36);
    ctx.lineTo(wx + 3, ay - 38);
    ctx.closePath();
    ctx.fill();
    F('#1e293b');
    R(axS, ay - 2, aw, 64);
    F('#f8fafc');
    for (let rx = axS + 60; rx < axE - 60; rx += 55) R(rx, ay + 24, 28, 5);
    for (let k = 0; k < 4; k++) {
      R(axS + 18, ay + 6 + k * 12, 32, 7);
      R(axE - 50, ay + 6 + k * 12, 32, 7);
    }
    for (let lx = axS + 25; lx < axE; lx += 90) {
      F(isNight ? '#38bdf8' : '#0284c7');
      ctx.beginPath();
      ctx.arc(lx, ay + 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const drawLargePetrolPump = (fx: number, fy: number) => {
    F('#334155');
    R(fx - 115, fy - 110, 8, 110);
    F('#ea580c');
    roundRectPath(ctx, fx - 128, fy - 128, 34, 42, 4);
    ctx.fill();
    F('#fff');
    ctx.font = 'bold 7.5px sans-serif';
    ctx.fillText('DIESEL', fx - 125, fy - 114);
    ctx.fillText('PETROL', fx - 125, fy - 101);
    F('#facc15');
    ctx.fillText('24 HRS', fx - 124, fy - 89);
    F('#94a3b8');
    R(fx - 92, fy - 8, 184, 8);
    F('#e2e8f0');
    R(fx - 76, fy - 98, 10, 90);
    R(fx - 5, fy - 98, 10, 90);
    R(fx + 66, fy - 98, 10, 90);
    [-42, 28, 78].forEach((dx, i) => {
      const mx = fx + dx - 14;
      F(i === 1 ? '#0284c7' : '#dc2626');
      roundRectPath(ctx, mx, fy - 46, 22, 38, 3);
      ctx.fill();
      F('#0f172a');
      R(mx + 3, fy - 41, 16, 11);
      F('#22c55e');
      R(mx + 5, fy - 39, 12, 4);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(mx + 22, fy - 35);
      ctx.quadraticCurveTo(mx + 29, fy - 24, mx + 22, fy - 16);
      ctx.stroke();
    });
    F('#1d4ed8');
    roundRectPath(ctx, fx - 96, fy - 118, 192, 24, 5);
    ctx.fill();
    F('#f97316');
    R(fx - 96, fy - 112, 192, 10);
    F('#fff');
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('INDIAN PETROL PUMP', fx, fy - 102);
    ctx.textAlign = 'left';
    if (isNight) {
      const g = ctx.createLinearGradient(0, fy - 94, 0, fy);
      g.addColorStop(0, 'rgba(254,249,195,.36)');
      g.addColorStop(1, 'rgba(254,249,195,.02)');
      F(g);
      R(fx - 90, fy - 94, 180, 94);
    }
  };

  const drawBusStop = (sx: number, sy: number, name: string, wL: Array<{ shirt: string }>) => {
    F('#475569');
    R(sx - 60, sy - 56, 4, 56);
    R(sx + 56, sy - 56, 4, 56);
    F('#0284c7');
    roundRectPath(ctx, sx - 66, sy - 64, 132, 12, 3);
    ctx.fill();
    F('#fff');
    ctx.font = 'bold 7.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name.slice(0, 22), sx, sy - 55);
    ctx.textAlign = 'left';
    F('#78350f');
    R(sx - 48, sy - 14, 96, 4);
    wL.forEach((p, i) => {
      const px = sx - 50 + i * 14;
      F('#1e293b');
      R(px - 2, sy - 12, 2, 12);
      R(px + 2, sy - 12, 2, 12);
      F(p.shirt);
      roundRectPath(ctx, px - 4, sy - 25, 9, 14, 2);
      ctx.fill();
      F('#fcd34d');
      ctx.beginPath();
      ctx.arc(px + 0.5, sy - 29, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  };

  const drawRoadSign = (x: number, y: number, lbl: string, bg: string, fg: string) => {
    F('#475569');
    R(x - 2, y - 42, 4, 42);
    F(bg);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, x - 26, y - 62, 52, 22, 4);
    ctx.fill();
    ctx.stroke();
    F(fg);
    ctx.font = 'bold 8.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lbl, x, y - 48);
    ctx.textAlign = 'left';
  };

  const drawMissionCargoVisual = (x: number, y: number, width: number, maxH: number, tons: number, visual: string) => {
    if (tons <= 0 && visual !== 'cars' && visual !== 'machine') return;
    if (visual === 'cars') {
      [x + 18, x + width - 58].forEach((cx, i) => {
        if (cx < x) return;
        F(i === 0 ? '#ef4444' : '#3b82f6');
        ctx.beginPath();
        ctx.moveTo(cx, y - 4);
        ctx.lineTo(cx + 4, y - 16);
        ctx.lineTo(cx + 16, y - 24);
        ctx.lineTo(cx + 36, y - 24);
        ctx.lineTo(cx + 46, y - 14);
        ctx.lineTo(cx + 52, y - 4);
        ctx.closePath();
        ctx.fill();
        F('#7dd3fc');
        R(cx + 16, y - 21, 18, 8);
        F('#0f172a');
        ctx.beginPath();
        ctx.arc(cx + 12, y - 3, 5, 0, Math.PI * 2);
        ctx.arc(cx + 40, y - 3, 5, 0, Math.PI * 2);
        ctx.fill();
      });
      return;
    }
    if (visual === 'machine') {
      const mx = x + width * 0.32;
      F('#1e293b');
      roundRectPath(ctx, mx - 24, y - 10, 48, 9, 4);
      ctx.fill();
      F('#eab308');
      roundRectPath(ctx, mx - 18, y - 34, 34, 24, 3);
      ctx.fill();
      F('#38bdf8');
      R(mx - 2, y - 31, 14, 12);
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(mx + 14, y - 24);
      ctx.lineTo(mx + 34, y - 44);
      ctx.lineTo(mx + 46, y - 20);
      ctx.stroke();
      return;
    }
    if (visual === 'sugarcane') {
      for (let i = 0; i < 6; i++) {
        F(i % 2 === 0 ? '#84cc16' : '#a16207');
        R(x + 4, y - 10 - i * 7, width - 8, 6);
      }
      return;
    }
    if (visual === 'fodder' || visual === 'sand') {
      F(visual === 'fodder' ? '#22c55e' : '#d97706');
      ctx.beginPath();
      ctx.moveTo(x + 4, y);
      ctx.quadraticCurveTo(x + width * 0.5, y - 50, x + width - 4, y);
      ctx.fill();
      return;
    }
    if (visual === 'logs' || visual === 'pipes') {
      for (let r = 0; r < 3; r++) {
        F(visual === 'pipes' ? '#94a3b8' : r % 2 === 0 ? '#78350f' : '#92400e');
        roundRectPath(ctx, x + 6, y - (r + 1) * 11, width - 12, 10, 4);
        ctx.fill();
      }
      return;
    }
    if (visual === 'drums') {
      for (let dx = x + 6; dx < x + width - 18; dx += 18) {
        F('#0284c7');
        R(dx, y - 24, 14, 24);
        F('#e2e8f0');
        R(dx, y - 14, 14, 3);
      }
      return;
    }
    const colA = visual === 'bricks' ? '#dc2626' : visual === 'wheat' ? '#fef3c7' : '#d97706';
    const colB = visual === 'bricks' ? '#991b1b' : visual === 'wheat' ? '#fde68a' : '#b45309';
    const rows = Math.max(1, Math.ceil(tons / 10));
    const bW = 20;
    const bH = 10;
    const cols = Math.floor((width - 8) / (bW + 2));
    for (let r = 0; r < rows; r++) {
      const cy = y - (r + 1) * (bH + 1);
      if (y - cy > maxH) break;
      for (let c = 0; c < cols; c++) {
        F((c + r) % 2 === 0 ? colA : colB);
        roundRectPath(ctx, x + 4 + c * (bW + 2), cy, bW, bH, 2);
        ctx.fill();
      }
    }
  };

  const drawTochanCar = (tx: number, groundY: number, wheelRot: number) => {
    ctx.save();
    ctx.translate(tx, groundY - 12);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(42, -6);
    ctx.lineTo(80, -14);
    ctx.stroke();
    ctx.rotate(-0.12);
    F('#3b82f6');
    ctx.beginPath();
    ctx.moveTo(-45, 2);
    ctx.lineTo(-42, -14);
    ctx.lineTo(-22, -28);
    ctx.lineTo(16, -28);
    ctx.lineTo(34, -14);
    ctx.lineTo(48, -8);
    ctx.lineTo(48, 2);
    ctx.closePath();
    ctx.fill();
    F('#7dd3fc');
    R(-18, -24, 30, 10);
    drawWheel(-28, 4, 10, wheelRot);
    drawWheel(28, 2, 10, 0);
    ctx.restore();
  };

  const drawTrailer = (vx: number, groundY: number, type: TrailerType, rot: number, tons: number, trPitch: number, sagPx: number, visual: string) => {
    ctx.save();
    const isS = currentVeh.id.startsWith('semi_');
    const hX = currentVeh.cat === 'tractor' ? vx - 42 : currentVeh.id === 'semi_usa' ? vx - 64 : isS ? vx - 40 : vx - 122;
    ctx.translate(hX, groundY - 17);
    ctx.rotate(trPitch);
    F('#334155');
    R(-24, -2 + sagPx * 0.5, 28, 5);
    if (type === 'trolley') {
      ctx.save();
      ctx.translate(0, sagPx);
      F('#1e293b');
      R(-138, -4, 115, 8);
      F('#0369a1');
      R(-138, -46, 114, 42);
      drawMissionCargoVisual(-136, -6, 110, 56, tons, visual);
      F('rgba(2,132,199,.35)');
      R(-138, -46, 114, 42);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.strokeRect(-138, -46, 114, 42);
      F('#facc15');
      R(-138, -28, 114, 4);
      ctx.restore();
      drawWheel(-104, 5, 14, rot);
      drawWheel(-64, 5, 14, rot);
    } else {
      const cB = currentVeh.id === 'semi_euro_wb' ? '#1e293b' : currentVeh.id === 'semi_euro_blue' ? '#2563eb' : currentVeh.id === 'semi_usa' ? '#cbd5e1' : '#f8fafc';
      ctx.save();
      ctx.translate(0, sagPx);
      F('#0f172a');
      R(-216, -5, 192, 8);
      if (visual === 'cars' || visual === 'machine' || visual === 'logs' || visual === 'pipes') {
        F('#334155');
        R(-216, -12, 189, 10);
        drawMissionCargoVisual(-210, -12, 178, 60, tons, visual);
      } else {
        F(cB);
        R(-216, -80, 189, 75);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-216, -80, 189, 75);
        F('rgba(15,23,42,.75)');
        R(-202, -68, 160, 56);
        drawMissionCargoVisual(-200, -12, 156, 54, tons, visual);
        ctx.strokeStyle = currentVeh.id === 'semi_euro_wb' ? '#94a3b8' : '#facc15';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-202, -68, 160, 56);
        F('#fff');
        ctx.font = 'bold 8px sans-serif';
        ctx.fillText(`LOAD: ${tons} TON`, -146, -71);
      }
      ctx.restore();
      drawWheel(-192, 5, 14, rot);
      drawWheel(-160, 5, 14, rot);
      drawWheel(-128, 5, 14, rot);
    }
    ctx.restore();
  };

  const drawPlane = (x: number, groundY: number, v: VehicleDef, pitchRad: number, wheelRot: number) => {
    ctx.save();
    ctx.translate(x, groundY - (planeState.gearDown ? 14 : 6));
    ctx.rotate(pitchRad);
    const propSpin = gameState.engineRunning ? Math.sin(state.propPhase) : 1;
    if (planeState.gearDown) {
      const rearGearX = v.id === 'airbus320' ? -20 : v.id === 'c130_cargo' ? -18 : -22;
      const frontGearX = v.id === 'airbus320' ? 68 : v.id === 'c130_cargo' ? 60 : 40;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(rearGearX + 4, 4);
      ctx.lineTo(rearGearX, 16);
      ctx.moveTo(frontGearX - 4, 4);
      ctx.lineTo(frontGearX, 16);
      ctx.stroke();
      drawWheel(rearGearX, 16, 7, wheelRot);
      drawWheel(frontGearX, 16, 6, wheelRot);
    }

    if (v.id === 'cessna172') {
      F('#f8fafc');
      roundRectPath(ctx, -56, -14, 108, 22, [6, 14, 4, 4]);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      F('#dc2626');
      R(-52, -4, 98, 5);
      ctx.beginPath();
      ctx.moveTo(-54, -12);
      ctx.lineTo(-64, -34);
      ctx.lineTo(-42, -12);
      ctx.closePath();
      ctx.fill();
      F('#38bdf8');
      ctx.beginPath();
      ctx.moveTo(-8, -14);
      ctx.lineTo(6, -26);
      ctx.lineTo(30, -26);
      ctx.lineTo(40, -14);
      ctx.closePath();
      ctx.fill();
      F('#dc2626');
      roundRectPath(ctx, -16, -28, 44, 6, 3);
      ctx.fill();
      F('#1e293b');
      R(52, -8, 6, 10);
      F('rgba(15,23,42,.75)');
      R(56, -4 - propSpin * 24, 3, propSpin * 48);
    } else if (v.id === 'airbus320') {
      const g = ctx.createLinearGradient(0, -24, 0, 10);
      g.addColorStop(0, '#fff');
      g.addColorStop(1, '#cbd5e1');
      F(g);
      roundRectPath(ctx, -108, -20, 218, 30, [10, 28, 12, 8]);
      ctx.fill();
      F('#0284c7');
      ctx.beginPath();
      ctx.moveTo(-104, -14);
      ctx.lineTo(-124, -54);
      ctx.lineTo(-88, -54);
      ctx.lineTo(-74, -16);
      ctx.closePath();
      ctx.fill();
      F('#0f172a');
      ctx.beginPath();
      ctx.moveTo(84, -16);
      ctx.lineTo(100, -8);
      ctx.lineTo(84, -8);
      ctx.closePath();
      ctx.fill();
      F('#38bdf8');
      for (let wx = -62; wx <= 66; wx += 13) R(wx, -12, 7, 6);
      F('#94a3b8');
      ctx.beginPath();
      ctx.moveTo(-22, 2);
      ctx.lineTo(24, 2);
      ctx.lineTo(8, 14);
      ctx.lineTo(-32, 12);
      ctx.closePath();
      ctx.fill();
      F('#0284c7');
      roundRectPath(ctx, -4, 8, 34, 16, 5);
      ctx.fill();
      F('#1e293b');
      R(28, 10, 4, 12);
    } else if (v.id === 'su30_jet') {
      F('#64748b');
      ctx.beginPath();
      ctx.moveTo(-88, 2);
      ctx.lineTo(-40, -12);
      ctx.lineTo(35, -12);
      ctx.lineTo(94, 2);
      ctx.lineTo(35, 10);
      ctx.lineTo(-88, 8);
      ctx.closePath();
      ctx.fill();
      F('#475569');
      ctx.beginPath();
      ctx.moveTo(-76, -8);
      ctx.lineTo(-92, -40);
      ctx.lineTo(-58, -10);
      ctx.closePath();
      ctx.fill();
      F('#fde047');
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.moveTo(16, -11);
      ctx.quadraticCurveTo(38, -24, 56, -8);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      F('#334155');
      ctx.beginPath();
      ctx.moveTo(-36, 2);
      ctx.lineTo(12, 2);
      ctx.lineTo(-10, 13);
      ctx.closePath();
      ctx.fill();
      if (gameState.engineRunning && (planeState.afterburner || planeState.throttle > 0.65)) {
        const fl = planeState.afterburner ? 58 : 26;
        F('#f97316');
        ctx.beginPath();
        ctx.moveTo(-88, 0);
        ctx.lineTo(-88 - fl - Math.random() * 16, 4);
        ctx.lineTo(-88, 9);
        ctx.closePath();
        ctx.fill();
        F('#fef08a');
        ctx.beginPath();
        ctx.moveTo(-88, 2);
        ctx.lineTo(-88 - fl * 0.5, 4);
        ctx.lineTo(-88, 7);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      F('#4d7c0f');
      roundRectPath(ctx, -98, -24, 186, 32, [12, 22, 8, 6]);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-94, -20);
      ctx.lineTo(-112, -58);
      ctx.lineTo(-76, -58);
      ctx.lineTo(-62, -22);
      ctx.closePath();
      ctx.fill();
      F('#0f172a');
      R(62, -16, 18, 9);
      F('#365314');
      roundRectPath(ctx, -36, -28, 68, 8, 3);
      ctx.fill();
      [14, 34].forEach((px) => {
        F('#1e293b');
        R(px, -22, 14, 10);
        F('rgba(15,23,42,.75)');
        R(px + 13, -17 - propSpin * 18, 3, propSpin * 36);
      });
    }

    if (planeState.spoilerOn) {
      F('#ef4444');
      R(-16, -14, 16, 4);
    }
    if (planeState.flapsDeg > 0) {
      F('#facc15');
      R(-30, 8, 20, 4);
    }
    ctx.restore();
  };

  const drawVehicle = (x: number, groundY: number, v: VehicleDef, pitch: number, wheelRot: number, tons: number, sagPx: number, visual: string) => {
    ctx.save();
    const brk = gameState.brake > 0.08 || state.parkBrake;
    const blink = state.hazardOn && Math.floor(performance.now() / 300) % 2 === 0;

    if (v.cat === 'truck') {
      ctx.translate(x, groundY - 17);
      ctx.rotate(pitch);
      if (v.id === 'semi_usa') {
        ctx.save();
        ctx.translate(0, sagPx * 0.7);
        F('#0f172a');
        R(-82, -8, 168, 10);
        F('#cbd5e1');
        roundRectPath(ctx, -18, -5, 36, 12, 3);
        ctx.fill();
        F('#e2e8f0');
        R(-20, -96, 6, 88);
        const rg = ctx.createLinearGradient(0, -82, 0, 0);
        rg.addColorStop(0, '#ef4444');
        rg.addColorStop(1, '#991b1b');
        F(rg);
        roundRectPath(ctx, -60, -78, 56, 70, 5);
        ctx.fill();
        roundRectPath(ctx, -4, -74, 34, 66, 3);
        ctx.fill();
        roundRectPath(ctx, 30, -48, 54, 42, [3, 10, 2, 2]);
        ctx.fill();
        F('#38bdf8');
        R(6, -68, 22, 18);
        F('#cbd5e1');
        R(22, -72, 12, 4);
        F('#f8fafc');
        R(78, -46, 7, 38);
        F('#e2e8f0');
        roundRectPath(ctx, 74, -8, 16, 11, 2);
        ctx.fill();
        F('#fef08a');
        R(72, -20, 8, 6);
        ctx.restore();
        drawWheel(-62, 5, 16, wheelRot);
        drawWheel(-28, 5, 16, wheelRot);
        drawWheel(62, 5, 16, wheelRot);
      } else if (v.id === 'semi_euro_wb' || v.id === 'semi_euro_blue') {
        ctx.save();
        ctx.translate(0, sagPx * 0.7);
        F('#0f172a');
        R(-55, -8, 125, 10);
        F('#cbd5e1');
        roundRectPath(ctx, -18, -5, 32, 11, 2);
        ctx.fill();
        const cg = ctx.createLinearGradient(0, -86, 0, 0);
        cg.addColorStop(0, v.color);
        cg.addColorStop(1, v.id === 'semi_euro_blue' ? '#1e3a8a' : '#cbd5e1');
        F(cg);
        roundRectPath(ctx, 8, -84, 62, 82, [8, 10, 3, 3]);
        ctx.fill();
        if (v.id === 'semi_euro_blue') {
          F('#1d4ed8');
          ctx.beginPath();
          ctx.moveTo(8, -84);
          ctx.lineTo(38, -96);
          ctx.lineTo(64, -84);
          ctx.fill();
        }
        F('#0f172a');
        R(46, -74, 24, 26);
        F('#38bdf8');
        R(22, -72, 18, 22);
        F('#334155');
        R(62, -38, 8, 26);
        F('#fef08a');
        R(63, -12, 7, 5);
        ctx.restore();
        drawWheel(-34, 5, 16, wheelRot);
        drawWheel(48, 5, 16, wheelRot);
      } else if (v.id === 'leyland_tipper') {
        ctx.save();
        ctx.translate(0, sagPx);
        F('#0f172a');
        R(-124, -8, 204, 10);
        F('#475569');
        ctx.beginPath();
        ctx.moveTo(-124, -74);
        ctx.lineTo(14, -74);
        ctx.lineTo(24, -86);
        ctx.lineTo(10, -86);
        ctx.lineTo(10, -8);
        ctx.lineTo(-124, -8);
        ctx.closePath();
        ctx.fill();
        for (let rx = -108; rx <= -12; rx += 18) {
          F('#334155');
          R(rx, -72, 4, 62);
        }
        F('#facc15');
        R(6, -72, 4, 62);
        if (tons > 0) drawMissionCargoVisual(-120, -72, 126, 26, tons, visual === 'sand' ? 'sand' : 'bricks');
        F('#f8fafc');
        roundRectPath(ctx, 18, -72, 62, 70, [4, 6, 2, 2]);
        ctx.fill();
        F('#38bdf8');
        R(46, -66, 30, 24);
        R(24, -64, 18, 22);
        F('#1e293b');
        R(72, -34, 8, 20);
        F('#fef08a');
        R(74, -14, 6, 5);
        ctx.restore();
        drawWheel(-104, 5, 15, wheelRot);
        drawWheel(-68, 5, 15, wheelRot);
        drawWheel(4, 5, 15, wheelRot);
        drawWheel(56, 5, 15, wheelRot);
      } else if (v.id === 'eicher_cage') {
        ctx.save();
        ctx.translate(0, sagPx);
        F('#0f172a');
        R(-124, -8, 204, 10);
        F('#ea580c');
        R(-124, -46, 136, 38);
        F('#facc15');
        R(-124, -30, 136, 4);
        if (tons > 0 || visual === 'cars' || visual === 'machine') drawMissionCargoVisual(-120, -46, 128, 38, tons, visual);
        ctx.strokeStyle = '#c2410c';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-124, -86, 136, 40);
        for (let cx = -104; cx <= 0; cx += 18) {
          ctx.beginPath();
          ctx.moveTo(cx, -86);
          ctx.lineTo(cx, -46);
          ctx.stroke();
        }
        F('#ea580c');
        ctx.beginPath();
        ctx.moveTo(18, 2);
        ctx.lineTo(18, -72);
        ctx.lineTo(66, -72);
        ctx.lineTo(80, -34);
        ctx.lineTo(80, 2);
        ctx.closePath();
        ctx.fill();
        F('#38bdf8');
        R(46, -66, 24, 28);
        R(24, -64, 18, 24);
        F('#1e293b');
        R(72, -30, 8, 16);
        F('#fef08a');
        R(72, -14, 8, 6);
        ctx.restore();
        drawWheel(-98, 5, 16, wheelRot);
        drawWheel(-60, 5, 16, wheelRot);
        drawWheel(54, 5, 16, wheelRot);
      } else if (v.id === 'red_container') {
        ctx.save();
        ctx.translate(0, sagPx);
        F('#0f172a');
        R(-124, -8, 204, 10);
        F('#e2e8f0');
        R(-124, -84, 136, 76);
        if (tons > 0) {
          F('rgba(15,23,42,.72)');
          R(-114, -70, 114, 52);
          drawMissionCargoVisual(-112, -18, 110, 50, tons, visual);
        }
        F('#ef4444');
        roundRectPath(ctx, 18, -82, 62, 80, [6, 8, 2, 2]);
        ctx.fill();
        F('#38bdf8');
        R(46, -72, 30, 26);
        R(24, -70, 18, 22);
        F('#fef08a');
        R(73, -14, 7, 6);
        ctx.restore();
        drawWheel(-102, 5, 15, wheelRot);
        drawWheel(-70, 5, 15, wheelRot);
        drawWheel(4, 5, 15, wheelRot);
        drawWheel(56, 5, 15, wheelRot);
      } else {
        ctx.save();
        ctx.translate(0, sagPx);
        F('#0f172a');
        R(-122, -8, 200, 10);
        F('#dc2626');
        R(-122, -52, 134, 44);
        F('#facc15');
        R(-122, -38, 134, 6);
        F('#0284c7');
        R(-122, -24, 134, 6);
        if (tons > 0 || visual === 'cars' || visual === 'machine') drawMissionCargoVisual(-118, -52, 126, 38, tons, visual);
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2;
        ctx.strokeRect(-122, -80, 134, 28);
        F('#0284c7');
        ctx.beginPath();
        ctx.moveTo(18, 2);
        ctx.lineTo(18, -74);
        ctx.lineTo(66, -74);
        ctx.lineTo(80, -34);
        ctx.lineTo(80, 2);
        ctx.closePath();
        ctx.fill();
        F('#facc15');
        ctx.beginPath();
        ctx.moveTo(22, -74);
        ctx.lineTo(44, -92);
        ctx.lineTo(66, -74);
        ctx.closePath();
        ctx.fill();
        F('#38bdf8');
        R(46, -68, 26, 24);
        R(24, -66, 18, 22);
        F('#fef08a');
        R(73, -15, 7, 6);
        ctx.restore();
        drawWheel(-100, 5, 16, wheelRot, '#38bdf8');
        drawWheel(-54, 5, 16, wheelRot, '#38bdf8');
        drawWheel(54, 5, 16, wheelRot, '#38bdf8');
      }
      if (brk) {
        F('#ef4444');
        R(-126, -8 + sagPx, 5, 9);
      }
      if (blink) {
        F('#f59e0b');
        R(74, -22 + sagPx, 6, 6);
        R(-124, -18 + sagPx, 5, 6);
      }
    } else if (v.cat === 'bus') {
      ctx.translate(x, groundY - 17);
      ctx.rotate(pitch);
      const drawPax = (wxS: number, cnt: number, yT: number) => {
        for (let i = 0; i < Math.min(state.busPassengers.length, cnt); i++) {
          F(state.busPassengers[i].shirt);
          ctx.beginPath();
          ctx.arc(wxS + i * 20, yT, 5, 0, Math.PI * 2);
          ctx.fill();
          F('#fcd34d');
          ctx.beginPath();
          ctx.arc(wxS + i * 20, yT - 7, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      };
      if (v.id === 'gold_coach') {
        const g = ctx.createLinearGradient(0, -94, 0, 2);
        g.addColorStop(0, '#fde047');
        g.addColorStop(0.55, '#eab308');
        g.addColorStop(1, '#854d0e');
        F(g);
        roundRectPath(ctx, -144, -92, 248, 92, [12, 24, 5, 5]);
        ctx.fill();
        F('#0f172a');
        roundRectPath(ctx, -138, -84, 212, 36, 4);
        ctx.fill();
        roundRectPath(ctx, 78, -84, 24, 42, [2, 16, 2, 2]);
        ctx.fill();
        drawPax(-128, 10, -54);
        F('#fef08a');
        R(96, -15, 7, 7);
        F(brk ? '#ef4444' : '#991b1b');
        R(-146, -18, 4, 10);
        drawWheel(-96, 5, 16, wheelRot);
        drawWheel(56, 5, 16, wheelRot);
      } else if (v.id === 'white_volvo') {
        const g = ctx.createLinearGradient(0, -90, 0, 2);
        g.addColorStop(0, '#fff');
        g.addColorStop(1, '#cbd5e1');
        F(g);
        roundRectPath(ctx, -158, -90, 268, 90, [10, 22, 4, 4]);
        ctx.fill();
        F('#94a3b8');
        roundRectPath(ctx, -60, -97, 92, 7, 3);
        ctx.fill();
        F('#1e293b');
        roundRectPath(ctx, -150, -82, 232, 38, 4);
        ctx.fill();
        drawPax(-140, 11, -50);
        F('#fef08a');
        R(102, -14, 7, 7);
        F(brk ? '#ef4444' : '#991b1b');
        R(-160, -18, 4, 10);
        drawWheel(-122, 5, 15, wheelRot);
        drawWheel(-86, 5, 15, wheelRot);
        drawWheel(68, 5, 15, wheelRot);
      } else if (v.id === 'blue_metro') {
        F('#0284c7');
        roundRectPath(ctx, -65, -86, 110, 10, 5);
        ctx.fill();
        F('#f8fafc');
        roundRectPath(ctx, -134, -76, 228, 80, [8, 12, 4, 4]);
        ctx.fill();
        F('#0284c7');
        R(-134, -18, 228, 22);
        F('#38bdf8');
        for (let wx = -126; wx <= 36; wx += 34) R(wx, -68, 28, 36);
        drawPax(-118, 9, -42);
        F('#0f172a');
        R(72, -70, 20, 34);
        F('#fef08a');
        R(86, -12, 7, 6);
        F(brk ? '#ef4444' : '#991b1b');
        R(-136, -16, 4, 10);
        drawWheel(-86, 6, 15, wheelRot);
        drawWheel(46, 6, 15, wheelRot);
      } else if (v.id === 'green_mini') {
        F('#f8fafc');
        roundRectPath(ctx, -84, -70, 148, 70, [10, 18, 4, 4]);
        ctx.fill();
        F('#059669');
        R(-84, -26, 148, 26);
        F('#38bdf8');
        for (let wx = -76; wx <= 10; wx += 28) {
          roundRectPath(ctx, wx, -60, 22, 24, 3);
          ctx.fill();
        }
        drawPax(-70, 5, -42);
        F('#fef08a');
        R(57, -12, 6, 6);
        F(brk ? '#ef4444' : '#991b1b');
        R(-86, -16, 4, 9);
        drawWheel(-50, 5, 14, wheelRot);
        drawWheel(30, 5, 14, wheelRot);
      } else if (v.id === 'stbus') {
        F('#dc2626');
        roundRectPath(ctx, -126, -78, 212, 78, [4, 6, 3, 3]);
        ctx.fill();
        F('#fef3c7');
        R(-126, -42, 212, 16);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.strokeRect(-114, -90, 170, 12);
        F('#7dd3fc');
        for (let wx = -116; wx <= 36; wx += 30) R(wx, -68, 24, 22);
        drawPax(-108, 8, -50);
        F('#fef08a');
        R(78, -14, 7, 6);
        F(brk ? '#ef4444' : '#991b1b');
        R(-128, -16, 4, 10);
        drawWheel(-82, 5, 16, wheelRot);
        drawWheel(48, 5, 16, wheelRot);
      } else {
        F('#facc15');
        roundRectPath(ctx, -124, -74, 176, 74, [6, 6, 3, 3]);
        ctx.fill();
        roundRectPath(ctx, 50, -44, 38, 44, [2, 10, 3, 3]);
        ctx.fill();
        F('#1e293b');
        R(-124, -36, 176, 4);
        R(-124, -18, 176, 4);
        F('#38bdf8');
        for (let wx = -114; wx <= 14; wx += 26) R(wx, -64, 20, 22);
        drawPax(-106, 7, -46);
        F('#fef08a');
        R(81, -14, 7, 6);
        F(brk ? '#ef4444' : '#991b1b');
        R(-126, -16, 4, 10);
        drawWheel(-82, 5, 15, wheelRot);
        drawWheel(62, 5, 15, wheelRot);
      }
      if (blink) {
        F('#f59e0b');
        R(82, -22, 6, 6);
        R(-132, -22, 5, 6);
      }
    } else if (v.cat === 'car') {
      ctx.translate(x, groundY - 12);
      ctx.rotate(pitch);
      const isSuv = v.id === 'scorpio' || v.id === 'landcruiser' || v.id === 'prado_gold';
      const isSp = v.id === 'yellow_gt';
      const cg = ctx.createLinearGradient(0, -44, 0, 4);
      cg.addColorStop(0, v.color);
      cg.addColorStop(1, isSp ? '#ca8a04' : v.id === 'landcruiser' ? '#cbd5e1' : '#1e293b');
      F(cg);
      ctx.beginPath();
      if (isSuv) {
        ctx.moveTo(-64, 2);
        ctx.lineTo(-62, -44);
        ctx.lineTo(26, -44);
        ctx.lineTo(42, -21);
        ctx.lineTo(66, -16);
        ctx.lineTo(66, 2);
      } else if (isSp) {
        ctx.moveTo(-66, 2);
        ctx.lineTo(-64, -14);
        ctx.lineTo(-28, -30);
        ctx.lineTo(14, -30);
        ctx.lineTo(48, -13);
        ctx.lineTo(68, -5);
        ctx.lineTo(68, 2);
      } else {
        ctx.moveTo(-58, 2);
        ctx.lineTo(-56, -16);
        ctx.lineTo(-32, -35);
        ctx.lineTo(20, -35);
        ctx.lineTo(42, -16);
        ctx.lineTo(60, -11);
        ctx.lineTo(60, 2);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      F(isSp ? '#0f172a' : '#7dd3fc');
      if (isSuv) {
        roundRectPath(ctx, -52, -40, 22, 16, 2);
        ctx.fill();
        roundRectPath(ctx, -24, -40, 44, 16, 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(-26, isSp ? -26 : -31);
        ctx.lineTo(14, isSp ? -26 : -31);
        ctx.lineTo(35, -16);
        ctx.lineTo(-40, -16);
        ctx.closePath();
        ctx.fill();
      }
      F('#fef08a');
      R(56, -10, 7, 5);
      F(brk ? '#ef4444' : '#991b1b');
      R(-64, -11, 5, 6);
      if (blink) {
        F('#f59e0b');
        R(56, -15, 6, 4);
        R(-64, -16, 5, 4);
      }
      drawWheel(-38, 4, isSuv ? 14 : 11.5, wheelRot);
      drawWheel(38, 4, isSuv ? 14 : 11.5, wheelRot);
    } else if (v.cat === 'tractor') {
      ctx.translate(x, groundY - 19);
      ctx.rotate(pitch);
      const cab = v.id === 'johndeere' || v.id === 'nh_heavy';
      ctx.save();
      ctx.translate(0, sagPx * 0.5);
      ctx.strokeStyle = v.id === 'swaraj735' ? '#fef3c7' : v.id === 'nh3032' ? '#f8fafc' : v.color;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(-22, -4, 28, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      if (cab) {
        F('rgba(56,189,248,.4)');
        R(-38, -70, 44, 42);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-38, -70, 44, 42);
        F(v.color);
        roundRectPath(ctx, -44, -78, 56, 9, 4);
        ctx.fill();
      }
      F('#1e293b');
      R(-16, -12, 66, 16);
      F(v.color);
      roundRectPath(ctx, -4, -38, 56, 26, 4);
      ctx.fill();
      F(v.color2);
      R(0, -32, 48, 7);
      F('#334155');
      R(10, -72, 5, 36);
      F('#fef08a');
      R(48, -24, 6, 7);
      ctx.restore();
      const hub = v.id === 'johndeere' ? '#facc15' : v.id === 'nh_heavy' ? '#2563eb' : v.color2;
      drawWheel(-22, 0, cab ? 24 : 22, wheelRot, hub);
      drawWheel(38, 8, cab ? 15 : 11, wheelRot * 1.6, hub);
    } else if (v.cat === 'bike') {
      ctx.translate(x, groundY - 14);
      ctx.rotate(pitch);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.lineTo(-30, 1);
      ctx.stroke();
      F(v.id === 'cruiser' ? '#e2e8f0' : '#94a3b8');
      roundRectPath(ctx, -10, -22, 20, 17, 4);
      ctx.fill();
      F(v.id === 'naked_blk' ? '#b45309' : '#cbd5e1');
      roundRectPath(ctx, -36, -7, 40, 5, 2);
      ctx.fill();
      ctx.strokeStyle = v.id === 'blue_r1' || v.id === 'naked_blk' ? '#eab308' : '#cbd5e1';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(15, -36);
      ctx.lineTo(30, 1);
      ctx.stroke();
      F(v.color);
      ctx.beginPath();
      ctx.ellipse(4, -27, 15, 8.5, -0.18, 0, Math.PI * 2);
      ctx.fill();
      F('#0f172a');
      roundRectPath(ctx, -26, -26, 22, 7, 3);
      ctx.fill();
      F('#fef08a');
      R(24, -33, 5, 6);
      F(brk ? '#ef4444' : '#991b1b');
      R(-30, -24, 5, 4);
      const lean = v.id === 'blue_r1' ? 11 : v.id === 'naked_blk' ? 6 : 2;
      if (playMode === 'mission') {
        F('#f97316');
        roundRectPath(ctx, -24 + lean * 0.4, -49, 14, 18, 3);
        ctx.fill();
        F('#facc15');
        R(-23 + lean * 0.4, -42, 12, 3);
      }
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, -23);
      ctx.lineTo(-2, -14);
      ctx.lineTo(-4, -3);
      ctx.stroke();
      ctx.strokeStyle = v.id === 'blue_r1' ? '#0284c7' : '#334155';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(-14, -24);
      ctx.lineTo(-4 + lean, -45);
      ctx.stroke();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-4 + lean, -43);
      ctx.lineTo(15, -35);
      ctx.stroke();
      F('#f8fafc');
      ctx.beginPath();
      ctx.arc(-2 + lean, -53, 8.5, 0, Math.PI * 2);
      ctx.fill();
      F('#0f172a');
      R(1 + lean, -56, 7, 4.5);
      drawWheel(-30, 1, 12.5, wheelRot, v.id.startsWith('splendor') ? '#e2e8f0' : '#475569', v.id === 'blue_r1' ? '#38bdf8' : null);
      drawWheel(30, 1, 12.5, wheelRot, v.id.startsWith('splendor') ? '#e2e8f0' : '#475569', v.id === 'blue_r1' ? '#38bdf8' : null);
    }
    ctx.restore();
  };

  if (previewOnly) {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    if (isPlane) {
      bg.addColorStop(0, '#0c4a6e');
      bg.addColorStop(0.68, '#38bdf8');
      bg.addColorStop(0.7, '#334155');
      bg.addColorStop(1, '#0f172a');
    } else {
      bg.addColorStop(0, '#1e293b');
      bg.addColorStop(0.62, '#334155');
      bg.addColorStop(0.66, '#475569');
      bg.addColorStop(1, '#0f172a');
    }
    F(bg);
    R(0, 0, w, h);

    // Subtle showroom spotlight & horizon stripe
    const spot = ctx.createRadialGradient(w * 0.5, h * 0.46, w * 0.04, w * 0.5, h * 0.46, w * 0.56);
    spot.addColorStop(0, isPlane ? 'rgba(186,230,253,0.42)' : 'rgba(255,255,255,0.2)');
    spot.addColorStop(1, 'rgba(15,23,42,0)');
    F(spot);
    R(0, 0, w, h);

    const floorY = h * (isPlane ? 0.72 : 0.76);
    F(isPlane ? 'rgba(15,23,42,0.55)' : 'rgba(15,23,42,0.45)');
    R(0, floorY, w, h - floorY);
    F(isPlane ? 'rgba(250,204,21,0.55)' : 'rgba(248,250,252,0.35)');
    R(0, floorY, w, Math.max(1.5, h * 0.015));

    // Scale vehicle proportionally to fit any thumbnail or hero preview cleanly
    const isSemi = currentVeh.id.startsWith('semi_');
    const hasTr = !isPlane && activeTrailer !== 'none' && (currentVeh.cat === 'truck' || currentVeh.cat === 'tractor');
    const baseSpan = isPlane
      ? currentVeh.id === 'airbus320' || currentVeh.id === 'c130_cargo'
        ? 230
        : 185
      : hasTr
        ? activeTrailer === 'container'
          ? 340
          : 260
        : currentVeh.cat === 'bus'
          ? 275
          : currentVeh.cat === 'truck'
            ? isSemi
              ? 185
              : 245
            : currentVeh.cat === 'car'
              ? 185
              : currentVeh.cat === 'tractor'
                ? 150
                : 112;
    const baseH = isPlane ? 95 : currentVeh.cat === 'bike' ? 88 : currentVeh.cat === 'car' ? 82 : 132;
    const sc = Math.min((w * 0.84) / baseSpan, (h * 0.74) / baseH);
    const shiftX = hasTr ? (activeTrailer === 'container' ? 88 * sc : 58 * sc) : isSemi ? -4 * sc : 0;

    // Soft ground contact shadow
    F('rgba(2,6,23,0.48)');
    ctx.beginPath();
    ctx.ellipse(w * 0.5, floorY + 2, w * 0.36, Math.max(3, h * 0.032), 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(w * 0.5 + shiftX, floorY);
    ctx.scale(sc, sc);
    if (isPlane) {
      drawPlane(0, 0, currentVeh, -0.05, 0);
    } else {
      if (hasTr) {
        drawTrailer(0, 0, activeTrailer, 0, activeCargo, 0, 0, 'crates');
      }
      drawVehicle(0, 0, currentVeh, 0, 0, activeCargo, 0, 'crates');
    }
    ctx.restore();
    return;
  }

  const shakeY = gameState.camShake > 0 ? (Math.random() - 0.5) * gameState.camShake : 0;
  const camTrackY = state.smoothCamH * pxM;
  const altZoom = isPlane ? clamp(state.camZoomVal * (1 - planeState.altitude * 0.0022), 0.34, 1.2) : state.camZoomVal;

  ctx.save();
  ctx.translate(w * 0.5 + state.camPanX, baseRoadY + shakeY);
  ctx.scale(altZoom, altZoom);
  ctx.translate(-w * 0.5, -baseRoadY + camTrackY);

  const visL = -w * 1.9;
  const visR = w * 2.9;

  F(isNight ? 'rgba(148,163,184,.25)' : 'rgba(255,255,255,.78)');
  state.clouds.forEach((c) => {
    const cx = (((c.x - camOff * 0.15) % (w * 4)) + w * 4) % (w * 4) + visL;
    const cy = baseRoadY - c.y - 60;
    ctx.beginPath();
    ctx.arc(cx, cy, c.w * 0.22, 0, Math.PI * 2);
    ctx.arc(cx + c.w * 0.22, cy - 12, c.w * 0.28, 0, Math.PI * 2);
    ctx.arc(cx + c.w * 0.48, cy, c.w * 0.22, 0, Math.PI * 2);
    ctx.fill();
  });

  F(isNight ? '#0f172a' : biome.id === 'snow' ? '#cbd5e1' : biome.id === 'desert' ? '#fcd34d' : '#64748b');
  ctx.globalAlpha = 0.42;
  ctx.beginPath();
  ctx.moveTo(visL, baseRoadY - camTrackY + 380);
  for (let i = Math.floor((camOff * 0.12 + visL) / 300) - 1; i <= Math.ceil((camOff * 0.12 + visR) / 300) + 1; i++) {
    const mx = i * 300 - camOff * 0.12;
    const mh = 110 + (Math.abs(i * 31) % 4) * 38;
    const mb = baseRoadY - camTrackY * 0.25;
    ctx.lineTo(mx + 150, mb - mh);
    ctx.lineTo(mx + 300, mb);
  }
  ctx.lineTo(visR, baseRoadY - camTrackY + 380);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  F(isNight ? '#1e293b' : biome.id === 'desert' ? '#fbbf24' : biome.id === 'snow' ? '#e2e8f0' : '#86efac');
  ctx.beginPath();
  ctx.moveTo(visL, baseRoadY - camTrackY + 360);
  for (let i = Math.floor((camOff * 0.24 + visL) / 220) - 1; i <= Math.ceil((camOff * 0.24 + visR) / 220) + 1; i++) {
    const hx = i * 220 - camOff * 0.24;
    const hh = 45 + (Math.abs(i * 13) % 3) * 22;
    const hb = baseRoadY - camTrackY * 0.45;
    ctx.quadraticCurveTo(hx + 110, hb - hh * 1.35, hx + 220, hb);
  }
  ctx.lineTo(visR, baseRoadY - camTrackY + 360);
  ctx.closePath();
  ctx.fill();

  const wStartM = Math.max(0, gameState.distance + (visL - vehX) / pxM);
  const wEndM = gameState.distance + (visR - vehX) / pxM;

  for (let idx = Math.floor(wStartM / 22) - 1; idx <= Math.ceil(wEndM / 22) + 1; idx++) {
    if (idx < 0) continue;
    const wm = idx * 22;
    if (isAirportZone(wm, isPlane)) continue;
    const bx = vehX + (wm - gameState.distance) * pxM;
    const by = baseRoadY - getMacroHeight(wm, isPlane) * pxM;
    const bi = getBiomeInfo(wm);
    const k = Math.abs(idx * 23) % 5;
    if (bi.id === 'forest') {
      F('#5c3a21');
      R(bx, by - 22, 7, 22);
      F(isNight ? '#14532d' : '#15803d');
      ctx.beginPath();
      ctx.moveTo(bx - 18, by - 18);
      ctx.lineTo(bx + 3.5, by - 78 - k * 8);
      ctx.lineTo(bx + 25, by - 18);
      ctx.closePath();
      ctx.fill();
      if (k === 1) {
        F('#78350f');
        R(bx + 45, by - 36, 56, 36);
        F('#b45309');
        R(bx + 41, by - 44, 64, 10);
      }
    } else if (bi.id === 'farms') {
      if (k === 0 || k === 3) {
        F('#fef3c7');
        R(bx, by - 40, 62, 40);
        F('#dc2626');
        ctx.beginPath();
        ctx.moveTo(bx - 6, by - 40);
        ctx.lineTo(bx + 31, by - 62);
        ctx.lineTo(bx + 68, by - 40);
        ctx.closePath();
        ctx.fill();
        F('#78350f');
        R(bx + 12, by - 22, 13, 22);
        F(isNight ? '#fde047' : '#38bdf8');
        R(bx + 35, by - 26, 15, 13);
        if (k === 3) {
          F('#b91c1c');
          ctx.font = 'bold 8px sans-serif';
          ctx.fillText('DHABA', bx + 16, by - 30);
        }
      } else {
        F('#84cc16');
        R(bx, by - 10, 80, 10);
        F('#78350f');
        R(bx + 40, by - 40, 6, 40);
        F('#22c55e');
        ctx.beginPath();
        ctx.arc(bx + 43, by - 46, 20, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (bi.id === 'mountain') {
      F('#64748b');
      ctx.beginPath();
      ctx.moveTo(bx - 10, by);
      ctx.lineTo(bx + 26, by - 68 - k * 14);
      ctx.lineTo(bx + 68, by);
      ctx.closePath();
      ctx.fill();
      F('#166534');
      ctx.beginPath();
      ctx.moveTo(bx + 70, by - 10);
      ctx.lineTo(bx + 84, by - 56);
      ctx.lineTo(bx + 98, by - 10);
      ctx.closePath();
      ctx.fill();
    } else if (bi.id === 'city') {
      const bh = 85 + k * 22;
      const bw = 72 + (k % 2) * 18;
      F(isNight ? '#1e293b' : ['#cbd5e1', '#e2e8f0', '#fde68a', '#fed7aa', '#bfdbfe'][k]);
      R(bx, by - bh, bw, bh);
      F(isNight ? '#fde047' : '#38bdf8');
      for (let wy = by - bh + 12; wy < by - 26; wy += 18) {
        for (let wx = bx + 10; wx < bx + bw - 14; wx += 18) R(wx, wy, 10, 11);
      }
      F('#475569');
      R(bx - 16, by - 72, 3, 72);
      R(bx - 16, by - 72, 14, 3);
      F('#fef08a');
      R(bx - 6, by - 69, 7, 4);
      if (isNight) {
        const lg = ctx.createLinearGradient(0, by - 66, 0, by);
        lg.addColorStop(0, 'rgba(254,240,138,0.28)');
        lg.addColorStop(1, 'rgba(254,240,138,0)');
        F(lg);
        ctx.beginPath();
        ctx.moveTo(bx - 4, by - 65);
        ctx.lineTo(bx + 26, by);
        ctx.lineTo(bx - 32, by);
        ctx.closePath();
        ctx.fill();
      }
    } else if (bi.id === 'desert') {
      F('#d97706');
      ctx.beginPath();
      ctx.moveTo(bx - 20, by);
      ctx.quadraticCurveTo(bx + 40, by - 36 - k * 6, bx + 100, by);
      ctx.fill();
      F('#15803d');
      R(bx + 30, by - 34, 6, 34);
      R(bx + 22, by - 26, 8, 5);
      R(bx + 36, by - 22, 8, 5);
    } else {
      F('#475569');
      R(bx, by - 20, 6, 20);
      F('#0f766e');
      ctx.beginPath();
      ctx.moveTo(bx - 16, by - 16);
      ctx.lineTo(bx + 3, by - 72);
      ctx.lineTo(bx + 22, by - 16);
      ctx.closePath();
      ctx.fill();
      F('#fff');
      ctx.beginPath();
      ctx.moveTo(bx - 7, by - 44);
      ctx.lineTo(bx + 3, by - 72);
      ctx.lineTo(bx + 13, by - 44);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Exterior 10 km highway landmarks (ALL synced with interior camera!)
  const simTime = state.simTime ?? performance.now() / 1000;
  PETROL_PUMPS.forEach((pm) => {
    if (pm >= wStartM - 40 && pm <= wEndM + 40 && !isAirportZone(pm, isPlane)) {
      drawLargePetrolPump(vehX + (pm - gameState.distance) * pxM, baseRoadY - getMacroHeight(pm, isPlane) * pxM);
    }
  });

  if (!isPlane) {
    // ALL 16 bus stops visible to every vehicle
    BUS_STOP_POSITIONS_10KM.forEach((bm, bi) => {
      if (bm >= wStartM - 30 && bm <= wEndM + 30) {
        const st = state.getBusStopAtIndex(bi);
        drawBusStop(vehX + (bm - gameState.distance) * pxM, baseRoadY - getMacroHeight(bm, false) * pxM, st.name, st.waiting);
      }
    });

    // KM Milestone stones (1 KM .. 10 KM)
    for (let km = 1; km <= 10; km++) {
      const kmM = km * 1000;
      if (kmM >= wStartM - 20 && kmM <= wEndM + 20) {
        const kx = vehX + (kmM - gameState.distance) * pxM;
        const ky = baseRoadY - getMacroHeight(kmM, false) * pxM;
        F('#f8fafc');
        roundRectPath(ctx, kx - 10, ky - 24, 20, 24, [8, 8, 0, 0]);
        ctx.fill();
        F('#facc15');
        roundRectPath(ctx, kx - 10, ky - 24, 20, 10, [8, 8, 0, 0]);
        ctx.fill();
        F('#0f172a');
        ctx.font = 'bold 7.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${km}KM`, kx, ky - 6);
        ctx.textAlign = 'left';
      }
    }

    // 10 KM Finish Highway Arch
    if (MAP_LEN_M >= wStartM - 30 && MAP_LEN_M <= wEndM + 30) {
      const gx = vehX + (MAP_LEN_M - gameState.distance) * pxM;
      const gy = baseRoadY - getMacroHeight(MAP_LEN_M, false) * pxM;
      F('#15803d');
      R(gx - 8, gy - 122, 16, 122);
      F('#166534');
      roundRectPath(ctx, gx - 58, gy - 148, 116, 28, 6);
      ctx.fill();
      F('#fef08a');
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('10 KM TERMINAL', gx, gy - 130);
      ctx.textAlign = 'left';
    }
  }

  if (
    playMode === 'mission' &&
    activeMission &&
    activeMission.targetM !== undefined &&
    (activeMission.type === 'delivery' || activeMission.type === 'flight') &&
    activeMission.targetM >= wStartM - 30 &&
    activeMission.targetM <= wEndM + 30
  ) {
    const tx = vehX + (activeMission.targetM - gameState.distance) * pxM;
    const ty = baseRoadY - getMacroHeight(activeMission.targetM, isPlane) * pxM;
    F('#1e293b');
    R(tx - 2, ty - 85, 4, 85);
    F('#22c55e');
    ctx.beginPath();
    ctx.moveTo(tx + 2, ty - 85);
    ctx.lineTo(tx + 48, ty - 71);
    ctx.lineTo(tx + 2, ty - 57);
    ctx.closePath();
    ctx.fill();
    F('#fff');
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText(isPlane ? 'LAND' : 'DROP', tx + 7, ty - 68);
  }

  const pts: Array<{ sx: number; sy: number }> = [];
  const sampleStep = Math.max(6, Math.round(8 / altZoom));
  for (let sx = visL; sx <= visR; sx += sampleStep) {
    const wm = gameState.distance + (sx - vehX) / pxM;
    pts.push({ sx, sy: baseRoadY - getRoadHeight(wm, isPlane) * pxM });
  }
  F(isNight ? '#1e293b' : biome.id === 'desert' ? '#eab308' : biome.id === 'snow' ? '#f8fafc' : '#4ade80');
  ctx.beginPath();
  ctx.moveTo(pts[0].sx, pts[0].sy - 5);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy - 5);
  ctx.lineTo(pts[pts.length - 1].sx, pts[pts.length - 1].sy + 900);
  ctx.lineTo(pts[0].sx, pts[0].sy + 900);
  ctx.closePath();
  ctx.fill();

  const rG = ctx.createLinearGradient(0, baseRoadY - camTrackY - 40, 0, baseRoadY - camTrackY + 120);
  rG.addColorStop(0, biome.id === 'snow' ? '#94a3b8' : '#64748b');
  rG.addColorStop(0.4, biome.id === 'snow' ? '#cbd5e1' : '#334155');
  rG.addColorStop(1, '#1e293b');
  F(rG);
  ctx.beginPath();
  ctx.moveTo(pts[0].sx, pts[0].sy);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
  ctx.lineTo(pts[pts.length - 1].sx, pts[pts.length - 1].sy + 900);
  ctx.lineTo(pts[0].sx, pts[0].sy + 900);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(pts[0].sx, pts[0].sy + 2);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy + 2);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Two-way divided highway markings:
  // Upper lane (offset -2.45): GOING (+1, moving right)
  // Yellow dashed double divider (offset 0, +16px)
  // Lower lane (offset +2.45): ONCOMING (-1, moving left)
  const laneToExtY = (latM: number) => clamp((latM + 2.45) * 6.5, -3, 38);
  const drawExtTrafficCar = (tv: TrafficVehicle) => {
    const tx = vehX + (tv.m - gameState.distance) * pxM;
    const laneShift = laneToExtY(tv.laneOffset);
    const ty = baseRoadY - getRoadHeight(tv.m, false) * pxM + laneShift;
    ctx.save();
    ctx.globalAlpha = 0.96;
    ctx.translate(tx, ty);
    if (tv.dir === -1) ctx.scale(-1, 1);
    const cw = tv.kind === 'bus' ? 92 : tv.kind === 'truck' ? 84 : tv.kind === 'auto' ? 40 : 58;
    const ch = tv.kind === 'bus' ? 36 : tv.kind === 'truck' ? 38 : tv.kind === 'auto' ? 25 : 23;
    // Ground shadow
    F('rgba(2,6,23,0.48)');
    ctx.beginPath();
    ctx.ellipse(0, -1, cw * 0.54, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Metallic body
    const tg = ctx.createLinearGradient(0, -ch - 6, 0, -4);
    tg.addColorStop(0, tv.color);
    tg.addColorStop(1, '#1e293b');
    F(tg);
    roundRectPath(ctx, -cw / 2, -ch - 6, cw, ch, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Windshield
    F(tv.dir === -1 ? '#38bdf8' : '#7dd3fc');
    R(cw * 0.14, -ch + 1, cw * 0.28, ch * 0.44);
    // Front headlight + rear taillight (flashes brightly when stopped & honking!)
    const honkFlash = tv.isStoppedHonking ? Math.sin(performance.now() * 0.022) > 0 : false;
    if (tv.isStoppedHonking) {
      ctx.save();
      ctx.globalAlpha = honkFlash ? 0.55 : 0.25;
      F('#fef08a');
      ctx.beginPath();
      ctx.moveTo(cw / 2, -13);
      ctx.lineTo(cw / 2 + 46, -28);
      ctx.lineTo(cw / 2 + 46, 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = honkFlash ? '#fef08a' : '#f59e0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cw / 2 + 6, -15, 10, -0.7, 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cw / 2 + 6, -15, 17, -0.7, 0.7);
      ctx.stroke();
      ctx.restore();
    }
    F(honkFlash ? '#ffffff' : tv.dir === -1 ? '#fef08a' : '#fde047');
    R(cw / 2 - 5, -14, 6, 4.5);
    F('#ef4444');
    R(-cw / 2, -14, 4, 5);
    // Wheels
    F('#020617');
    ctx.beginPath();
    ctx.arc(-cw * 0.28, -5, 6.5, 0, Math.PI * 2);
    ctx.arc(cw * 0.28, -5, 6.5, 0, Math.PI * 2);
    ctx.fill();
    F('#cbd5e1');
    ctx.beginPath();
    ctx.arc(-cw * 0.28, -5, 2.5, 0, Math.PI * 2);
    ctx.arc(cw * 0.28, -5, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3.2;
  for (let d = Math.floor(wStartM / 6); d <= Math.ceil(wEndM / 6); d++) {
    if (d < 0) continue;
    const m1 = d * 6;
    if (isAirportZone(m1, isPlane)) continue;
    const m2 = m1 + 3.0;
    const x1 = vehX + (m1 - gameState.distance) * pxM;
    const x2 = vehX + (m2 - gameState.distance) * pxM;
    const y1 = baseRoadY - getRoadHeight(m1, isPlane) * pxM + laneToExtY(0);
    const y2 = baseRoadY - getRoadHeight(m2, isPlane) * pxM + laneToExtY(0);
    ctx.beginPath();
    ctx.moveTo(x1, y1 - 2.2);
    ctx.lineTo(x2, y2 - 2.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x1, y1 + 2.2);
    ctx.lineTo(x2, y2 + 2.2);
    ctx.stroke();
  }

  if (isPlane && wStartM <= RUNWAY_LEN && wEndM >= 0) {
    drawAirportZone(vehX + (0 - gameState.distance) * pxM, vehX + (RUNWAY_LEN - gameState.distance) * pxM, baseRoadY, 0);
  }
  for (let k = Math.max(1, Math.floor(wStartM / AIRPORT_INTERVAL)); k <= Math.ceil(wEndM / AIRPORT_INTERVAL) + 1; k++) {
    const aS = k * AIRPORT_INTERVAL - 400;
    const aE = aS + RUNWAY_LEN;
    if (aE >= wStartM && aS <= wEndM) {
      drawAirportZone(vehX + (aS - gameState.distance) * pxM, vehX + (aE - gameState.distance) * pxM, baseRoadY, k);
    }
  }

  if (!isPlane) {
    // Speed breakers + warning signs
    BREAKERS_10KM.forEach((sbM) => {
      const sM = sbM - 24;
      if (sM >= wStartM && sM <= wEndM) {
        drawRoadSign(vehX + (sM - gameState.distance) * pxM, baseRoadY - getRoadHeight(sM, false) * pxM, '⚠ BUMP', '#facc15', '#0f172a');
      }
      if (sbM >= wStartM - 8 && sbM <= wEndM + 8) {
        const bx = vehX + (sbM - gameState.distance) * pxM;
        const by = baseRoadY - getRoadHeight(sbM, false) * pxM;
        for (let k = -4; k <= 4; k++) {
          F(k % 2 === 0 ? '#facc15' : '#0f172a');
          R(bx + k * 6 - 3, by - 1, 6, 12);
        }
      }
    });

    // Traffic Signals + bold RED STOP LINE + zebra crossing
    TRAFFIC_SIGNALS.forEach((sig: TrafficSignalDef) => {
      if (sig.m >= wStartM - 30 && sig.m <= wEndM + 30) {
        const sx = vehX + (sig.m - gameState.distance) * pxM;
        const sy = baseRoadY - getRoadHeight(sig.m, false) * pxM;
        const st = getSignalState(sig, simTime);
        // Red Stop Line painted across road
        F(st.phase === 'red' ? '#ef4444' : '#b91c1c');
        R(sx - 34, sy + 2, 10, 48);
        // Zebra crossing
        F('rgba(248,250,252,0.88)');
        for (let z = 0; z < 4; z++) R(sx - 18, sy + 6 + z * 11, 22, 6);
        // Signal pole & glowing lights
        F('#334155');
        R(sx - 3, sy - 118, 6, 118);
        F('#0f172a');
        roundRectPath(ctx, sx - 12, sy - 134, 24, 52, 5);
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        F(st.phase === 'red' ? '#ef4444' : '#374151');
        ctx.beginPath();
        ctx.arc(sx, sy - 121, 6.2, 0, Math.PI * 2);
        ctx.fill();
        F(st.phase === 'yellow' ? '#facc15' : '#374151');
        ctx.beginPath();
        ctx.arc(sx, sy - 108, 6.2, 0, Math.PI * 2);
        ctx.fill();
        F(st.phase === 'green' ? '#22c55e' : '#374151');
        ctx.beginPath();
        ctx.arc(sx, sy - 95, 6.2, 0, Math.PI * 2);
        ctx.fill();
        F(st.phase === 'red' ? '#fca5a5' : st.phase === 'yellow' ? '#fde047' : '#86efac');
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${st.timeLeft}s`, sx, sy - 139);
        ctx.textAlign = 'left';
      }
    });

    // Toll Tax Plazas (NHAI gantry + booth + animated boom barrier)
    TOLL_PLAZAS.forEach((toll: TollPlazaDef) => {
      if (toll.m >= wStartM - 40 && toll.m <= wEndM + 40) {
        const tx = vehX + (toll.m - gameState.distance) * pxM;
        const ty = baseRoadY - getRoadHeight(toll.m, false) * pxM;
        F('#e2e8f0');
        R(tx - 24, ty - 54, 48, 54);
        F('#1d4ed8');
        R(tx - 28, ty - 58, 56, 8);
        F('#38bdf8');
        R(tx - 16, ty - 42, 32, 18);
        // Overhead gantry canopy
        F('#1e3a8a');
        roundRectPath(ctx, tx - 56, ty - 116, 112, 26, 4);
        ctx.fill();
        F('#facc15');
        R(tx - 56, ty - 95, 112, 5);
        F('#fff');
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`TOLL TAX Rs${toll.fee}`, tx, ty - 101);
        ctx.textAlign = 'left';
        // Animated boom barrier arm
        const openAng = clamp(state.tollBarriers?.[toll.idx] ?? 0, 0, 1) * (Math.PI * 0.45);
        ctx.save();
        ctx.translate(tx + 24, ty - 22);
        ctx.rotate(-openAng);
        for (let b = 0; b < 5; b++) {
          F(b % 2 === 0 ? '#ef4444' : '#f8fafc');
          R(b * 9, -3, 9, 6);
        }
        ctx.restore();
      }
    });

    // Going lane traffic (upper/far lane, -2.45) is drawn behind the player when player is closer to divider/oncoming
    const playerLatNow = state.playerLaneX ?? -2.45;
    if (state.trafficVehicles) {
      state.trafficVehicles.forEach((tv) => {
        if (tv.m >= wStartM - 20 && tv.m <= wEndM + 20 && tv.laneOffset <= playerLatNow) {
          drawExtTrafficCar(tv);
        }
      });
    }
  }

  const vehH = isPlane ? planeState.altitude : getRoadHeight(gameState.distance, false);
  if (!isPlane && gameState.tireSlip > 0.2 && gameState.verticalOffset < 0.06) {
    const rx = currentVeh.cat === 'bike' ? vehX - 28 : currentVeh.cat === 'car' ? vehX - 36 : vehX - 50;
    const ryT = baseRoadY - vehH * pxM;
    state.particles.push({ x: rx + (Math.random() - 0.5) * 10, y: ryT - 4, vx: -2 - Math.random() * 2, vy: -0.4 - Math.random(), r: 6 + Math.random() * 7, alpha: 0.55, kind: 'tire' });
    if (state.driveMode === '4x4') {
      const fx = currentVeh.cat === 'bike' ? vehX + 28 : currentVeh.cat === 'car' ? vehX + 36 : vehX + 54;
      state.particles.push({ x: fx + (Math.random() - 0.5) * 8, y: ryT - 4, vx: -2 - Math.random() * 2, vy: -0.4 - Math.random(), r: 5 + Math.random() * 6, alpha: 0.45, kind: 'tire' });
    }
  }

  const fp = dt * 60;
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * fp;
    p.y += p.vy * fp;
    if (p.kind === 'spark') {
      p.vy += 0.26 * fp;
      p.alpha -= dt * 2.2;
    } else {
      p.r += 0.3 * fp;
      p.alpha -= dt * (p.kind === 'fire' ? 1.6 : 0.9);
    }
    if (p.alpha <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    F(
      p.kind === 'spark'
        ? `rgba(254,240,138,${p.alpha})`
        : p.kind === 'fire'
          ? `rgba(249,115,22,${p.alpha})`
          : p.kind === 'dark'
            ? `rgba(45,45,45,${p.alpha})`
            : p.kind === 'tire'
              ? `rgba(235,240,245,${p.alpha})`
              : `rgba(140,145,150,${p.alpha})`
    );
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.kind === 'spark' ? Math.max(1.6, p.r * 0.55) : p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isPlane) {
    drawPlane(vehX, baseRoadY - planeState.altitude * pxM, currentVeh, (-planeState.pitchDeg * Math.PI) / 180, planeState.altitude < 0.1 ? gameState.distance / currentVeh.wheelR : 0);
  } else {
    const fAxM = currentVeh.cat === 'car' || currentVeh.cat === 'bike' ? 2.4 : 3.6;
    const rAxM = currentVeh.cat === 'car' || currentVeh.cat === 'bike' ? 2.4 : 4.2;
    const totalPitch = -Math.atan2(getRoadHeight(gameState.distance + fAxM, false) - getRoadHeight(gameState.distance - rAxM, false), fAxM + rAxM) + gameState.pitchAngle + gameState.dynPitch;
    const sagPx = clamp((activeCargo / 50) * 5, 0, 5);
    const engVibe = gameState.engineRunning ? Math.sin(performance.now() * 0.06) * 0.6 : 0;
    const playerLatNow = state.playerLaneX ?? -2.45;
    const laneDepthY = laneToExtY(playerLatNow);
    const vehGroundY = baseRoadY - vehH * pxM - gameState.verticalOffset * pxM * 1.4 + gameState.suspensionOffset * 16 + engVibe + laneDepthY;
    const wheelRot = gameState.distance / currentVeh.wheelR;

    if ((isNight || isRain || state.beamLevel === 2) && state.beamLevel > 0) {
      ctx.save();
      ctx.translate(vehX, vehGroundY - 22);
      ctx.rotate(totalPitch);
      const bX = currentVeh.cat === 'bike' ? 28 : 76;
      const bLen = state.beamLevel === 2 ? 340 : 240;
      const bm = ctx.createLinearGradient(bX, 0, bX + bLen, 0);
      bm.addColorStop(0, isNight || state.beamLevel === 2 ? 'rgba(254,240,138,.52)' : 'rgba(254,240,138,.18)');
      bm.addColorStop(1, 'rgba(254,240,138,0)');
      F(bm);
      ctx.beginPath();
      ctx.moveTo(bX, -4);
      ctx.lineTo(bX + bLen, -50);
      ctx.lineTo(bX + bLen, 40);
      ctx.lineTo(bX, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    const cargoVis = playMode === 'mission' && activeMission && activeMission.visual ? activeMission.visual : 'crates';
    if (currentVeh.cat === 'truck' && cargoVis === 'tochan') {
      drawTochanCar(vehX - 150, baseRoadY - getRoadHeight(gameState.distance - 9.5, false) * pxM + laneDepthY, wheelRot);
    }
    if (activeTrailer !== 'none') {
      const isS = currentVeh.id.startsWith('semi_');
      const hOff = currentVeh.cat === 'tractor' ? 2.8 : isS ? 4.1 : 8.1;
      const trAx = hOff + (activeTrailer === 'trolley' ? 5.8 : 10.5);
      drawTrailer(
        vehX,
        baseRoadY - getRoadHeight(gameState.distance - hOff, false) * pxM + gameState.suspensionOffset * 12 + laneDepthY,
        activeTrailer,
        wheelRot,
        activeCargo,
        -Math.atan2(getRoadHeight(gameState.distance - hOff, false) - getRoadHeight(gameState.distance - trAx, false), trAx - hOff),
        sagPx,
        cargoVis
      );
    }
    drawVehicle(vehX, vehGroundY, currentVeh, totalPitch, wheelRot, activeCargo, sagPx, cargoVis);

    // Oncoming lane traffic (lower/near lane, +2.45) drawn in front of player when player is in upper lane
    if (state.trafficVehicles) {
      state.trafficVehicles.forEach((tv) => {
        if (tv.m >= wStartM - 20 && tv.m <= wEndM + 20 && tv.laneOffset > playerLatNow) {
          drawExtTrafficCar(tv);
        }
      });
    }
  }

  // Hide roadside foreground bollards when flying high or in plane mode
  if (!isPlane) {
    for (let i = Math.floor((camOff * 1.16 + visL) / 240) - 1; i <= Math.ceil((camOff * 1.16 + visR) / 240) + 1; i++) {
      const fx = i * 240 - camOff * 1.16;
      F('rgba(15,23,42,.55)');
      R(fx, baseRoadY - camTrackY + 55, 6, 36);
      F('#facc15');
      R(fx, baseRoadY - camTrackY + 60, 6, 6);
    }
  }
  ctx.restore();

  if (isRain || biome.id === 'snow') {
    const isSnow = biome.id === 'snow' && !isRain;
    ctx.strokeStyle = 'rgba(226,232,240,.55)';
    F('rgba(255,255,255,.8)');
    ctx.lineWidth = 1.4;
    state.weatherDrops.forEach((d) => {
      d.y += dt * (isSnow ? 0.25 : 1.4) * d.s;
      d.x -= dt * (isSnow ? 0.08 : 0.25) + gameState.speed * dt * 0.004;
      if (d.y > 1) d.y = 0;
      if (d.x < 0) d.x += 1;
      if (d.x > 1) d.x -= 1;
      const sx = d.x * w;
      const sy = d.y * h;
      if (isSnow) {
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - 4, sy + d.l);
        ctx.stroke();
      }
    });
  }

  if (state.wiperOn && !isPlane) {
    const ang = -Math.PI * 0.15 - Math.abs(Math.sin(state.wiperPhase)) * Math.PI * 0.68;
    ctx.strokeStyle = 'rgba(15,23,42,.55)';
    ctx.lineWidth = 4;
    [w * 0.35, w * 0.65].forEach((wx) => {
      ctx.beginPath();
      ctx.moveTo(wx, h * 0.92);
      ctx.lineTo(wx + Math.cos(ang) * h * 0.52, h * 0.92 + Math.sin(ang) * h * 0.52);
      ctx.stroke();
    });
  }
}

export function drawVehiclePreview(
  canvas: HTMLCanvasElement,
  veh: VehicleDef,
  trailer: TrailerType = 'none',
  cargoTons = 0
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx || !canvas.width || !canvas.height) return;
  const dummyState: RenderContextState = {
    currentVeh: veh,
    controlPanelMode: 'simple',
    driveMode: '4x2',
    weatherMode: 'day',
    playMode: 'free',
    parkBrake: false,
    beamLevel: 0,
    hazardOn: false,
    wiperOn: false,
    wiperPhase: 0,
    propPhase: 0,
    smoothCamH: 0,
    camPanX: 0,
    camZoomVal: 1,
    gameState: {
      engineRunning: false,
      speed: 0,
      distance: 0,
      brake: 0,
      pitchAngle: 0,
      tireSlip: 0,
      suspensionOffset: 0,
      verticalOffset: 0,
      dynPitch: 0,
      camShake: 0,
    },
    planeState: {
      altitude: 0,
      pitchDeg: 0,
      throttle: 0,
      gearDown: true,
      flapsDeg: 0,
      spoilerOn: false,
      afterburner: false,
    },
    activeMission: null,
    busPassengers: [],
    getBusStopAtIndex: () => ({ idx: 0, m: 0, name: '', waiting: [] }),
    particles: [],
    weatherDrops: [],
    clouds: [],
  };
  const showTrailer = (veh.cat === 'truck' || veh.cat === 'tractor') ? trailer : 'none';
  drawScene(ctx, canvas, 0, showTrailer, cargoTons, { id: 'city', name: 'City', skyTop: '#93c5fd', skyBot: '#e0f2fe', grip: 1 }, dummyState, true);
}
