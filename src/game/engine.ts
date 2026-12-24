import { SimAudio } from './audio';
import {
  AIRPORT_INTERVAL,
  BiomeDef,
  BREAKERS_10KM,
  BUS_STOP_POSITIONS_10KM,
  BusStopDef,
  clamp,
  ControlPanelMode,
  getBiomeInfo,
  getBumpHeight,
  getCategoryMissions,
  getMacroHeight,
  getNextPumpAfter,
  getRoadHeight,
  getRoadSlope,
  getSignalState,
  hashNum,
  isAirportZone,
  lerp,
  MAP_LEN_M,
  PETROL_PUMPS,
  PLANE_MISSIONS,
  PlayMode,
  STOP_NAMES,
  TOLL_PLAZAS,
  TRAFFIC_SIGNALS,
  TrafficVehicle,
  TrailerType,
  VehicleCat,
  VehicleDef,
  VEHICLES,
  vibrateSafe,
  WeatherMode,
} from './data';
import {
  disposePlaygamaBridge,
  initPlaygamaBridge,
  reportLoadingProgress,
  sendGameplayStart,
  sendGameplayStop,
  sendGameReady,
  showFriendlyInterstitial,
  showRewardedAd,
} from './playgama';
import { CloudDef, drawScene, drawSpeedometer, drawVehiclePreview, Particle, RenderContextState, WeatherDrop } from './renderer';

interface ActiveMission {
  type: 'bus_loop' | 'delivery' | 'flight';
  visual?: string;
  title: string;
  startM: number;
  targetM?: number;
  reward?: number;
  needsStop?: boolean;
  waitTimer?: number;
}

interface BusBoardedPax {
  boardedAt: number;
  destIdx: number;
  ratePerM: number;
  shirt: string;
}

const SLOT_POS: Record<string, { x: number; y: number }> = {
  '1': { x: 20, y: 18 },
  '2': { x: 20, y: 82 },
  '3': { x: 50, y: 18 },
  '4': { x: 50, y: 82 },
  '5': { x: 80, y: 18 },
  '-1': { x: 80, y: 82 },
  '0': { x: 50, y: 50 },
};

export function initSimulator(): () => void {
  const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
  const audio = new SimAudio();

  const canvas = $<HTMLCanvasElement>('gameCanvas');
  const ctx = canvas.getContext('2d')!;
  const speedoCanvas = $<HTMLCanvasElement>('speedoCanvas');
  const sCtx = speedoCanvas.getContext('2d')!;

  const elGear = $('gearDisplay');
  const elRpm = $('rpmVal');
  const elRpmBar = $('rpmBar');
  const elBiteCursor = $('biteCursor');
  const elSlope = $('slopeVal');
  const elBiome = $('biomeLabel');
  const elFuel = $('fuelVal');
  const elHealth = $('healthVal');
  const elCash = $('cashVal');
  const elMeta = $('metaInfo');
  const elMissionText = $('missionText');
  const elMissionDist = $('missionDist');
  const elBusAlert = $('busStopAlert');
  const elToast = $('toast');
  const steerWheelBox = $('steerWheelBox');
  const steerWheelArea = $('steerWheelArea');
  const steerWheelDisc = $('steerWheelDisc');
  const laneIndicatorDot = $('laneIndicatorDot');
  const btnResetProgress = $('btnResetProgress');
  const statBestSpd = $('statBestSpd');
  const statTotalKm = $('statTotalKm');
  const statMissions = $('statMissions');
  const statCash = $('statCash');
  const btnRepair = $('btnRepair');
  const btnRefuel = $('btnRefuel');
  const hGate = $('hGate');
  const hKnob = $('hKnob');
  const hShaft = $('hShaft');
  const btnRange = $('btnRange');
  const modal = $('settingsModal');
  const vehGrid = $('vehGrid');
  const weightSlider = $<HTMLInputElement>('weightSlider');
  const weightLabel = $('weightLabel');
  const loaderScreen = $('loaderScreen');
  const loaderBar = $('loaderBar');
  const loaderPct = $('loaderPct');
  const modeChoiceRow = $('modeChoiceRow');
  const btnLandingGear = $('btnLandingGear');
  const btnFlaps = $('btnFlaps');
  const btnSpoiler = $('btnSpoiler');
  const btnAfterburner = $('btnAfterburner');
  const btnAutoPilot = $('btnAutoPilot');
  const btnParkBrake = $('btnParkBrake');
  const btnCruise = $('btnCruise');
  const btnJake = $('btnJake');
  const flightYokeBox = $('flightYokeBox');
  const flightStickHousing = $('flightStickHousing');
  const stickPitchPill = $('stickPitchPill');
  const settingsPopup = $('settingsPopup');
  const btnOpenSettings = $('btnOpenSettings');
  const btnCloseSettingsPopup = $('btnCloseSettingsPopup');
  const btnSetWiper = $('btnSetWiper');
  const btnSetBeam = $('btnSetBeam');
  const btnSetTune = $('btnSetTune');
  const garagePreviewCanvas = $<HTMLCanvasElement>('garagePreviewCanvas');
  const previewCatChip = $('previewCatChip');
  const previewVehName = $('previewVehName');
  const previewVehSub = $('previewVehSub');
  const btnSelectPreviewVeh = $('btnSelectPreviewVeh');
  const btnWatchAdBonus = $('btnWatchAdBonus');

  const isForcedLandscape = (): boolean => document.body.classList.contains('force-landscape');
  const toStageXY = (cx: number, cy: number) =>
    isForcedLandscape() ? { x: cy, y: window.innerWidth - cx } : { x: cx, y: cy };

  function getStageRect(el: HTMLElement) {
    const r = el.getBoundingClientRect();
    if (!isForcedLandscape()) return r;
    const W = window.innerWidth;
    return {
      left: r.top,
      right: r.bottom,
      top: W - r.right,
      bottom: W - r.left,
      width: r.height,
      height: r.width,
    };
  }

  function resizeCanvas(): void {
    const par = canvas.parentElement;
    if (!par) return;
    const w = par.clientWidth || window.innerWidth;
    const h = par.clientHeight || window.innerHeight;
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function updateAutoLandscape(): void {
    // Only auto-rotate narrow mobile/touch portrait viewports, never desktop split panes
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const shouldRotate = window.innerHeight > window.innerWidth && (isTouch || window.innerWidth <= 640);
    document.body.classList.toggle('force-landscape', shouldRotate);
    resizeCanvas();
  }

  async function tryNativeLandscape(): Promise<void> {
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      if (orient && orient.lock) await orient.lock('landscape');
    } catch {
      // ignore if blocked by iframe/browser policy
    }
    updateAutoLandscape();
  }

  let currentVeh: VehicleDef = VEHICLES[0];
  let activeCat: VehicleCat = 'truck';
  let trailerType: TrailerType = 'none';
  let cargoTons = 0;
  let driveMode: '4x2' | '4x4' = '4x2';
  let weatherMode: WeatherMode = 'day';
  let playMode: PlayMode = 'free';
  let controlPanelMode: ControlPanelMode = 'simple';
  let truckRange: 'lo' | 'hi' = 'lo';
  let parkBrake = false;
  let cruiseOn = false;
  let cruiseTargetSpd = 0;
  let manualJake = false;
  let beamLevel = 1;
  let hazardOn = false;
  let sportTune = false;
  let wiperOn = false;
  let interiorView = false;
  let wiperPhase = 0;
  let propPhase = 0;
  let playerCash = 0;
  let playerFuel = 100;
  let vehHealth = 100;
  let playerLaneX = -2.45;
  let prevLaneSide: -1 | 1 = -1;
  let steerInput = 0;
  let steerAngle = 0;
  let wheelPointerId: number | null = null;
  let wheelStartX = 0;
  let wheelStartAng = 0;
  let wheelInput = 0;
  let crashCd = 0;
  let lastHornVehId = -1;
  let lastDistForTotal = 0;
  let bestSpeedKmh = 0;
  let totalDistanceM = 0;
  let missionsCompleted = 0;
  let saveTimer = 0;
  let resetArmedTimer: number | null = null;
  let activeMission: ActiveMission | null = null;
  const selectedMissionIdx: Record<'truck' | 'tractor' | 'bike' | 'plane', number> = {
    truck: 0,
    tractor: 0,
    bike: 0,
    plane: 0,
  };
  let busPassengers: BusBoardedPax[] = [];
  let lastServicedStopIdx = -1;
  let camPanX = 0;
  let camZoomVal = 0.86;
  let smoothCamH = 0;
  let hornPointerId: number | null = null;
  let wasBrakingHard = false;
  let shiftingTouchId: number | null = null;
  let stopFlagToastCd = 0;
  let toastTimeout: number | null = null;
  let loaderFadeTimeout: number | null = null;
  let rafId = 0;
  let disposed = false;
  let platformPaused = false;
  let loaderFinished = false;

  const SAVE_KEY = 'ihss_save_v1';
  interface SavePayload {
    cash: number;
    selectedVehId: string;
    bestSpeedKmh: number;
    totalDistanceM: number;
    missionsCompleted: number;
    selectedMissionIdx: Record<'truck' | 'tractor' | 'bike' | 'plane', number>;
    weatherMode: WeatherMode;
    controlPanelMode: ControlPanelMode;
    driveMode: '4x2' | '4x4';
    beamLevel: number;
    sportTune: boolean;
    soundEnabled: boolean;
  }

  let hasSavedProgress = false;
  function loadProgress(): void {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw) as Partial<SavePayload>;
      if (typeof d.cash === 'number' && Number.isFinite(d.cash)) playerCash = Math.max(0, Math.round(d.cash));
      if (typeof d.bestSpeedKmh === 'number' && Number.isFinite(d.bestSpeedKmh)) bestSpeedKmh = Math.max(0, Math.round(d.bestSpeedKmh));
      if (typeof d.totalDistanceM === 'number' && Number.isFinite(d.totalDistanceM)) totalDistanceM = Math.max(0, d.totalDistanceM);
      if (typeof d.missionsCompleted === 'number' && Number.isFinite(d.missionsCompleted)) missionsCompleted = Math.max(0, Math.round(d.missionsCompleted));
      if (d.selectedMissionIdx && typeof d.selectedMissionIdx === 'object') {
        (['truck', 'tractor', 'bike', 'plane'] as const).forEach((k) => {
          const val = d.selectedMissionIdx?.[k];
          if (typeof val === 'number' && val >= 0) selectedMissionIdx[k] = Math.floor(val);
        });
      }
      if (d.weatherMode === 'day' || d.weatherMode === 'rain' || d.weatherMode === 'night') weatherMode = d.weatherMode;
      if (d.controlPanelMode === 'simple' || d.controlPanelMode === 'advance') controlPanelMode = d.controlPanelMode;
      if (d.driveMode === '4x2' || d.driveMode === '4x4') driveMode = d.driveMode;
      if (typeof d.beamLevel === 'number') beamLevel = clamp(Math.round(d.beamLevel), 0, 2);
      if (typeof d.sportTune === 'boolean') sportTune = d.sportTune;
      if (typeof d.soundEnabled === 'boolean') audio.soundEnabled = d.soundEnabled;
      if (typeof d.selectedVehId === 'string') {
        const found = VEHICLES.find((v) => v.id === d.selectedVehId);
        if (found) currentVeh = found;
      }
      hasSavedProgress = true;
    } catch {
      // ignore corrupted/unavailable localStorage
    }
  }

  function saveProgress(): void {
    try {
      const payload: SavePayload = {
        cash: Math.round(playerCash),
        selectedVehId: currentVeh.id,
        bestSpeedKmh: Math.round(bestSpeedKmh),
        totalDistanceM: Math.round(totalDistanceM),
        missionsCompleted,
        selectedMissionIdx: { ...selectedMissionIdx },
        weatherMode,
        controlPanelMode,
        driveMode,
        beamLevel,
        sportTune,
        soundEnabled: audio.soundEnabled,
      };
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota/private-mode errors
    }
  }

  function updateProgressStatsUI(): void {
    statBestSpd.textContent = `${Math.round(bestSpeedKmh)} km/h`;
    statTotalKm.textContent = `${(totalDistanceM / 1000).toFixed(1)} km`;
    statMissions.textContent = String(missionsCompleted);
    statCash.textContent = `Rs ${Math.round(playerCash)}`;
  }

  function updateHealthBadge(): void {
    const hp = Math.round(clamp(vehHealth, 0, 100));
    elHealth.textContent = `HP ${hp}%`;
    elHealth.className = 'hp-badge' + (hp < 35 ? ' crit' : hp < 65 ? ' warn' : '');
  }

  loadProgress();

  const gameState = {
    engineRunning: false,
    starting: false,
    engineDamaged: false,
    rpm: 0,
    gear: 0,
    speed: 0,
    distance: 0,
    clutch: 0,
    brake: 0,
    gas: 0,
    stallTimer: 0,
    pitchAngle: 0,
    prevClutchEngage: 1,
    tireSlip: 0,
    suspensionOffset: 0,
    suspensionVel: 0,
    verticalOffset: 0,
    verticalVel: 0,
    pitchVel: 0,
    dynPitch: 0,
    prevFrontBump: 0,
    prevRearBump: 0,
    camShake: 0,
  };

  let planeState = {
    altitude: 0,
    vSpeed: 0,
    pitchDeg: 0,
    pitchInput: 0,
    throttle: 0,
    gearDown: true,
    flapsDeg: 0,
    spoilerOn: false,
    afterburner: false,
    autoPilot: false,
    apAlt: 0,
    airBrakeInput: 0,
    stallWarnCd: 0,
  };

  const busStopCache = new Map<number, BusStopDef>();
  function getBusStopAtIndex(idx: number): BusStopDef {
    const safeIdx = clamp(idx, 0, BUS_STOP_POSITIONS_10KM.length - 1);
    const existing = busStopCache.get(safeIdx);
    if (existing) return existing;
    const m = BUS_STOP_POSITIONS_10KM[safeIdx];
    const cols = ['#ef4444', '#3b82f6', '#eab308', '#22c55e', '#a855f7', '#f97316', '#ec4899'];
    const cnt = 2 + Math.floor(hashNum(safeIdx * 93.1 + 0.17) * 6);
    const waiting = Array.from({ length: cnt }, (_, i) => ({
      shirt: cols[(safeIdx + i + Math.floor(hashNum(safeIdx * 5 + i) * 6)) % cols.length],
      hops: 1 + ((safeIdx + i) % 3),
      ratePerM: 0.09 + ((i * 3 + safeIdx) % 7) * 0.025,
    }));
    const st: BusStopDef = {
      idx: safeIdx,
      m,
      name: STOP_NAMES[safeIdx % STOP_NAMES.length],
      waiting,
    };
    busStopCache.set(safeIdx, st);
    return st;
  }

  function initBusStops(): void {
    busStopCache.clear();
    busPassengers = [];
    lastServicedStopIdx = -1;
    for (let i = 0; i < BUS_STOP_POSITIONS_10KM.length; i++) getBusStopAtIndex(i);
  }
  initBusStops();

  // Strict two-way divided highway traffic:
  // LEFT lane (-2.45): GOING (+1, same direction as player)
  // RIGHT lane (+2.45): ONCOMING (-1, opposite direction)
  const trafficVehicles: TrafficVehicle[] = [];
  const tKinds: Array<TrafficVehicle['kind']> = ['car', 'truck', 'bus', 'auto'];
  const tCols = ['#ef4444', '#2563eb', '#eab308', '#f8fafc', '#16a34a', '#ea580c', '#64748b'];
  const goingCount = 11;
  const oncomingCount = 11;
  for (let i = 0; i < goingCount; i++) {
    const kind = tKinds[(i * 3) % tKinds.length];
    const baseSpeed = kind === 'auto' ? 7 : kind === 'truck' ? 11 : kind === 'bus' ? 14 : 18;
    trafficVehicles.push({
      id: i,
      m: 220 + i * 860 + Math.floor(hashNum(i * 19.7) * 180),
      speed: baseSpeed,
      baseSpeed,
      isStoppedHonking: false,
      hornCd: 0,
      dir: 1,
      kind,
      color: kind === 'auto' ? '#facc15' : tCols[i % tCols.length],
      color2: '#1e293b',
      laneOffset: -2.45,
    });
  }
  for (let i = 0; i < oncomingCount; i++) {
    const kind = tKinds[(i * 2 + 1) % tKinds.length];
    const baseSpeed = kind === 'auto' ? 8 : kind === 'truck' ? 12 : kind === 'bus' ? 15 : 19;
    trafficVehicles.push({
      id: goingCount + i,
      m: 340 + i * 860 + Math.floor(hashNum((i + 15) * 23.1) * 180),
      speed: baseSpeed,
      baseSpeed,
      isStoppedHonking: false,
      hornCd: 0,
      dir: -1,
      kind,
      color: kind === 'auto' ? '#facc15' : tCols[(i + 3) % tCols.length],
      color2: '#1e293b',
      laneOffset: 2.45,
    });
  }

  // Toll plaza barrier animation + paid state + signal compliance state
  const tollBarriers: Record<number, number> = {};
  const tollPaidSet = new Set<number>();
  const signalChallanSet = new Set<number>();
  const signalStoppedSet = new Set<number>();
  const signalRewardSet = new Set<number>();
  let simTimeSec = 0;
  let reached10Km = false;
  let nextLandmarkText = '10 KM Highway Ready';

  const particles: Particle[] = [];
  const weatherDrops: WeatherDrop[] = [];
  const clouds: CloudDef[] = [];
  for (let i = 0; i < 60; i++) weatherDrops.push({ x: Math.random(), y: Math.random(), l: 8 + Math.random() * 10, s: 0.8 + Math.random() * 0.6 });
  for (let i = 0; i < 24; i++) clouds.push({ x: i * 340 + Math.random() * 180, y: 90 + Math.random() * 420, w: 90 + Math.random() * 130 });

  function showToast(m: string, tp: 'normal' | 'error' | 'success' = 'normal', dur = 2200): void {
    elToast.textContent = m;
    elToast.className = 'toast show ' + (tp !== 'normal' ? tp : '');
    if (toastTimeout !== null) window.clearTimeout(toastTimeout);
    toastTimeout = window.setTimeout(() => elToast.classList.remove('show'), dur);
  }

  function syncControlButtonVisuals(): void {
    btnLandingGear.textContent = planeState.gearDown ? 'GEAR:DN' : 'GEAR:UP';
    btnLandingGear.classList.toggle('active-green', planeState.gearDown);
    btnLandingGear.classList.toggle('active-amber', !planeState.gearDown);
    btnFlaps.textContent = `FLAP:${planeState.flapsDeg}°`;
    btnFlaps.classList.toggle('active-blue', planeState.flapsDeg > 0);
    btnSpoiler.classList.toggle('active-red', planeState.spoilerOn);
    btnAfterburner.classList.toggle('active-amber', planeState.afterburner);
    btnAutoPilot.textContent = planeState.autoPilot ? 'AP:ON' : 'AP:OFF';
    btnAutoPilot.classList.toggle('active-green', planeState.autoPilot);
    btnParkBrake.classList.toggle('active-red', parkBrake);
    btnParkBrake.classList.toggle('park-active', parkBrake);
    btnCruise.classList.toggle('active-green', cruiseOn);
    btnJake.classList.toggle('active-amber', manualJake);
    const beamLabel = beamLevel === 0 ? 'OFF' : beamLevel === 1 ? 'LOW' : 'HIGH';
    const cockpitBeam = $('btnBeam');
    const lblBeamAdv = document.getElementById('lblBeamAdv');
    if (lblBeamAdv) lblBeamAdv.textContent = beamLabel;
    cockpitBeam.classList.toggle('beam-low', beamLevel === 1);
    cockpitBeam.classList.toggle('beam-high', beamLevel === 2);
    btnSetBeam.textContent = `Beam: ${beamLabel}`;
    btnSetBeam.classList.toggle('active-blue', beamLevel > 0);
    btnSetWiper.textContent = wiperOn ? 'Wiper ON' : 'Wiper OFF';
    btnSetWiper.classList.toggle('active-blue', wiperOn);
    $('advTuneVal').textContent = sportTune ? 'SPORT' : 'ECO';
    btnSetTune.textContent = sportTune ? 'Tune: SPORT+' : 'Tune: ECO';
    btnSetTune.classList.toggle('active-red', sportTune);
    document.querySelectorAll<HTMLElement>('.btnCamViewBind').forEach((btn) => {
      btn.classList.toggle('cam-active', interiorView);
      const span = btn.querySelector('span');
      if (span) span.textContent = interiorView ? 'EXT' : 'INT';
      else btn.textContent = interiorView ? '🎥 EXT' : '🎥 INT';
    });
  }

  function disengageAutopilot(): void {
    if (!planeState.autoPilot) return;
    planeState.autoPilot = false;
    btnAutoPilot.textContent = 'AP:OFF';
    btnAutoPilot.classList.remove('active-green');
  }

  function disengageCruise(): void {
    if (!cruiseOn) return;
    cruiseOn = false;
    btnCruise.classList.remove('active-green');
  }

  function safeCapture(el: Element, pointerId: number): void {
    try {
      el.setPointerCapture(pointerId);
    } catch {
      // ignore synthetic/unsupported capture errors
    }
  }

  const cleanupFns: Array<() => void> = [];
  const on = <K extends keyof WindowEventMap>(target: Window, ev: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions) => {
    target.addEventListener(ev, fn, opts);
    cleanupFns.push(() => target.removeEventListener(ev, fn, opts));
  };
  const onDoc = <K extends keyof DocumentEventMap>(ev: K, fn: (e: DocumentEventMap[K]) => void) => {
    document.addEventListener(ev, fn);
    cleanupFns.push(() => document.removeEventListener(ev, fn));
  };
  const onEl = <K extends keyof HTMLElementEventMap>(el: HTMLElement, ev: K, fn: (e: HTMLElementEventMap[K]) => void, opts?: AddEventListenerOptions) => {
    el.addEventListener(ev, fn, opts);
    cleanupFns.push(() => el.removeEventListener(ev, fn, opts));
  };

  on(window, 'resize', updateAutoLandscape);
  updateAutoLandscape();

  // Loader
  let loadVal = 0;
  const loadInt = window.setInterval(() => {
    loadVal += 8 + Math.random() * 6;
    if (loadVal >= 100) {
      loadVal = 100;
      loaderFinished = true;
      window.clearInterval(loadInt);
      loaderPct.textContent = 'Select Game Mode';
      modeChoiceRow.style.display = 'flex';
      reportLoadingProgress(100);
      sendGameReady();
    } else {
      loaderPct.textContent = `Loading ${Math.floor(loadVal)}%`;
      reportLoadingProgress(loadVal);
    }
    loaderBar.style.width = `${loadVal}%`;
  }, 36);

  function enterGameWithMode(m: PlayMode): void {
    audio.init(currentVeh);
    setPlayMode(m);
    loaderScreen.classList.add('hidden');
    sendGameplayStart();
    tryNativeLandscape().catch(() => {});
    if (hasSavedProgress) {
      showToast(`Saved progress loaded! Rs ${Math.round(playerCash)} • Best ${bestSpeedKmh} km/h`, 'success', 2400);
    }
    if (loaderFadeTimeout !== null) window.clearTimeout(loaderFadeTimeout);
    loaderFadeTimeout = window.setTimeout(() => {
      if (!disposed) {
        loaderScreen.style.display = 'none';
        updateAutoLandscape();
      }
    }, 360);
  }

  $('btnStartFree').onclick = () => enterGameWithMode('free');
  $('btnStartMission').onclick = () => enterGameWithMode('mission');

  function updateRangeLabels(): void {
    const is10 = currentVeh.gears === 10;
    btnRange.classList.toggle('show', is10);
    btnRange.textContent = truckRange === 'lo' ? 'LO 1-5' : 'HI 6-10';
    btnRange.classList.toggle('hi', truckRange === 'hi');
    $('shifterTitle').textContent = is10 ? '10-Gear (Clutch+Range)' : 'H-Gear (Clutch)';
    const off = is10 && truckRange === 'hi' ? 5 : 0;
    document.querySelectorAll<HTMLElement>('.h-gear-label').forEach((l) => {
      const s = Number(l.dataset.slot);
      l.textContent = s >= 1 && s <= 5 ? String(s + off) : s === 0 ? 'N' : 'R';
    });
    updateShifterVisuals(gameState.gear);
  }

  function applyControlPanelUI(): void {
    const isP = currentVeh.cat === 'plane';
    document.body.classList.toggle('is-plane', isP);
    $('pedalPlaneBrake').style.display = isP ? 'flex' : 'none';
    $('pedalThrottle').style.display = isP ? 'flex' : 'none';
    $('cockpitPanel').classList.toggle('adv-theme', (!isP && controlPanelMode === 'advance') || isP);
    $('shifterBox').classList.toggle('adv-shifter', controlPanelMode === 'advance');
    $('btnCtrlSimple').style.background = controlPanelMode === 'simple' ? '#0284c7' : '#fff';
    $('btnCtrlSimple').style.color = controlPanelMode === 'simple' ? '#fff' : '#0f172a';
    $('btnCtrlAdvance').style.background = controlPanelMode === 'advance' ? '#0284c7' : '#fff';
    $('btnCtrlAdvance').style.color = controlPanelMode === 'advance' ? '#fff' : '#0f172a';
    $('ctrlPanelDesc').textContent =
      controlPanelMode === 'simple'
        ? 'Simple: Classic pedals, speedometer & H-gear shifter.'
        : 'Advance: Pro Cockpit with P-BRK, Cruise, Jake, Beam, Hazard, Sport Tune & Wipers.';
    updateRangeLabels();
  }

  $('btnCtrlSimple').onclick = () => {
    controlPanelMode = 'simple';
    applyControlPanelUI();
    saveProgress();
    showToast('Simple Control Panel Active', 'normal', 1300);
  };
  $('btnCtrlAdvance').onclick = () => {
    controlPanelMode = 'advance';
    applyControlPanelUI();
    saveProgress();
    showToast('Advance Pro Cockpit Active!', 'success', 1500);
  };

  function renderMissionList(): void {
    const ml = $('missionList');
    ml.innerHTML = '';
    if (playMode !== 'mission' || currentVeh.cat === 'car') return;
    if (currentVeh.cat === 'bus') {
      for (let i = 0; i < BUS_STOP_POSITIONS_10KM.length; i++) {
        const st = getBusStopAtIndex(i);
        const d = document.createElement('div');
        d.className = 'm-item active';
        d.textContent = `Stop ${i + 1}: ${st.name} (${(st.m / 1000).toFixed(2)}km | ${st.waiting.length} Waiting)`;
        ml.appendChild(d);
      }
      return;
    }
    const cat = currentVeh.cat;
    getCategoryMissions(cat).forEach((m, i) => {
      const d = document.createElement('div');
      d.className = 'm-item' + (selectedMissionIdx[cat] === i ? ' active' : '');
      d.textContent = `${i + 1}. ${m.title} (Rs ${m.reward})`;
      d.onclick = () => {
        selectedMissionIdx[cat] = i;
        interiorView = true;
        syncControlButtonVisuals();
        refreshMissionForVehicle();
        showToast(`Mission #${i + 1} started (Interior View ON)!`, 'success', 1500);
      };
      ml.appendChild(d);
    });
  }

  function refreshMissionForVehicle(): void {
    elBusAlert.classList.remove('show');
    const isP = currentVeh.cat === 'plane';
    if (playMode === 'free') {
      activeMission = null;
      elMissionText.textContent =
        isP ? 'Free Flight — Endless Sky & Airports' : '10 KM NH-48 Highway • Stops, Pumps, Toll & Signals';
      $('modalMissionDesc').textContent = isP ? 'Free Flight: Endless sky & airports.' : 'Free Ride: Full 10 KM highway with traffic & signals.';
      elMissionDist.style.display = 'inline';
      renderMissionList();
      return;
    }
    const cat = currentVeh.cat;
    if (cat === 'car') {
      activeMission = null;
      elMissionDist.style.display = 'inline';
      elMissionText.textContent = 'Cars: 10 KM Realistic Highway Drive';
      $('modalMissionDesc').textContent = 'Cars have no missions. Select Truck, Bus, Tractor, Bike, or Plane for missions!';
      renderMissionList();
      return;
    }
    elMissionDist.style.display = 'inline';
    if (cat === 'bus') {
      activeMission = { type: 'bus_loop', visual: 'bus_pax', title: '10 KM Bus Sawari Loop (16 Stops)', startM: gameState.distance };
      elMissionText.textContent = `10 KM Bus Route | Onboard: ${busPassengers.length} Sawari`;
      $('modalMissionDesc').textContent = 'Stop at all 16 Bus Stops across the 10 KM highway! Passengers board & pay fares.';
      renderMissionList();
      return;
    }
    const list = getCategoryMissions(cat);
    const idx = (selectedMissionIdx[cat] || 0) % list.length;
    const tpl = list[idx];
    let targetM = isP ? Math.max(gameState.distance + 1200, tpl.dist) : clamp(Math.max(gameState.distance + 380, tpl.dist), 400, MAP_LEN_M - 120);
    if (cat === 'plane') {
      const kA = Math.max(1, Math.ceil((gameState.distance + 1200) / AIRPORT_INTERVAL));
      targetM = kA * AIRPORT_INTERVAL + 150;
    }
    activeMission = {
      type: cat === 'plane' ? 'flight' : 'delivery',
      title: tpl.title,
      visual: tpl.visual || 'crates',
      startM: gameState.distance,
      targetM,
      reward: tpl.reward,
      needsStop: cat === 'truck' || cat === 'tractor' || cat === 'plane',
      waitTimer: 0,
    };
    if (tpl.cargo && tpl.cargo > 0 && (cat === 'truck' || cat === 'tractor')) {
      cargoTons = tpl.cargo;
      weightSlider.value = String(cargoTons);
      weightLabel.textContent = `${cargoTons} Ton`;
    }
    elMissionText.textContent = `M${idx + 1}: ${tpl.title} (Rs ${tpl.reward})`;
    $('modalMissionDesc').textContent = `Active: ${tpl.title} — Reward: Rs ${tpl.reward}`;
    renderMissionList();
  }

  function setPlayMode(m: PlayMode): void {
    playMode = m;
    // Automatically show realistic interior cabin view when entering Mission Mode!
    if (m === 'mission') {
      interiorView = true;
    }
    $('btnModeFree').style.background = m === 'free' ? '#0284c7' : '#fff';
    $('btnModeFree').style.color = m === 'free' ? '#fff' : '#0f172a';
    $('btnModeMission').style.background = m === 'mission' ? '#16a34a' : '#fff';
    $('btnModeMission').style.color = m === 'mission' ? '#fff' : '#0f172a';
    syncControlButtonVisuals();
    refreshMissionForVehicle();
  }

  $('btnModeFree').onclick = () => {
    setPlayMode('free');
    showToast('Free Ride: 10 KM Highway Ready', 'normal', 1500);
  };
  $('btnModeMission').onclick = () => {
    setPlayMode('mission');
    showToast('Mission Mode Active — Interior Cabin ON!', 'success', 1600);
  };

  // Camera drag & pinch zoom
  const camPointers = new Map<number, { x: number; y: number }>();
  let lastPinchDist: number | null = null;
  let lastTapTime = 0;

  onEl(canvas, 'pointerdown', (e) => {
    audio.init(currentVeh);
    safeCapture(canvas, e.pointerId);
    const pt = toStageXY(e.clientX, e.clientY);
    camPointers.set(e.pointerId, pt);
    if (camPointers.size === 1) {
      const n = Date.now();
      if (n - lastTapTime < 280) {
        camPanX = 0;
        camZoomVal = currentVeh.cat === 'plane' ? 0.72 : 0.86;
        showToast('Camera reset', 'normal', 900);
      }
      lastTapTime = n;
    }
    if (camPointers.size === 2) {
      const p = Array.from(camPointers.values());
      lastPinchDist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
    }
  });
  onEl(canvas, 'pointermove', (e) => {
    const pv = camPointers.get(e.pointerId);
    if (!pv) return;
    const pt = toStageXY(e.clientX, e.clientY);
    const dx = pt.x - pv.x;
    camPointers.set(e.pointerId, pt);
    if (camPointers.size === 1) {
      camPanX = clamp(camPanX + dx, -280, 240);
    } else if (camPointers.size === 2) {
      const p = Array.from(camPointers.values());
      const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      if (lastPinchDist) camZoomVal = clamp(camZoomVal * (d / lastPinchDist), 0.38, 1.35);
      lastPinchDist = d;
    }
  });
  const endCam = (e: PointerEvent) => {
    camPointers.delete(e.pointerId);
    if (camPointers.size < 2) lastPinchDist = null;
  };
  onEl(canvas, 'pointerup', endCam);
  onEl(canvas, 'pointercancel', endCam);
  onEl(
    canvas,
    'wheel',
    (e) => {
      e.preventDefault();
      camZoomVal = clamp(camZoomVal - e.deltaY * 0.0008, 0.38, 1.35);
    },
    { passive: false }
  );

  // Pedals
  type PedalFn = (v: number) => void;
  const activeTouches = new Map<number, PedalFn>();
  const keyState: Record<string, boolean> = {};

  const setClutch: PedalFn = (v) => {
    gameState.clutch = v;
  };
  const setBrake: PedalFn = (v) => {
    gameState.brake = v;
    if (v > 0.05) disengageCruise();
  };
  const setGas: PedalFn = (v) => {
    gameState.gas = v;
  };
  const setThrottle: PedalFn = (v) => {
    planeState.throttle = v;
  };
  const setPlaneBrake: PedalFn = (v) => {
    planeState.airBrakeInput = v;
  };

  function setupPedal(el: HTMLElement, fn: PedalFn): void {
    const setT = (cx: number, cy: number) => {
      const r = getStageRect(el);
      const pt = toStageXY(cx, cy);
      fn(clamp((r.bottom - pt.y) / r.height, 0, 1));
    };
    onEl(el, 'pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      audio.init(currentVeh);
      safeCapture(el, e.pointerId);
      activeTouches.set(e.pointerId, fn);
      setT(e.clientX, e.clientY);
    });
    onEl(el, 'pointermove', (e) => {
      if (activeTouches.get(e.pointerId) === fn) setT(e.clientX, e.clientY);
    });
    const rel = (e: PointerEvent) => {
      if (activeTouches.get(e.pointerId) === fn) {
        activeTouches.delete(e.pointerId);
        if (fn !== setThrottle) fn(0);
      }
    };
    onEl(el, 'pointerup', rel);
    onEl(el, 'pointercancel', rel);
  }

  setupPedal($('pedalClutch'), setClutch);
  setupPedal($('pedalBrake'), setBrake);
  setupPedal($('pedalGas'), setGas);
  setupPedal($('pedalThrottle'), setThrottle);
  setupPedal($('pedalPlaneBrake'), setPlaneBrake);

  // Realistic 3D Draggable Steering Wheel (supports both horizontal thumb drag AND circular rotation)
  const applyWheelPointer = (clientX: number, clientY: number) => {
    const r = getStageRect(steerWheelArea);
    const p = toStageXY(clientX, clientY);
    const cx = r.left + r.width * 0.5;
    const cy = r.top + r.height * 0.5;
    const horiz = clamp((p.x - wheelStartX) / Math.max(32, r.width * 0.38), -1, 1);
    const curAng = Math.atan2(p.y - cy, p.x - cx);
    let dAng = curAng - wheelStartAng;
    while (dAng > Math.PI) dAng -= Math.PI * 2;
    while (dAng < -Math.PI) dAng += Math.PI * 2;
    const circ = clamp(dAng / 1.4, -1, 1);
    const distFromCenter = Math.hypot(p.x - cx, p.y - cy);
    // Blend smoothly: near center prefer horizontal drag; on rim prefer whichever has stronger feel
    wheelInput = distFromCenter < r.width * 0.2 ? horiz : Math.abs(circ) >= Math.abs(horiz) ? circ : horiz;
    if (Math.abs(wheelInput) < 0.05) wheelInput = 0;
    steerWheelDisc.style.setProperty('--wheel-rot', `${(wheelInput * 125).toFixed(1)}deg`);
    steerWheelArea.setAttribute('aria-valuenow', String(Math.round(wheelInput * 100)));
  };
  onEl(steerWheelArea, 'pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    audio.init(currentVeh);
    safeCapture(steerWheelArea, e.pointerId);
    const r = getStageRect(steerWheelArea);
    const p = toStageXY(e.clientX, e.clientY);
    wheelPointerId = e.pointerId;
    wheelStartX = p.x;
    wheelStartAng = Math.atan2(p.y - (r.top + r.height * 0.5), p.x - (r.left + r.width * 0.5));
    wheelInput = 0;
    steerWheelBox.classList.add('dragging');
  });
  onEl(steerWheelArea, 'pointermove', (e) => {
    if (wheelPointerId !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    applyWheelPointer(e.clientX, e.clientY);
  });
  const releaseWheel = (e?: PointerEvent) => {
    if (e && wheelPointerId !== null && e.pointerId !== wheelPointerId) return;
    wheelPointerId = null;
    wheelInput = 0;
    steerWheelBox.classList.remove('dragging');
    steerWheelDisc.style.setProperty('--wheel-rot', '0deg');
    steerWheelArea.setAttribute('aria-valuenow', '0');
  };
  onEl(steerWheelArea, 'pointerup', releaseWheel);
  onEl(steerWheelArea, 'pointercancel', releaseWheel);
  onEl(steerWheelArea, 'lostpointercapture', () => releaseWheel());

  // 3D Flight Control Stick Handle (proportional drag + spring return)
  let stickPointerId: number | null = null;
  function updateFlightStickVisual(inputVal: number, pitchDegVal: number): void {
    const v = clamp(inputVal, -1, 1);
    const maxPx = Math.max(26, (flightStickHousing.clientHeight || 150) * 0.3);
    const offsetY = -v * maxPx; // UP (+1) moves handle upward (-Y); DOWN (-1) moves downward (+Y)
    const tiltDeg = v * 28;
    const shaftScale = 0.25 + Math.abs(v) * 0.85;
    flightYokeBox.style.setProperty('--stick-y', `${offsetY.toFixed(1)}px`);
    flightYokeBox.style.setProperty('--stick-tilt', `${tiltDeg.toFixed(1)}deg`);
    flightYokeBox.style.setProperty('--shaft-scale', shaftScale.toFixed(2));
    flightYokeBox.classList.toggle('climbing', v > 0.12);
    flightYokeBox.classList.toggle('diving', v < -0.12);
    flightStickHousing.setAttribute('aria-valuenow', String(Math.round(v * 100)));
    const pRound = Math.round(pitchDegVal);
    stickPitchPill.textContent = `${pRound > 0 ? '+' : ''}${pRound}°`;
  }

  function applyStickPointer(clientX: number, clientY: number): void {
    const r = getStageRect(flightStickHousing);
    const p = toStageXY(clientX, clientY);
    const centerY = r.top + r.height * 0.5;
    const halfSpan = Math.max(30, r.height * 0.38);
    let raw = clamp((centerY - p.y) / halfSpan, -1, 1); // drag UP -> +1 climb, drag DOWN -> -1 dive
    if (Math.abs(raw) < 0.08) raw = 0;
    planeState.pitchInput = raw;
    updateFlightStickVisual(raw, planeState.pitchDeg);
  }

  onEl(flightStickHousing, 'pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    audio.init(currentVeh);
    safeCapture(flightStickHousing, e.pointerId);
    stickPointerId = e.pointerId;
    flightYokeBox.classList.add('dragging');
    applyStickPointer(e.clientX, e.clientY);
  });
  onEl(flightStickHousing, 'pointermove', (e) => {
    if (stickPointerId !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    applyStickPointer(e.clientX, e.clientY);
  });
  const releaseStick = (e?: PointerEvent) => {
    if (e && stickPointerId !== null && e.pointerId !== stickPointerId) return;
    stickPointerId = null;
    planeState.pitchInput = 0;
    flightYokeBox.classList.remove('dragging');
    updateFlightStickVisual(0, planeState.pitchDeg);
  };
  onEl(flightStickHousing, 'pointerup', releaseStick);
  onEl(flightStickHousing, 'pointercancel', releaseStick);
  onEl(flightStickHousing, 'lostpointercapture', () => releaseStick());

  btnLandingGear.onclick = () => {
    planeState.gearDown = !planeState.gearDown;
    audio.playGearServo();
    syncControlButtonVisuals();
    showToast(planeState.gearDown ? 'Landing Gear Extended' : 'Landing Gear Retracted', 'normal', 1100);
  };
  btnFlaps.onclick = () => {
    planeState.flapsDeg = planeState.flapsDeg === 0 ? 15 : planeState.flapsDeg === 15 ? 30 : 0;
    audio.playGearServo();
    syncControlButtonVisuals();
    showToast(`Flaps ${planeState.flapsDeg}°`, 'normal', 1000);
  };
  btnSpoiler.onclick = () => {
    planeState.spoilerOn = !planeState.spoilerOn;
    syncControlButtonVisuals();
    showToast(planeState.spoilerOn ? 'Airbrakes Deployed' : 'Airbrakes Retracted', 'normal', 1000);
  };
  btnAfterburner.onclick = () => {
    planeState.afterburner = !planeState.afterburner;
    syncControlButtonVisuals();
    showToast(planeState.afterburner ? 'Boost / Afterburner ON!' : 'Boost OFF', 'normal', 1000);
  };
  btnAutoPilot.onclick = () => {
    if (planeState.altitude < 5) {
      showToast('Climb > 20ft to engage Autopilot', 'error', 1200);
      return;
    }
    planeState.autoPilot = !planeState.autoPilot;
    planeState.apAlt = planeState.altitude;
    syncControlButtonVisuals();
    showToast(planeState.autoPilot ? `Autopilot holding ${Math.round(planeState.apAlt * 3.28)} ft` : 'Autopilot OFF', 'normal', 1200);
  };
  $('btnAutoLevel').onclick = () => {
    planeState.pitchDeg = 0;
    showToast('Pitch Leveled', 'normal', 900);
  };

  btnParkBrake.onclick = () => {
    parkBrake = !parkBrake;
    if (parkBrake) disengageCruise();
    syncControlButtonVisuals();
    audio.playAirBrakeHiss(currentVeh.cat);
    showToast(parkBrake ? 'Parking Brake LOCKED' : 'Parking Brake Released', 'normal', 1100);
  };
  btnCruise.onclick = () => {
    if (!gameState.engineRunning || Math.abs(gameState.speed) < 5) {
      showToast('Drive > 18 km/h for Cruise', 'error', 1200);
      return;
    }
    cruiseOn = !cruiseOn;
    if (cruiseOn) cruiseTargetSpd = gameState.speed;
    syncControlButtonVisuals();
    showToast(cruiseOn ? `Cruise: ${Math.round(cruiseTargetSpd * 3.6)} km/h` : 'Cruise OFF', 'normal', 1100);
  };
  btnJake.onclick = () => {
    manualJake = !manualJake;
    syncControlButtonVisuals();
    showToast(manualJake ? 'Jake Engine Brake ON' : 'Jake OFF', 'normal', 1000);
  };
  const toggleBeam = () => {
    beamLevel = (beamLevel + 1) % 3;
    syncControlButtonVisuals();
    saveProgress();
  };
  const toggleTune = () => {
    sportTune = !sportTune;
    syncControlButtonVisuals();
    saveProgress();
    showToast(sportTune ? 'Sport Tune: +15% Power & Pops!' : 'Eco Mode', 'normal', 1100);
  };
  const toggleWiper = () => {
    wiperOn = !wiperOn;
    syncControlButtonVisuals();
  };
  $('btnBeam').onclick = toggleBeam;
  btnSetBeam.onclick = toggleBeam;
  $('btnHazard').onclick = (e) => {
    hazardOn = !hazardOn;
    (e.currentTarget as HTMLButtonElement).classList.toggle('active-amber', hazardOn);
  };
  btnSetTune.onclick = toggleTune;
  btnSetWiper.onclick = toggleWiper;
  document.querySelectorAll<HTMLElement>('.btnCamViewBind').forEach((btn) => {
    btn.onclick = () => {
      interiorView = !interiorView;
      syncControlButtonVisuals();
      vibrateSafe(10);
      showToast(interiorView ? 'Interior Camera ON' : 'Exterior Camera ON', 'normal', 1100);
    };
  });

  function startHorn(): void {
    if (!audio.soundEnabled) return;
    document.querySelectorAll('.btnHornBind').forEach((b) => b.classList.add('honking'));
    audio.startHorn(currentVeh);
  }
  function stopHorn(): void {
    document.querySelectorAll('.btnHornBind').forEach((b) => b.classList.remove('honking'));
    hornPointerId = null;
    audio.stopHorn();
  }

  document.querySelectorAll<HTMLElement>('.btnHornBind').forEach((b) => {
    onEl(b, 'pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      safeCapture(b, e.pointerId);
      hornPointerId = e.pointerId;
      startHorn();
    });
    const r = (e: PointerEvent) => {
      if (hornPointerId === null || e.pointerId === hornPointerId) stopHorn();
    };
    onEl(b, 'pointerup', r);
    onEl(b, 'pointercancel', r);
    onEl(b, 'lostpointercapture', stopHorn);
  });

  function clearAllInputs(): void {
    activeTouches.clear();
    Object.keys(keyState).forEach((k) => {
      keyState[k] = false;
    });
    camPointers.clear();
    lastPinchDist = null;
    shiftingTouchId = null;
    stickPointerId = null;
    wheelPointerId = null;
    wheelInput = 0;
    steerWheelBox.classList.remove('dragging');
    steerWheelDisc.style.setProperty('--wheel-rot', '0deg');
    steerWheelArea.setAttribute('aria-valuenow', '0');
    steerInput = 0;
    planeState.pitchInput = 0;
    planeState.airBrakeInput = 0;
    flightYokeBox.classList.remove('dragging', 'climbing', 'diving');
    updateFlightStickVisual(0, planeState.pitchDeg);
    gameState.clutch = 0;
    gameState.brake = 0;
    gameState.gas = 0;
    stopHorn();
  }
  on(window, 'blur', clearAllInputs);
  on(window, 'beforeunload', saveProgress);
  onDoc('visibilitychange', () => {
    if (document.hidden) {
      clearAllInputs();
      saveProgress();
    }
  });

  document.querySelectorAll<HTMLElement>('.btnDriveBind').forEach((b) => {
    b.onclick = () => {
      driveMode = driveMode === '4x2' ? '4x4' : '4x2';
      document.querySelectorAll<HTMLElement>('.btnDriveBind').forEach((x) => {
        x.textContent = driveMode;
        x.classList.toggle('is4x4', driveMode === '4x4');
      });
      vibrateSafe(10);
      saveProgress();
      showToast(driveMode === '4x4' ? '4x4 Engaged' : '4x2 Mode', 'normal', 1200);
    };
  });

  document.querySelectorAll<HTMLElement>('.btnWeatherBind').forEach((b) => {
    b.onclick = () => {
      weatherMode = weatherMode === 'day' ? 'rain' : weatherMode === 'rain' ? 'night' : 'day';
      const l = weatherMode === 'day' ? 'Day' : weatherMode === 'rain' ? 'Rain' : 'Night';
      document.querySelectorAll<HTMLElement>('.btnWeatherBind').forEach((x) => {
        x.textContent = l;
        x.classList.toggle('rain-on', weatherMode === 'rain');
        x.classList.toggle('night-on', weatherMode === 'night');
      });
      saveProgress();
      showToast(`Weather: ${l}`, 'normal', 1200);
    };
  });

  document.querySelectorAll<HTMLElement>('.btnSoundBind').forEach((b) => {
    b.onclick = () => {
      audio.init(currentVeh);
      audio.soundEnabled = !audio.soundEnabled;
      if (!audio.soundEnabled) stopHorn();
      document.querySelectorAll<HTMLElement>('.btnSoundBind').forEach((x) => {
        x.textContent = audio.soundEnabled ? 'Sound ON' : 'Sound OFF';
      });
      saveProgress();
    };
  });

  // Safe double-tap Reset Progress button (no window.confirm)
  btnResetProgress.onclick = () => {
    if (!btnResetProgress.classList.contains('armed')) {
      btnResetProgress.classList.add('armed');
      btnResetProgress.textContent = 'Tap Again to Reset';
      if (resetArmedTimer !== null) window.clearTimeout(resetArmedTimer);
      resetArmedTimer = window.setTimeout(() => {
        btnResetProgress.classList.remove('armed');
        btnResetProgress.textContent = 'Reset Progress';
      }, 3200);
      return;
    }
    if (resetArmedTimer !== null) window.clearTimeout(resetArmedTimer);
    btnResetProgress.classList.remove('armed');
    btnResetProgress.textContent = 'Reset Progress';
    playerCash = 0;
    bestSpeedKmh = 0;
    totalDistanceM = 0;
    missionsCompleted = 0;
    selectedMissionIdx.truck = 0;
    selectedMissionIdx.tractor = 0;
    selectedMissionIdx.bike = 0;
    selectedMissionIdx.plane = 0;
    try {
      window.localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    updateProgressStatsUI();
    showToast('Saved progress cleared!', 'normal', 1800);
  };

  // Shifter
  const gearToSlot = (g: number): string => (g <= 0 ? String(g) : String(((g - 1) % 5) + 1));
  function updateShifterVisuals(g: number, cx: number | null = null, cy: number | null = null): void {
    const sl = gearToSlot(g);
    const p = SLOT_POS[sl] || SLOT_POS['0'];
    const kx = cx !== null ? cx : p.x;
    const ky = cy !== null ? cy : p.y;
    const lbl = g === 0 ? 'N' : g === -1 ? 'R' : String(g);
    hKnob.style.left = kx + '%';
    hKnob.style.top = ky + '%';
    hKnob.textContent = lbl;
    hKnob.classList.toggle('is-hi', g >= 6);
    hKnob.classList.toggle('is-rev', g === -1);

    // Drive angled 3D chrome steel shift shaft from center boot (50%,50%) to knob
    const gw = hGate.clientWidth || 180;
    const gh = hGate.clientHeight || 150;
    const dx = ((kx - 50) / 100) * gw;
    const dy = ((ky - 50) / 100) * gh;
    const len = Math.hypot(dx, dy);
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    hShaft.style.setProperty('--shaft-len', `${len.toFixed(1)}px`);
    hShaft.style.setProperty('--shaft-ang', `${ang.toFixed(1)}deg`);

    document.querySelectorAll<HTMLElement>('.h-gear-label').forEach((l) => {
      const s = Number(l.dataset.slot);
      l.classList.toggle('active', (g === 0 && s === 0) || (g === -1 && s === -1) || (g >= 1 && s === Number(sl)));
    });
    elGear.textContent = lbl;
    $('advGearVal').textContent = lbl;
  }

  function shiftGear(tg: number, cx: number | null = null, cy: number | null = null): boolean {
    audio.init(currentVeh);
    if (tg === gameState.gear) {
      if (cx !== null) updateShifterVisuals(tg, cx, cy);
      return true;
    }
    if (tg !== 0 && gameState.clutch < 0.45) {
      audio.playGrind();
      vibrateSafe(18);
      showToast('Hold Clutch to shift gear!', 'error', 1300);
      return false;
    }
    if (tg > 5) truckRange = 'hi';
    else if (tg >= 1 && tg <= 5 && currentVeh.gears === 10) truckRange = 'lo';
    gameState.gear = tg;
    updateRangeLabels();
    if (cx !== null) updateShifterVisuals(tg, cx, cy);
    audio.playGearShiftClunk(currentVeh.cat);
    vibrateSafe(10);
    return true;
  }

  btnRange.onclick = () => {
    if (currentVeh.gears !== 10) return;
    truckRange = truckRange === 'lo' ? 'hi' : 'lo';
    if (gameState.gear >= 1 && gameState.gear <= 10 && gameState.clutch >= 0.45) {
      const sl = ((gameState.gear - 1) % 5) + 1;
      gameState.gear = truckRange === 'hi' ? sl + 5 : sl;
      audio.playGearShiftClunk('truck');
    }
    updateRangeLabels();
    showToast(truckRange === 'hi' ? 'High Range (Gears 6-10)' : 'Low Range (Gears 1-5)', 'normal', 1100);
  };

  function handleGatePointer(cx: number, cy: number): void {
    const r = getStageRect(hGate);
    const pt = toStageXY(cx, cy);
    const px = clamp(((pt.x - r.left) / r.width) * 100, 15, 85);
    const py = clamp(((pt.y - r.top) / r.height) * 100, 15, 85);
    if (py >= 32 && py <= 68) {
      shiftGear(0, px, 50);
      return;
    }
    const baseS = px < 35 ? (py < 50 ? 1 : 2) : px < 65 ? (py < 50 ? 3 : 4) : py < 50 ? 5 : -1;
    const tg = baseS >= 1 && currentVeh.gears === 10 && truckRange === 'hi' ? baseS + 5 : baseS;
    if (!shiftGear(tg)) shiftGear(0, px, 50);
  }

  onEl(hGate, 'pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    audio.init(currentVeh);
    safeCapture(hGate, e.pointerId);
    shiftingTouchId = e.pointerId;
    handleGatePointer(e.clientX, e.clientY);
  });
  onEl(hGate, 'pointermove', (e) => {
    if (shiftingTouchId === e.pointerId) handleGatePointer(e.clientX, e.clientY);
  });
  const endGate = (e: PointerEvent) => {
    if (shiftingTouchId === e.pointerId) {
      shiftingTouchId = null;
      if (gameState.gear === 0) updateShifterVisuals(0, 50, 50);
    }
  };
  onEl(hGate, 'pointerup', endGate);
  onEl(hGate, 'pointercancel', endGate);

  on(window, 'keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright') e.preventDefault();
    audio.init(currentVeh);
    keyState[k] = true;
    if (currentVeh.cat === 'plane') {
      if (k === 'g' && !e.repeat) btnLandingGear.click();
      if (k === 'f' && !e.repeat) btnFlaps.click();
      if (k === 'b' && !e.repeat) btnSpoiler.click();
    } else if (!e.repeat) {
      const off = currentVeh.gears === 10 && truckRange === 'hi' ? 5 : 0;
      if (k >= '1' && k <= '5') shiftGear(Number(k) + off);
      if (k >= '6' && k <= '9' && currentVeh.gears === 10) shiftGear(Number(k));
      if (k === 'q' && currentVeh.gears === 10) btnRange.click();
      if (k === '0' || k === 'n') shiftGear(0, 50, 50);
      if (k === 'r') shiftGear(-1);
    }
    if (k === 'h' && !e.repeat) startHorn();
    if (k === 'enter' && !e.repeat) toggleIgnition();
  });
  on(window, 'keyup', (e) => {
    const k = e.key.toLowerCase();
    keyState[k] = false;
    if (k === 'h') stopHorn();
  });

  function cancelStarter(): void {
    audio.cancelStarter();
    gameState.starting = false;
  }

  function toggleIgnition(): void {
    audio.init(currentVeh);
    if (gameState.engineDamaged) {
      showToast('Damaged! Tap Repair', 'error', 2000);
      return;
    }
    if (playerFuel <= 0) {
      showToast('Out of fuel! Tap Refuel', 'error', 2000);
      return;
    }
    if (gameState.starting) return;
    if (gameState.engineRunning) {
      cancelStarter();
      gameState.engineRunning = false;
      gameState.rpm = 0;
      disengageCruise();
      disengageAutopilot();
      showToast('Engine stopped', 'normal', 1000);
      return;
    }
    if (currentVeh.cat !== 'plane' && gameState.gear !== 0 && gameState.clutch < 0.45) {
      showToast('Shift to Neutral or hold Clutch to start', 'error', 1700);
      return;
    }
    gameState.starting = true;
    audio.playStarterCrank(currentVeh, () => {
      if (disposed) return;
      gameState.starting = false;
      gameState.engineRunning = true;
      gameState.rpm = Math.min(currentVeh.maxRpm * 0.9, currentVeh.idleRpm + 380);
      gameState.stallTimer = 0;
      showToast(currentVeh.cat === 'plane' ? 'Aircraft Engine Running! Raise Throttle' : 'Engine started', 'success', 1200);
    });
  }

  document.querySelectorAll<HTMLElement>('.btnStartBind').forEach((b) => {
    onEl(b, 'click', toggleIgnition);
  });

  btnRepair.onclick = () => {
    const wasDamaged = gameState.engineDamaged || vehHealth <= 0;
    audio.init(currentVeh);
    cancelStarter();
    gameState.engineDamaged = false;
    gameState.engineRunning = false;
    gameState.rpm = 0;
    gameState.gear = 0;
    gameState.speed = 0;
    gameState.tireSlip = 0;
    gameState.verticalOffset = 0;
    gameState.verticalVel = 0;
    gameState.suspensionOffset = 0;
    gameState.suspensionVel = 0;
    gameState.dynPitch = 0;
    gameState.pitchVel = 0;
    disengageCruise();

    if (currentVeh.cat === 'plane') {
      // Move plane to the nearest airport runway so it never spawns underground inside a hill
      if (!isAirportZone(gameState.distance, true)) {
        const k = Math.max(0, Math.floor(gameState.distance / AIRPORT_INTERVAL));
        gameState.distance = k === 0 ? 60 : k * AIRPORT_INTERVAL - 340;
      }
      planeState = {
        altitude: 0,
        vSpeed: 0,
        pitchDeg: 0,
        pitchInput: 0,
        throttle: 0,
        gearDown: true,
        flapsDeg: 0,
        spoilerOn: false,
        afterburner: false,
        autoPilot: false,
        apAlt: 0,
        airBrakeInput: 0,
        stallWarnCd: 0,
      };
      smoothCamH = 0;
    }

    syncControlButtonVisuals();
    updateRangeLabels();
    vehHealth = 100;
    crashCd = 0;
    updateHealthBadge();
    btnRepair.classList.remove('show');
    showToast('Repaired to 100%! Tap START', 'success', 1800);
    if (wasDamaged) {
      showFriendlyInterstitial('engine_blown');
    }
    if (loaderScreen.classList.contains('hidden')) {
      sendGameplayStart();
    }
  };

  const applyFreeRefuel = (msg: string) => {
    playerFuel = 100;
    btnRefuel.classList.remove('show');
    audio.playSuccessChime();
    showToast(msg, 'success', 1500);
  };

  btnRefuel.onclick = () => {
    audio.init(currentVeh);
    // Opt-in rewarded ad when supported; instant free fallback when unavailable/failed
    showRewardedAd(
      'free_refuel',
      () => applyFreeRefuel('Rewarded Refuel: 100%!'),
      () => applyFreeRefuel('Refueled to 100%!')
    );
  };

  function selectNewVehicle(v: VehicleDef): void {
    cancelStarter();
    currentVeh = v;
    audio.applyVehicleShape(v);
    gameState.engineDamaged = false;
    gameState.engineRunning = false;
    gameState.rpm = 0;
    gameState.speed = 0;
    gameState.distance = v.cat === 'plane' ? 60 : 0;
    gameState.stallTimer = 0;
    gameState.pitchAngle = 0;
    gameState.tireSlip = 0;
    gameState.suspensionOffset = 0;
    gameState.suspensionVel = 0;
    gameState.verticalOffset = 0;
    gameState.verticalVel = 0;
    gameState.pitchVel = 0;
    gameState.dynPitch = 0;
    gameState.prevFrontBump = 0;
    gameState.prevRearBump = 0;
    gameState.camShake = 0;
    truckRange = 'lo';
    parkBrake = false;
    cruiseOn = false;
    manualJake = false;
    planeState = {
      altitude: 0,
      vSpeed: 0,
      pitchDeg: 0,
      pitchInput: 0,
      throttle: 0,
      gearDown: true,
      flapsDeg: 0,
      spoilerOn: false,
      afterburner: false,
      autoPilot: false,
      apAlt: 0,
      airBrakeInput: 0,
      stallWarnCd: 0,
    };
    smoothCamH = 0;
    playerFuel = 100;
    vehHealth = 100;
    playerLaneX = -2.45;
    prevLaneSide = -1;
    steerInput = 0;
    steerAngle = 0;
    crashCd = 0;
    lastDistForTotal = gameState.distance;
    particles.length = 0;
    gameState.gear = 0;
    updateHealthBadge();
    btnRepair.classList.remove('show');
    btnRefuel.classList.remove('show');
    $('vehTitle').textContent = currentVeh.name;
    if (v.defaultTrailer) {
      trailerType = v.defaultTrailer;
      document.querySelectorAll<HTMLElement>('.tr-btn').forEach((b) => b.classList.toggle('active', b.dataset.trailer === trailerType));
      camZoomVal = trailerType !== 'none' ? 0.68 : 0.86;
    } else {
      trailerType = 'none';
      document.querySelectorAll<HTMLElement>('.tr-btn').forEach((b) => b.classList.toggle('active', b.dataset.trailer === 'none'));
      camZoomVal = v.cat === 'plane' ? 0.72 : 0.86;
    }
    if (v.cat === 'bus') initBusStops();
    tollPaidSet.clear();
    signalChallanSet.clear();
    signalStoppedSet.clear();
    signalRewardSet.clear();
    reached10Km = false;
    syncControlButtonVisuals();
    applyControlPanelUI();
    refreshMissionForVehicle();
    saveProgress();
  }

  // Garage modal with side live preview & vehicle thumbnails
  let previewVeh: VehicleDef = currentVeh;

  function renderGaragePreview(v: VehicleDef): void {
    previewVeh = v;
    const showTr = v.cat === 'truck' || v.cat === 'tractor' ? trailerType : 'none';
    drawVehiclePreview(garagePreviewCanvas, v, showTr, cargoTons);
    previewCatChip.textContent = v.cat === 'plane' ? (v.planeType || 'AIRCRAFT').toUpperCase() : v.cat.toUpperCase();
    previewVehName.textContent = v.name;
    previewVehSub.textContent = v.sub;

    if (v.cat === 'plane') {
      $('specLbl1').textContent = 'Type';
      $('specVal1').textContent = (v.planeType || 'prop').toUpperCase();
      $('specLbl2').textContent = 'Takeoff';
      $('specVal2').textContent = `${Math.round((v.takeoffMs || 40) * 1.94)} KTS`;
      $('specLbl3').textContent = 'Max Speed';
      $('specVal3').textContent = `${Math.round((v.maxMs || 120) * 1.94)} KTS`;
      $('specLbl4').textContent = 'Weight';
      $('specVal4').textContent = `${(v.baseMass / 1000).toFixed(1)} Ton`;
    } else {
      $('specLbl1').textContent = 'Gears';
      $('specVal1').textContent = `${v.gears}-Speed`;
      $('specLbl2').textContent = 'Weight';
      $('specVal2').textContent = `${(v.baseMass / 1000).toFixed(1)} Ton`;
      $('specLbl3').textContent = 'Max RPM';
      $('specVal3').textContent = String(v.maxRpm);
      $('specLbl4').textContent = 'Torque';
      $('specVal4').textContent = v.torque >= 1.6 ? 'Heavy Pull' : v.torque >= 1.2 ? 'Strong' : 'Balanced';
    }

    const isCurrent = v.id === currentVeh.id;
    btnSelectPreviewVeh.textContent = isCurrent ? 'CURRENTLY ACTIVE' : `SELECT ${v.cat === 'plane' ? '& FLY' : '& DRIVE'}`;
    btnSelectPreviewVeh.classList.toggle('is-current', isCurrent);
  }

  btnSelectPreviewVeh.onclick = () => {
    if (previewVeh.id === currentVeh.id) {
      modal.classList.remove('open');
      return;
    }
    selectNewVehicle(previewVeh);
    renderVehicles();
    renderGaragePreview(previewVeh);
    updateTrailerAvailability();
    showToast(`${previewVeh.name} ready — Tap START`, 'success', 1700);
    modal.classList.remove('open');
  };

  function updateTrailerAvailability(): void {
    const ok = currentVeh.cat === 'truck' || currentVeh.cat === 'tractor';
    $('trailerNote').textContent = ok ? 'Attachable' : 'Only Trucks/Tractors';
    document.querySelectorAll<HTMLElement>('.tr-btn').forEach((b) => {
      b.style.opacity = ok || b.dataset.trailer === 'none' ? '1' : '0.45';
    });
  }

  function renderVehicles(): void {
    vehGrid.innerHTML = '';
    VEHICLES.filter((v) => v.cat === activeCat).forEach((v) => {
      const c = document.createElement('div');
      const isAct = v.id === currentVeh.id;
      const isPrev = v.id === previewVeh.id;
      c.className = 'veh-card' + (isAct ? ' active' : '') + (!isAct && isPrev ? ' previewing' : '');

      const thumb = document.createElement('canvas');
      thumb.className = 'veh-thumb';
      thumb.width = 144;
      thumb.height = 88;
      drawVehiclePreview(thumb, v, 'none', 0);

      const info = document.createElement('div');
      info.className = 'veh-info';
      const nm = document.createElement('div');
      nm.className = 'veh-name';
      nm.textContent = v.name;
      const sb = document.createElement('div');
      sb.className = 'veh-sub';
      sb.textContent = v.sub;
      info.appendChild(nm);
      info.appendChild(sb);

      c.appendChild(thumb);
      c.appendChild(info);
      if (isAct) {
        const bd = document.createElement('span');
        bd.className = 'veh-badge';
        bd.textContent = 'ON';
        c.appendChild(bd);
      }

      c.onclick = () => {
        renderGaragePreview(v);
        document.querySelectorAll<HTMLElement>('.veh-card').forEach((card, idx) => {
          const item = VEHICLES.filter((x) => x.cat === activeCat)[idx];
          if (!item) return;
          card.classList.toggle('previewing', item.id === v.id && item.id !== currentVeh.id);
        });
      };
      vehGrid.appendChild(c);
    });
  }

  document.querySelectorAll<HTMLElement>('.cat-tab').forEach((t) => {
    t.onclick = () => {
      activeCat = t.dataset.cat as VehicleCat;
      document.querySelectorAll<HTMLElement>('.cat-tab').forEach((x) => x.classList.toggle('active', x === t));
      const list = VEHICLES.filter((v) => v.cat === activeCat);
      const firstMatch = list.find((v) => v.id === currentVeh.id) || list[0];
      if (firstMatch) previewVeh = firstMatch;
      renderVehicles();
      if (firstMatch) renderGaragePreview(firstMatch);
    };
  });
  document.querySelectorAll<HTMLElement>('.tr-btn').forEach((b) => {
    b.onclick = () => {
      const tr = (b.dataset.trailer || 'none') as TrailerType;
      if (tr !== 'none' && currentVeh.cat !== 'truck' && currentVeh.cat !== 'tractor') {
        showToast('Trailers only for Trucks & Tractors', 'error', 1500);
        return;
      }
      trailerType = tr;
      document.querySelectorAll<HTMLElement>('.tr-btn').forEach((x) => x.classList.toggle('active', x === b));
      if (trailerType !== 'none' && camZoomVal > 0.78) camZoomVal = 0.68;
      renderGaragePreview(previewVeh);
    };
  });
  weightSlider.oninput = () => {
    cargoTons = Number(weightSlider.value);
    weightLabel.textContent = `${cargoTons} Ton`;
    if (modal.classList.contains('open')) renderGaragePreview(previewVeh);
  };
  document.querySelectorAll<HTMLElement>('.btnGarageBind').forEach((b) => {
    b.onclick = () => {
      settingsPopup.classList.remove('open');
      activeCat = currentVeh.cat;
      document.querySelectorAll<HTMLElement>('.cat-tab').forEach((x) => x.classList.toggle('active', x.dataset.cat === activeCat));
      previewVeh = currentVeh;
      renderVehicles();
      renderGaragePreview(currentVeh);
      updateTrailerAvailability();
      renderMissionList();
      modal.classList.add('open');
    };
  });
  $('btnCloseSettings').onclick = () => modal.classList.remove('open');

  // Dedicated Settings popup (top corner gear button)
  btnOpenSettings.onclick = () => {
    modal.classList.remove('open');
    syncControlButtonVisuals();
    applyControlPanelUI();
    updateProgressStatsUI();
    settingsPopup.classList.add('open');
  };
  btnCloseSettingsPopup.onclick = () => settingsPopup.classList.remove('open');
  onEl(settingsPopup, 'click', (e) => {
    if (e.target === settingsPopup) settingsPopup.classList.remove('open');
  });
  onEl(modal, 'click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });

  $('btnCamReset').onclick = () => {
    camPanX = 0;
    camZoomVal = currentVeh.cat === 'plane' ? 0.72 : 0.86;
    showToast('Camera View Reset', 'normal', 900);
  };

  btnWatchAdBonus.onclick = () => {
    audio.init(currentVeh);
    showRewardedAd(
      'bonus_cash',
      () => {
        playerCash += 250;
        audio.playSuccessChime();
        saveProgress();
        updateProgressStatsUI();
        showToast('Bonus +Rs 250 added!', 'success', 2000);
      },
      () => {
        showToast('Ad abhi available nahi hai', 'normal', 1600);
      }
    );
  };

  function getRenderState(): RenderContextState {
    return {
      currentVeh,
      controlPanelMode,
      driveMode,
      weatherMode,
      playMode,
      parkBrake,
      beamLevel,
      hazardOn,
      wiperOn,
      wiperPhase,
      propPhase,
      smoothCamH,
      camPanX,
      camZoomVal,
      interiorView,
      macroSlope: getRoadSlope(gameState.distance, currentVeh.cat === 'plane'),
      playerLaneX,
      steerInput,
      steerAngle,
      vehHealth,
      gameState,
      planeState,
      activeMission,
      busPassengers,
      getBusStopAtIndex,
      simTime: simTimeSec,
      trafficVehicles,
      tollBarriers,
      nextLandmarkText,
      particles,
      weatherDrops,
      clouds,
    };
  }

  function triggerEngineBlast(): void {
    cancelStarter();
    gameState.engineDamaged = true;
    gameState.engineRunning = false;
    gameState.rpm = 0;
    gameState.tireSlip = 0;
    disengageCruise();
    audio.playBlast();
    vibrateSafe([40, 30, 60]);
    sendGameplayStop();
    btnRepair.classList.add('show');
    showToast('Engine blown! Tap Repair', 'error', 2600);
    const par = canvas.parentElement;
    if (!par) return;
    const baseRoadY = par.clientHeight * 0.65;
    const vehY = baseRoadY - getRoadHeight(gameState.distance, false) * 15 - gameState.verticalOffset * 15 * 1.4;
    const vx = par.clientWidth * 0.48;
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 1.2 + Math.random() * 5.2;
      particles.push({ x: vx + 30, y: vehY - 26, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, r: 8 + Math.random() * 14, alpha: 0.95, kind: i % 2 === 0 ? 'fire' : 'dark' });
    }
  }

  let lastTime = performance.now();
  let smokeTimer = 0;

  function stepPlane(dt: number, biome: BiomeDef): void {
    if (keyState['w'] || keyState['arrowup']) planeState.throttle = clamp(planeState.throttle + dt * 0.5, 0, 1);
    if (keyState['s'] || keyState['arrowdown']) planeState.throttle = clamp(planeState.throttle - dt * 0.5, 0, 1);
    let pIn = planeState.pitchInput;
    if (keyState['arrowleft'] || keyState['a']) pIn = 1;
    if (keyState['arrowright'] || keyState['d']) pIn = -1;
    if (pIn !== 0) disengageAutopilot();

    const stallMs = currentVeh.stallMs || 30;
    const takeoffMs = currentVeh.takeoffMs || 40;
    const maxMs = currentVeh.maxMs || 120;
    const thrustAccel = currentVeh.thrustAccel || 20;
    const liftPower = currentVeh.liftPower || 1.2;

    const abM = planeState.afterburner ? (currentVeh.planeType === 'fighter' ? 1.55 : 1.25) : 1;
    const flapL = 1 + (planeState.flapsDeg / 30) * 0.38;
    const flapD = 1 + (planeState.flapsDeg / 30) * 0.35;

    if (gameState.engineRunning && !gameState.engineDamaged) {
      playerFuel = Math.max(0, playerFuel - dt * (0.05 + planeState.throttle * 0.22 * (planeState.afterburner ? 1.7 : 1)));
      if (playerFuel <= 0) {
        gameState.engineRunning = false;
        gameState.rpm = 0;
        disengageAutopilot();
        btnRefuel.classList.add('show');
        showToast('Jet Fuel Empty! Tap Refuel', 'error', 2400);
      }
      gameState.rpm = lerp(gameState.rpm, lerp(currentVeh.idleRpm, currentVeh.maxRpm, planeState.throttle * (planeState.afterburner ? 1 : 0.94)), dt * 3.5);
      propPhase += dt * (18 + planeState.throttle * 42);
    } else {
      gameState.rpm = lerp(gameState.rpm, 0, dt * 2.5);
    }

    const thrust = gameState.engineRunning && !gameState.engineDamaged ? planeState.throttle * thrustAccel * abM : 0;
    const drag = (0.0022 * flapD + (planeState.spoilerOn ? 0.85 : 0) * 0.015 + (planeState.gearDown ? 0.18 : 0) * 0.005) * gameState.speed * Math.abs(gameState.speed) * 0.04 + 0.035 * gameState.speed;
    const onRunway = planeState.altitude <= 0.05;
    const airZone = isAirportZone(gameState.distance, true);
    const spdA = clamp(gameState.speed / takeoffMs, 0, 1.4);

    if (onRunway) {
      if (pIn > 0 && gameState.speed > stallMs * 0.85) planeState.pitchDeg = clamp(planeState.pitchDeg + pIn * 22 * dt * spdA, -2, 18);
      else planeState.pitchDeg = lerp(planeState.pitchDeg, 0, dt * 4);
    } else if (planeState.autoPilot) {
      const altErr = clamp((planeState.apAlt - planeState.altitude) * 0.4, -10, 12);
      planeState.pitchDeg = lerp(planeState.pitchDeg, altErr, dt * 2.5);
    } else {
      planeState.pitchDeg = clamp(planeState.pitchDeg + pIn * 26 * dt, -28, 32);
      if (pIn === 0) planeState.pitchDeg = lerp(planeState.pitchDeg, 0, dt * 0.18);
    }
    updateFlightStickVisual(pIn, planeState.pitchDeg);

    const pRad = (planeState.pitchDeg * Math.PI) / 180;
    const liftR = (gameState.speed / takeoffMs) * flapL * liftPower * (1 + planeState.pitchDeg * 0.055);

    if (onRunway) {
      if (liftR > 1.02 && planeState.pitchDeg > 2.5) {
        planeState.vSpeed = clamp((liftR - 1) * 6.5, 1, 12);
        planeState.altitude = 0.12;
        showToast('Airborne! Retract Gear (GEAR:UP)', 'success', 1700);
      } else {
        planeState.vSpeed = 0;
        planeState.altitude = 0;
      }
    } else {
      const stallSpd = stallMs / (1 + (planeState.flapsDeg / 30) * 0.22);
      let targetV = gameState.speed * Math.sin(pRad) * 0.68;
      if (gameState.speed < stallSpd) {
        targetV -= ((stallSpd - gameState.speed) / stallSpd) * 18;
        planeState.pitchDeg = lerp(planeState.pitchDeg, -14, dt * 1.5);
        planeState.stallWarnCd -= dt;
        if (planeState.stallWarnCd <= 0) {
          audio.playStallBeep();
          planeState.stallWarnCd = 0.42;
          showToast('STALL WARNING! Throttle Up & Nose Down', 'error', 900);
        }
      }
      planeState.vSpeed = lerp(planeState.vSpeed, targetV, dt * 2.4);
      planeState.altitude += planeState.vSpeed * dt;
      const gH = getMacroHeight(gameState.distance, true);
      if (planeState.altitude <= gH) {
        planeState.altitude = gH;
        const sink = Math.abs(planeState.vSpeed);
        disengageAutopilot();
        if (!planeState.gearDown || !airZone || sink > 10.5) {
          cancelStarter();
          gameState.engineDamaged = true;
          gameState.engineRunning = false;
          gameState.rpm = 0;
          gameState.speed *= 0.2;
          planeState.vSpeed = 0;
          audio.playBlast();
          sendGameplayStop();
          btnRepair.classList.add('show');
          showToast(!airZone ? 'Off-Runway Crash! Land on Airport Runway' : 'Gear UP / Hard Crash! Tap Repair', 'error', 2800);
        } else {
          planeState.vSpeed = 0;
          planeState.pitchDeg = lerp(planeState.pitchDeg, 0, 0.5);
          audio.playSuspensionThud(clamp(sink / 6, 0.4, 1.2));
          audio.playAirBrakeHiss('truck');
          showToast('Smooth Touchdown! Apply Brakes', 'success', 1800);
        }
      }
    }

    const wBrk = onRunway ? planeState.airBrakeInput * 18 : planeState.airBrakeInput * 4.5;
    gameState.speed = clamp(gameState.speed + (thrust - drag - Math.sin(pRad) * 4.5) * dt, 0, maxMs * abM);
    if (wBrk > 0) gameState.speed = Math.max(0, gameState.speed - wBrk * dt);
    gameState.distance = Math.max(0, gameState.distance + gameState.speed * Math.cos(pRad) * dt);

    if (onRunway && airZone && gameState.speed < 2 && playerFuel < 99.5) {
      playerFuel = Math.min(100, playerFuel + dt * 40);
      btnRefuel.classList.remove('show');
    }

    if (playMode === 'mission' && activeMission && activeMission.type === 'flight' && activeMission.targetM !== undefined) {
      const rem = activeMission.targetM - gameState.distance;
      const span = Math.max(1000, activeMission.targetM - activeMission.startM);
      const prog = clamp((gameState.distance - activeMission.startM) / span, 0, 1);
      elMissionDist.textContent = rem > 0 ? `${Math.round(rem)}m` : 'AIRPORT';
      if (isAirportZone(gameState.distance, true) && Math.abs(gameState.distance - activeMission.targetM) < 520 && onRunway && gameState.speed < 2.5) {
        const reward = activeMission.reward || 0;
        playerCash += reward;
        missionsCompleted++;
        audio.playSuccessChime();
        vibrateSafe([20, 30, 20]);
        showToast(`Flight Mission Complete! +Rs ${reward}`, 'success', 2600);
        selectedMissionIdx.plane = (selectedMissionIdx.plane + 1) % PLANE_MISSIONS.length;
        saveProgress();
        refreshMissionForVehicle();
        showFriendlyInterstitial('mission_complete');
      }
    }

    // Spawn afterburner trail in world coordinates aligned with the plane's exhaust
    smokeTimer += dt * (1 + planeState.throttle * 8);
    if (smokeTimer > 0.08 && particles.length < 90) {
      smokeTimer = 0;
      const par = canvas.parentElement;
      if (par && planeState.afterburner && gameState.engineRunning) {
        const baseRoadY = par.clientHeight * 0.7;
        const planeY = baseRoadY - planeState.altitude * 12 - (planeState.gearDown ? 14 : 6);
        const exhaustDist = currentVeh.id === 'su30_jet' ? -92 : -106;
        const exX = par.clientWidth * 0.48 + Math.cos(-pRad) * exhaustDist;
        const exY = planeY + Math.sin(-pRad) * exhaustDist + 4;
        particles.push({ x: exX, y: exY, vx: -4 - Math.random() * 3, vy: (Math.random() - 0.5) * 0.8, r: 7 + Math.random() * 6, alpha: 0.85, kind: 'fire' });
      }
    }

    smoothCamH = lerp(smoothCamH, planeState.altitude * 0.65, clamp(dt * 3.5, 0, 1));
    audio.update(dt, currentVeh, 0, gameState.rpm, planeState.throttle, gameState.engineRunning, 0, 0, 0, gameState.speed, false, false, false, planeState.afterburner);

    elRpm.textContent = Math.round(gameState.rpm) + ' RPM';
    elRpmBar.style.width = clamp((gameState.rpm / currentVeh.maxRpm) * 100, 0, 100) + '%';
    elGear.textContent = planeState.gearDown ? 'G-DN' : 'G-UP';
    elBiome.textContent = airZone ? 'Airport' : biome.name;
    elFuel.textContent = `Fuel ${Math.round(playerFuel)}%`;
    elCash.textContent = `Rs ${playerCash}`;
    elMeta.textContent = `${Math.round(gameState.distance)}m | ${Math.round(planeState.altitude * 3.28)}ft`;
    elSlope.textContent = planeState.altitude > 0.2 ? `ALT ${Math.round(planeState.altitude * 3.28)}ft` : 'Runway';
    elSlope.className = 'slope-pill ' + (planeState.vSpeed > 0.5 ? 'up' : planeState.vSpeed < -0.5 ? 'down' : '');
    $('fillThrottle').style.height = planeState.throttle * 100 + '%';
    $('pctThrottle').textContent = Math.round(planeState.throttle * 100) + '%';
    $('fillPlaneBrake').style.height = planeState.airBrakeInput * 100 + '%';
    $('pctPlaneBrake').textContent = Math.round(planeState.airBrakeInput * 100) + '%';
    $('fAltVal').textContent = Math.round(planeState.altitude * 3.28) + ' ft';
    $('fSpdVal').textContent = Math.round(gameState.speed * 1.94) + ' kts';
    $('fVsiVal').textContent = Math.round(planeState.vSpeed * 196) + ' fpm';
    $('fPitchVal').textContent = Math.round(planeState.pitchDeg) + '°';
    document.querySelectorAll<HTMLElement>('.btnStartBind').forEach((b) => {
      b.textContent = gameState.engineDamaged ? 'DMG' : gameState.starting ? '...' : gameState.engineRunning ? 'ON' : 'ENG';
      b.className = 'c-btn btnStartBind ' + (gameState.engineDamaged ? '' : gameState.engineRunning ? 'start-on' : 'start-off');
    });
  }

  function updateHUD(cEng: number, aCargo: number, mSlope: number, biome: BiomeDef, effGas: number): void {
    elRpm.textContent = Math.round(gameState.rpm) + ' RPM';
    elRpmBar.style.width = clamp((gameState.rpm / currentVeh.maxRpm) * 100, 0, 100) + '%';
    elBiome.textContent = biome.name;
    elFuel.textContent = `Fuel ${Math.round(playerFuel)}%`;
    elCash.textContent = `Rs ${playerCash}`;
    elMeta.textContent = `${(gameState.distance / 1000).toFixed(2)}/10km | ${aCargo}T`;
    const pG = Math.round(mSlope * 100);
    elSlope.textContent = pG >= 2 ? `↗ ${pG}%` : pG <= -2 ? `↘ ${Math.abs(pG)}%` : 'Flat';
    elSlope.className = 'slope-pill' + (pG >= 2 ? ' up' : pG <= -2 ? ' down' : '');
    $('fillClutch').style.height = gameState.clutch * 100 + '%';
    $('pctClutch').textContent = Math.round(gameState.clutch * 100) + '%';
    $('fillBrake').style.height = gameState.brake * 100 + '%';
    $('pctBrake').textContent = Math.round(gameState.brake * 100) + '%';
    $('fillGas').style.height = gameState.gas * 100 + '%';
    $('pctGas').textContent = Math.round(gameState.gas * 100) + '%';
    elBiteCursor.style.left = `calc(${cEng * 100}% - 2px)`;
    $('advBoostVal').textContent = (effGas * (gameState.rpm / currentVeh.maxRpm) * (sportTune ? 1.8 : 1.2)).toFixed(1) + 'b';
    $('advTempVal').textContent = Math.round(78 + (gameState.rpm / currentVeh.maxRpm) * 22) + '°C';
    document.querySelectorAll<HTMLElement>('.btnStartBind').forEach((b) => {
      const isA = controlPanelMode === 'advance';
      b.textContent = gameState.engineDamaged ? 'BLOWN' : gameState.starting ? '...' : gameState.engineRunning ? 'ON' : isA ? 'IGN' : 'START';
      b.className = 'c-btn btnStartBind ' + (gameState.engineDamaged ? '' : gameState.engineRunning ? 'start-on' : 'start-off');
    });
  }

  function step(now: number): void {
    if (disposed) return;
    if (platformPaused) {
      lastTime = now;
      rafId = requestAnimationFrame(step);
      return;
    }
    const dt = clamp((now - lastTime) / 1000, 0.001, 0.033);
    lastTime = now;
    if (stopFlagToastCd > 0) stopFlagToastCd = Math.max(0, stopFlagToastCd - dt);
    simTimeSec += dt;

    const biome = getBiomeInfo(gameState.distance);
    if (wiperOn) wiperPhase += dt * 4.2;

    if (currentVeh.cat === 'plane') {
      stepPlane(dt, biome);
      const rState = getRenderState();
      drawSpeedometer(sCtx, speedoCanvas, rState);
      drawScene(ctx, canvas, dt, 'none', 0, biome, rState);
      rafId = requestAnimationFrame(step);
      return;
    }

    const touchValues = Array.from(activeTouches.values());
    const tc = touchValues.includes(setClutch);
    const tb = touchValues.includes(setBrake);
    const tg = touchValues.includes(setGas);
    if (!tc) gameState.clutch = keyState['a'] || keyState['shift'] ? 1 : 0;
    if (!tb) gameState.brake = keyState['s'] || keyState['arrowdown'] ? 1 : 0;
    if (!tg) gameState.gas = keyState['w'] || keyState['d'] || keyState['arrowup'] ? 1 : 0;

    // Ground steering input (3D draggable Steering Wheel OR ArrowLeft/ArrowRight)
    const keySteer = (keyState['arrowright'] ? 1 : 0) - (keyState['arrowleft'] ? 1 : 0);
    steerInput = clamp(wheelPointerId !== null ? wheelInput : keySteer, -1, 1);
    steerAngle = lerp(steerAngle, steerInput * 0.92, clamp(dt * 11, 0, 1));
    if (wheelPointerId === null) {
      steerWheelDisc.style.setProperty('--wheel-rot', `${(steerAngle * 130).toFixed(1)}deg`);
      steerWheelArea.setAttribute('aria-valuenow', String(Math.round(steerInput * 100)));
    }
    const speedSteerFactor = clamp(0.6 + Math.abs(gameState.speed) / 16, 0.6, 1.38);
    playerLaneX = clamp(playerLaneX + steerInput * 5.4 * speedSteerFactor * dt, -3.15, 3.15);
    const curSide: -1 | 1 = playerLaneX >= 0 ? 1 : -1;
    if (curSide !== prevLaneSide) {
      prevLaneSide = curSide;
      if (Math.abs(gameState.speed) > 4 && audio.fxCooldown.lane <= 0) {
        audio.playLaneWhoosh();
        audio.fxCooldown.lane = 0.25;
      }
    }
    const lanePct = clamp(((playerLaneX + 3.15) / 6.3) * 100, 10, 90);
    laneIndicatorDot.style.left = `${lanePct}%`;
    if (crashCd > 0) crashCd = Math.max(0, crashCd - dt);

    if (gameState.brake > 0.05 || gameState.clutch > 0.45) disengageCruise();
    if (gameState.brake > 0.4) wasBrakingHard = true;
    else if (wasBrakingHard && gameState.brake < 0.05) {
      wasBrakingHard = false;
      audio.playAirBrakeHiss(currentVeh.cat);
    }

    let effGas = gameState.gas;
    if (cruiseOn && gameState.engineRunning && gameState.gear >= 1 && gameState.clutch < 0.2 && gameState.speed < cruiseTargetSpd) {
      effGas = Math.max(effGas, clamp((cruiseTargetSpd - gameState.speed) * 0.35, 0.2, 0.85));
    }
    const effBrake = Math.max(gameState.brake, parkBrake ? 1 : 0);
    const clutchEngage = clamp((0.8 - gameState.clutch) / 0.52, 0, 1);
    const clutchDropRate = (clutchEngage - gameState.prevClutchEngage) / Math.max(dt, 0.005);
    gameState.prevClutchEngage = clutchEngage;

    const ratio = currentVeh.ratios[String(gameState.gear)] ?? 0;
    const isNeutral = gameState.gear === 0 || ratio === 0;
    const canTow = currentVeh.cat === 'truck' || currentVeh.cat === 'tractor';
    const activeTrailer: TrailerType = canTow ? trailerType : 'none';
    const activeCargo = canTow ? cargoTons : 0;
    const trMass = activeTrailer === 'trolley' ? 2500 : activeTrailer === 'container' ? 6000 : 0;
    const totalMass = currentVeh.baseMass + trMass + activeCargo * 1000;
    const weightFactor = Math.pow(currentVeh.baseMass / totalMass, 0.52);
    const loadRatio = clamp(activeCargo / 50 + (activeTrailer !== 'none' ? 0.25 : 0), 0, 1.2);
    const is4x4 = driveMode === '4x4';
    const weatherGrip = weatherMode === 'rain' ? 0.85 : 1;
    const surfaceGrip = biome.grip * weatherGrip * (is4x4 ? 1.28 : 1);
    const macroSlope = getRoadSlope(gameState.distance, false);
    const slopeAccel = -9.81 * Math.sin(Math.atan(macroSlope));
    const climbStrain = clamp(Math.max(0, macroSlope) * 6.5, 0, 1);
    smoothCamH = lerp(smoothCamH, getMacroHeight(gameState.distance, false), clamp(dt * 4.5, 0, 1));

    const fAxM = currentVeh.cat === 'car' || currentVeh.cat === 'bike' ? 2.4 : 3.6;
    const rAxM = currentVeh.cat === 'car' || currentVeh.cat === 'bike' ? 2.4 : 4.2;
    const fBump = getBumpHeight(gameState.distance + fAxM, false);
    const rBump = getBumpHeight(gameState.distance - rAxM, false);
    const absSpd = Math.abs(gameState.speed);

    if (fBump > 0.08 && gameState.prevFrontBump <= 0.08 && absSpd > 1.8 && audio.fxCooldown.bumpF <= 0) {
      if (absSpd < 4) {
        gameState.suspensionVel -= 0.45;
        gameState.pitchVel -= 0.08;
      } else {
        const l = clamp((absSpd - 3) * 0.28, 0.4, 4.8);
        gameState.verticalVel = Math.max(gameState.verticalVel, l);
        gameState.pitchVel -= clamp(l * 0.14, 0.08, 0.55);
        gameState.camShake = Math.max(gameState.camShake, clamp(absSpd * 0.38, 2, 9));
        audio.playSuspensionThud(clamp(absSpd / 16, 0.3, 1.4));
        vibrateSafe(22);
      }
      audio.fxCooldown.bumpF = 0.25;
    }
    if (rBump > 0.08 && gameState.prevRearBump <= 0.08 && absSpd > 1.8 && audio.fxCooldown.bumpR <= 0) {
      if (absSpd < 4) {
        gameState.suspensionVel -= 0.4;
        gameState.pitchVel += 0.08;
      } else {
        const lR = clamp((absSpd - 3) * 0.25, 0.35, 4.4);
        gameState.verticalVel = Math.max(gameState.verticalVel, lR);
        gameState.pitchVel += clamp(lR * 0.16, 0.08, 0.6);
        gameState.camShake = Math.max(gameState.camShake, clamp(absSpd * 0.42, 2, 10));
        audio.playSuspensionThud(clamp(absSpd / 15, 0.35, 1.5));
        vibrateSafe(26);
      }
      audio.fxCooldown.bumpR = 0.25;
    }
    gameState.prevFrontBump = fBump;
    gameState.prevRearBump = rBump;

    if (gameState.verticalOffset > 0 || gameState.verticalVel > 0) {
      gameState.verticalVel -= 15.5 * dt;
      gameState.verticalOffset += gameState.verticalVel * dt;
      if (gameState.verticalOffset <= 0) {
        const imp = Math.abs(gameState.verticalVel);
        gameState.verticalOffset = 0;
        gameState.verticalVel = 0;
        gameState.suspensionVel -= clamp(imp * 0.75, 0.3, 4);
        gameState.camShake = Math.max(gameState.camShake, clamp(imp * 1.4, 1.5, 9));
        if (imp > 1.2) {
          audio.playSuspensionThud(imp * 0.35);
          vibrateSafe(20);
        }
      }
    }
    const isAirborne = gameState.verticalOffset > 0.06;
    gameState.suspensionVel += (-54 * gameState.suspensionOffset - 8.5 * gameState.suspensionVel) * dt;
    gameState.suspensionOffset += gameState.suspensionVel * dt;
    gameState.pitchVel += (-42 * gameState.dynPitch - 7.5 * gameState.pitchVel) * dt;
    gameState.dynPitch += gameState.pitchVel * dt;
    gameState.camShake = Math.max(0, gameState.camShake - dt * 18);

    let slipThisFrame = 0;
    let jakeActive = false;
    let lugging = false;

    if (gameState.engineRunning) {
      playerFuel = Math.max(0, playerFuel - dt * (0.04 + effGas * 0.18 + loadRatio * 0.05));
      if (playerFuel <= 0) {
        gameState.engineRunning = false;
        gameState.rpm = 0;
        disengageCruise();
        btnRefuel.classList.add('show');
        showToast('Out of fuel! Tap Refuel', 'error', 2400);
      }
    }

    // Update ambient synced highway traffic vehicles along 10 km road + REAL collision & horn checks
    const pHalfLen = currentVeh.cat === 'bike' ? 1.25 : currentVeh.cat === 'car' ? 2.3 : 4.2;
    const pHalfWid = currentVeh.cat === 'bike' ? 0.55 : currentVeh.cat === 'car' ? 0.95 : 1.2;
    trafficVehicles.forEach((tv) => {
      const tHalfLen = tv.kind === 'bus' || tv.kind === 'truck' ? 4.1 : tv.kind === 'auto' ? 1.65 : 2.25;
      const tHalfWid = tv.kind === 'bus' || tv.kind === 'truck' ? 1.2 : tv.kind === 'auto' ? 0.72 : 0.92;
      const baseSpd = tv.baseSpeed ?? (tv.kind === 'auto' ? 8 : tv.kind === 'truck' ? 11 : tv.kind === 'bus' ? 14 : 18);
      if (tv.hornCd && tv.hornCd > 0) tv.hornCd = Math.max(0, tv.hornCd - dt);

      // Enforce strict two-way lane integrity
      tv.laneOffset = tv.dir === -1 ? 2.45 : -2.45;
      const dmBefore = tv.m - gameState.distance;
      const dl = tv.laneOffset - playerLaneX;
      const absDl = Math.abs(dl);

      // Smart stop-and-honk AI:
      // 1) Oncoming vehicle (dir === -1) brakes to a full stop & honks repeatedly when player enters/blocks its lane
      const oncomingBlocking =
        tv.dir === -1 &&
        dmBefore > 0 &&
        dmBefore < 60 &&
        absDl < pHalfWid + tHalfWid + 1.05;
      // 2) Same-lane vehicle behind a slow/stopped player slows down/stops & honks impatiently
      const rearBlocking =
        tv.dir === 1 &&
        dmBefore < -1 &&
        dmBefore > -34 &&
        absDl < pHalfWid + tHalfWid + 0.45 &&
        gameState.speed < baseSpd - 2.5;

      const shouldStopAndHonk = oncomingBlocking || rearBlocking;
      tv.isStoppedHonking = shouldStopAndHonk;

      if (shouldStopAndHonk) {
        // Brake smoothly to a complete stop and stay planted on the road (NEVER slide/push backward!)
        const stopDist = pHalfLen + tHalfLen + 14;
        const desiredSpd =
          (oncomingBlocking && dmBefore < stopDist) || (rearBlocking && Math.abs(dmBefore) < stopDist)
            ? 0
            : Math.max(0, baseSpd * 0.15);
        tv.speed = lerp(tv.speed, desiredSpd, clamp(dt * 6.5, 0, 1));
        if (tv.speed < 0.8) tv.speed = 0;

        // Fire repeated horn blasts while stopped/braking for player
        if ((tv.hornCd ?? 0) <= 0 && audio.fxCooldown.horn <= 0) {
          tv.hornCd = 1.15 + (tv.id % 3) * 0.18;
          audio.fxCooldown.horn = 0.85;
          lastHornVehId = tv.id;
          audio.playTrafficHorn(tv.kind === 'truck' || tv.kind === 'bus' ? 0.78 : tv.kind === 'auto' ? 1.32 : 1.05);
        }
      } else {
        // Smoothly accelerate back to cruising speed once road is clear
        tv.speed = lerp(tv.speed, baseSpd, clamp(dt * 2.4, 0, 1));
      }

      tv.m += tv.speed * tv.dir * dt;

      // Clean non-overlapping wrap-around
      if (tv.dir === -1 && tv.m < 40) {
        let candidate = MAP_LEN_M - 80;
        for (let tries = 0; tries < 6; tries++) {
          const tooClosePlayer = Math.abs(candidate - gameState.distance) < 85;
          const tooCloseSame = trafficVehicles.some((o) => o.id !== tv.id && o.dir === tv.dir && Math.abs(o.m - candidate) < 200);
          if (!tooClosePlayer && !tooCloseSame) break;
          candidate -= 240;
        }
        tv.m = Math.max(200, candidate);
        tv.speed = baseSpd;
        tv.isStoppedHonking = false;
      } else if (tv.dir === 1 && tv.m > MAP_LEN_M - 40) {
        let candidate = 80;
        for (let tries = 0; tries < 6; tries++) {
          const tooClosePlayer = Math.abs(candidate - gameState.distance) < 85;
          const tooCloseSame = trafficVehicles.some((o) => o.id !== tv.id && o.dir === tv.dir && Math.abs(o.m - candidate) < 200);
          if (!tooClosePlayer && !tooCloseSame) break;
          candidate += 240;
        }
        tv.m = Math.min(MAP_LEN_M - 200, candidate);
        tv.speed = baseSpd;
        tv.isStoppedHonking = false;
      }

      const dm = tv.m - gameState.distance;

      // Passing oncoming traffic quick courtesy honk when moving fast in adjacent lane
      if (!shouldStopAndHonk && tv.dir === -1 && dm > 6 && dm < 24 && absDl < 3.4 && Math.abs(gameState.speed) > 4 && audio.fxCooldown.horn <= 0 && lastHornVehId !== tv.id) {
        lastHornVehId = tv.id;
        audio.fxCooldown.horn = 1.6;
        audio.playTrafficHorn(tv.kind === 'truck' || tv.kind === 'bus' ? 0.78 : tv.kind === 'auto' ? 1.32 : 1.05);
      }

      // Solid AABB collision check (when not airborne)
      const hitLen = pHalfLen + tHalfLen;
      const hitWid = pHalfWid + tHalfWid;
      if (!isAirborne && Math.abs(dm) < hitLen && absDl < hitWid) {
        // Physically stop the player bumper against the traffic vehicle (no ghosting, no pushing oncoming car away!)
        if (dm >= 0) {
          gameState.distance = tv.m - hitLen;
        } else {
          gameState.distance = tv.m + hitLen;
        }
        const relSpd = Math.abs(gameState.speed - tv.speed * tv.dir);
        if (crashCd > 0) {
          if (dm >= 0 && gameState.speed > 0) gameState.speed = 0;
          else if (dm < 0 && gameState.speed < 0) gameState.speed = 0;
        } else {
          crashCd = 0.85;
          const severity = clamp(relSpd / 26, 0.28, 1.25);
          const dmg = Math.round(clamp(6 + relSpd * 1.15, 6, 44));
          vehHealth = Math.max(0, vehHealth - dmg);
          updateHealthBadge();

          // Real head-on bounce (or gentle side nudge only on side-swipe)
          if (absDl > hitWid * 0.72) {
            const pushDir = dl >= 0 ? -1 : 1;
            playerLaneX = clamp(playerLaneX + pushDir * 0.85, -3.15, 3.15);
          }
          if (dm >= 0) {
            gameState.speed = -Math.min(4.5, Math.max(1.2, Math.abs(gameState.speed) * 0.24));
          } else {
            gameState.speed = Math.min(4.5, Math.max(1.2, Math.abs(gameState.speed) * 0.24));
          }
          gameState.camShake = Math.max(gameState.camShake, clamp(6 + severity * 10, 6, 16));
          gameState.suspensionVel -= clamp(1.5 + severity * 2.2, 1.2, 4.2);

          // Collision spark & dark smoke burst (visible in both exterior & interior views!)
        const par = canvas.parentElement;
        if (par) {
          const sx = interiorView ? par.clientWidth * 0.5 + (dl >= 0 ? 40 : -40) : par.clientWidth * 0.48 + (dm >= 0 ? 42 : -42);
          const sy = interiorView ? par.clientHeight * 0.5 : par.clientHeight * 0.61;
          for (let sp = 0; sp < 16; sp++) {
            const ang = Math.random() * Math.PI * 2;
            const spdP = 2.5 + Math.random() * 6.5;
            particles.push({ x: sx, y: sy, vx: Math.cos(ang) * spdP, vy: Math.sin(ang) * spdP - 2.5, r: 4 + Math.random() * 4, alpha: 1, kind: sp % 4 === 0 ? 'dark' : 'spark' });
          }
        }

        const fine = Math.min(playerCash, Math.round(100 + severity * 180));
        playerCash -= fine;
        audio.playCrash(severity);
        vibrateSafe([45, 25, 45]);
        saveProgress();
        if (vehHealth <= 0) {
          triggerEngineBlast();
        } else {
            btnRepair.classList.add('show');
            showToast(`💥 CRASH! -${dmg}% HP${fine > 0 ? ` | -Rs ${fine}` : ''}`, 'error', 2100);
          }
        }
      }
    });

    // Check 10 km signal rules & track next landmark
    let nearestDist = 99999;
    let nearestLbl = '10 KM Terminal Ahead';
    const considerLandmark = (distM: number, label: string) => {
      if (distM >= -5 && distM < nearestDist) {
        nearestDist = distM;
        nearestLbl = `${label} ${Math.max(0, Math.round(distM))}m`;
      }
    };

    TRAFFIC_SIGNALS.forEach((sig) => {
      const st = getSignalState(sig, simTimeSec);
      const distToLine = sig.m - 2.4 - gameState.distance;
      considerLandmark(distToLine, `${st.phase.toUpperCase()} LIGHT`);
      // Stop bonus if player stopped cleanly before red line
      if (distToLine > 0 && distToLine < 32 && st.phase === 'red' && Math.abs(gameState.speed) < 1.2) {
        signalStoppedSet.add(sig.idx);
      }
      if (signalStoppedSet.has(sig.idx) && !signalRewardSet.has(sig.idx) && st.phase === 'green' && distToLine < 40) {
        signalRewardSet.add(sig.idx);
        playerCash += 50;
        audio.playSuccessChime();
        saveProgress();
        showToast('Signal Rule Followed! +Rs 50 Bonus', 'success', 1700);
      }
      // Red-light challan if crossing red stop line at speed while RED
      if (Math.abs(distToLine) < 4.5 && st.phase === 'red' && gameState.speed > 3.5 && !signalChallanSet.has(sig.idx)) {
        signalChallanSet.add(sig.idx);
        const fine = Math.min(playerCash, 200);
        playerCash -= fine;
        audio.playGrind();
        vibrateSafe([30, 20, 30]);
        saveProgress();
        showToast(fine > 0 ? `RED LIGHT CROSSED! Challan -Rs ${fine}` : 'RED LIGHT CROSSED! Please stop at red line', 'error', 2300);
      }
    });

    // Toll Tax Plaza barrier animation + FASTag fee
    TOLL_PLAZAS.forEach((toll) => {
      const dToll = toll.m - gameState.distance;
      considerLandmark(dToll, 'TOLL TAX');
      const shouldOpen = Math.abs(dToll) < 26 || tollPaidSet.has(toll.idx);
      const curB = tollBarriers[toll.idx] ?? 0;
      tollBarriers[toll.idx] = lerp(curB, shouldOpen ? 1 : 0, clamp(dt * 4.2, 0, 1));
      if (dToll < 10 && dToll > -12 && !tollPaidSet.has(toll.idx)) {
        tollPaidSet.add(toll.idx);
        const fee = currentVeh.cat === 'bike' ? 0 : currentVeh.cat === 'car' ? toll.fee : toll.fee + 40;
        const paid = Math.min(playerCash, fee);
        playerCash -= paid;
        audio.playAirBrakeHiss(currentVeh.cat);
        saveProgress();
        showToast(fee === 0 ? `${toll.name}: Bikes Free!` : `${toll.name}: FASTag Toll Rs ${paid}`, 'normal', 2100);
      }
    });

    // Petrol pumps auto-refuel across all 7 stations
    const nextPumpM = getNextPumpAfter(gameState.distance);
    considerLandmark(nextPumpM - gameState.distance, 'PETROL PUMP');
    for (let i = 0; i < PETROL_PUMPS.length; i++) {
      if (Math.abs(gameState.distance - PETROL_PUMPS[i]) < 30 && Math.abs(gameState.speed) < 2.2 && playerFuel < 99.5) {
        playerFuel = Math.min(100, playerFuel + dt * 45);
        btnRefuel.classList.remove('show');
      }
    }

    // Track nearest speed breaker & bus stop
    BREAKERS_10KM.forEach((bm) => considerLandmark(bm - gameState.distance, 'BREAKER'));
    BUS_STOP_POSITIONS_10KM.forEach((bm) => considerLandmark(bm - gameState.distance, 'BUS STOP'));
    nextLandmarkText = nearestLbl;

    if (playMode === 'mission' && currentVeh.cat === 'bus') {
      let bestStop: BusStopDef | null = null;
      let minDist = 99999;
      for (let si = 0; si < BUS_STOP_POSITIONS_10KM.length; si++) {
        const st = getBusStopAtIndex(si);
        const diff = st.m - gameState.distance;
        if (diff >= -22 && diff < minDist) {
          minDist = diff;
          bestStop = st;
        }
      }
      if (bestStop) {
        const dropC = busPassengers.filter((p) => p.destIdx <= bestStop!.idx).length;
        const wC = bestStop.waiting.length;
        if (minDist <= 220) {
          elBusAlert.classList.add('show');
          if (lastServicedStopIdx === bestStop.idx) {
            elBusAlert.textContent = `${bestStop.name}: Done! Next stop ahead`;
          } else {
            elBusAlert.textContent =
              minDist <= 22
                ? `STOP HERE: ${bestStop.name} (${dropC} Drop | ${wC} Board)`
                : `NEXT STOP: ${bestStop.name} in ${Math.round(minDist)}m (${wC} Sawari)`;
          }
        } else {
          elBusAlert.classList.remove('show');
        }
        elMissionDist.textContent = `${Math.max(0, Math.round(minDist))}m • ${(gameState.distance / 1000).toFixed(1)}km`;
        if (Math.abs(minDist) <= 22 && Math.abs(gameState.speed) < 1.5 && lastServicedStopIdx !== bestStop.idx) {
          lastServicedStopIdx = bestStop.idx;
          let earned = 0;
          let dropped = 0;
          const rem: BusBoardedPax[] = [];
          busPassengers.forEach((p) => {
            if (p.destIdx <= bestStop!.idx) {
              earned += Math.round(25 + Math.max(180, gameState.distance - p.boardedAt) * p.ratePerM);
              dropped++;
            } else {
              rem.push(p);
            }
          });
          busPassengers = rem;
          const brd = bestStop.waiting;
          const bCnt = brd.length;
          brd.forEach((w) =>
            busPassengers.push({ boardedAt: gameState.distance, destIdx: Math.min(BUS_STOP_POSITIONS_10KM.length - 1, bestStop!.idx + w.hops), ratePerM: w.ratePerM, shirt: w.shirt })
          );
          bestStop.waiting = [];
          playerCash += earned;
          audio.playSuccessChime();
          vibrateSafe([15, 20, 15]);
          elMissionText.textContent = `10 KM Bus Route | Onboard: ${busPassengers.length} Sawari`;
          showToast(`${bestStop.name}: ${dropped} Dropped (+Rs ${earned}) | ${bCnt} Sawari Boarded!`, 'success', 2900);
        }
      }
    } else {
      elBusAlert.classList.remove('show');
      if (playMode === 'mission' && activeMission && activeMission.type === 'delivery' && activeMission.targetM !== undefined) {
        const rem = activeMission.targetM - gameState.distance;
        elMissionDist.textContent = rem > 0 ? `${Math.round(rem)}m` : 'ARRIVED';
        if (Math.abs(rem) < 24) {
          if (!activeMission.needsStop || Math.abs(gameState.speed) < 1.5) {
            activeMission.waitTimer = (activeMission.waitTimer || 0) + dt;
            if (!activeMission.needsStop || activeMission.waitTimer > 0.7) {
              const reward = activeMission.reward || 0;
              playerCash += reward;
              missionsCompleted++;
              audio.playSuccessChime();
              vibrateSafe([15, 25, 20]);
              showToast(`Mission Complete! +Rs ${reward}`, 'success', 2600);
              const cat = currentVeh.cat as 'truck' | 'tractor' | 'bike';
              const list = getCategoryMissions(cat);
              selectedMissionIdx[cat] = ((selectedMissionIdx[cat] || 0) + 1) % list.length;
              saveProgress();
              refreshMissionForVehicle();
              showFriendlyInterstitial('mission_complete');
            }
          } else if (stopFlagToastCd <= 0) {
            stopFlagToastCd = 1.2;
            showToast('Stop at the green Flag!', 'normal', 1000);
          }
        }
      } else {
        elMissionDist.textContent = `${(gameState.distance / 1000).toFixed(2)}/10km`;
      }
    }

    if (gameState.engineRunning && !gameState.engineDamaged) {
      const tuneM = sportTune ? 1.15 : 1;
      const rpmNorm = clamp((gameState.rpm - currentVeh.idleRpm) / (currentVeh.maxRpm - currentVeh.idleRpm), 0, 1);
      const redCut = clamp((currentVeh.maxRpm - gameState.rpm) / (0.04 * currentVeh.maxRpm), 0, 1);
      const tCurve = (0.72 + 0.55 * Math.sin(rpmNorm * Math.PI * 0.92)) * redCut * tuneM;
      const revSpd = (currentVeh.cat === 'bike' ? 2.15 : currentVeh.cat === 'car' ? 1.6 : 1.08) * currentVeh.maxRpm * tuneM;
      let freeRpm = clamp(gameState.rpm + (effGas * revSpd * tCurve - currentVeh.maxRpm * 0.3 * (1 - effGas * 0.68)) * dt, 0, currentVeh.maxRpm);
      if (freeRpm < currentVeh.idleRpm && effGas < 0.04) freeRpm = lerp(freeRpm, currentVeh.idleRpm, dt * 6);

      if (!isNeutral && clutchEngage > 0.02) {
        const dir = Math.sign(ratio);
        const wCirc = 2 * Math.PI * currentVeh.wheelR;
        const cRpm = clamp(gameState.speed * dir * (60 / wCirc) * currentVeh.finalDrive * Math.abs(ratio), 0, currentVeh.maxRpm * 1.04);
        const rpmEx = gameState.rpm - cRpm;
        const hiRev = effGas > 0.65 && rpmNorm > 0.52;
        const dump = clutchDropRate > 2.2 || (clutchEngage > 0.82 && rpmEx > currentVeh.maxRpm * 0.36);
        if (!isAirborne && hiRev && dump && rpmEx > currentVeh.maxRpm * 0.32) {
          if (gameState.gear === 1 || gameState.gear === 2 || gameState.gear === -1) {
            gameState.tireSlip = Math.max(gameState.tireSlip, is4x4 ? 0.52 : 0.95);
          } else if (gameState.gear >= 3 && cRpm < currentVeh.maxRpm * 0.36) {
            triggerEngineBlast();
          }
        }
        if (!gameState.engineDamaged) {
          const sC = gameState.tireSlip > 0.15 || isAirborne ? 0.12 : 1;
          const cStr = clamp(clutchEngage * dt * (currentVeh.cat === 'bike' ? 6.5 : 9.5) * sC, 0, 0.84);
          const tC = clamp(cRpm + (effGas > 0.2 ? effGas * currentVeh.maxRpm * 0.15 : 0), 0, currentVeh.maxRpm);
          gameState.rpm = clamp(lerp(freeRpm, tC, cStr), 0, currentVeh.maxRpm);
          const pullMul = currentVeh.cat === 'truck' ? 3.2 : currentVeh.cat === 'bus' ? 2.65 : currentVeh.cat === 'car' ? 2.15 : 1;
          let dAcc = isAirborne
            ? 0
            : dir *
              clutchEngage *
              weightFactor *
              surfaceGrip *
              currentVeh.torque *
              tuneM *
              pullMul *
              (effGas * tCurve * Math.abs(ratio) * 1.42 + clamp(rpmEx * (1.65 / currentVeh.maxRpm) * Math.abs(ratio), -2.4, 4.2));
          const maxG = (is4x4 ? 16 : 12.5) * biome.grip * weatherGrip * (currentVeh.cat === 'bike' || currentVeh.cat === 'car' ? 1.4 : 1.08);
          if (!isAirborne && Math.abs(dAcc) > maxG && (gameState.gear === 1 || gameState.gear === 2)) {
            gameState.tireSlip = Math.max(gameState.tireSlip, 0.55);
            dAcc = Math.sign(dAcc) * maxG;
          } else {
            dAcc = clamp(dAcc, -16, 18);
          }
          if (!isAirborne && gameState.tireSlip > 0.15) {
            dAcc *= 1 - 0.28 * clamp(gameState.tireSlip, 0, 1);
            gameState.rpm = clamp(gameState.rpm + effGas * currentVeh.maxRpm * 0.35 * dt, 0, currentVeh.maxRpm);
          }
          if (!isAirborne && effGas < 0.08 && gameState.gear >= 1 && gameState.speed > 3) {
            dAcc += -0.32 * Math.abs(ratio) * weightFactor;
            if ((manualJake || ((currentVeh.cat === 'truck' || currentVeh.cat === 'bus') && macroSlope < -0.035)) && gameState.speed > 5) {
              jakeActive = true;
              dAcc -= 1.55 * weightFactor;
            }
          }
          gameState.speed += dAcc * dt;
          gameState.pitchAngle = lerp(gameState.pitchAngle, -dAcc * 0.003, dt * 7);
          if (clutchEngage > 0.35 && gameState.rpm < currentVeh.idleRpm * 1.12 && gameState.rpm >= currentVeh.idleRpm * 0.62) lugging = true;
          if (!isAirborne && gameState.tireSlip < 0.2 && clutchEngage > 0.42 && gameState.rpm < currentVeh.idleRpm * 0.62) {
            gameState.stallTimer += dt;
            if (gameState.stallTimer > 0.18) {
              gameState.engineRunning = false;
              gameState.rpm = 0;
              disengageCruise();
              audio.playStallCough();
              vibrateSafe(25);
              showToast('Engine stalled! Tap START', 'error', 2000);
            }
          } else {
            gameState.stallTimer = 0;
          }
        }
      } else {
        gameState.rpm = clamp(freeRpm, 0, currentVeh.maxRpm);
        gameState.pitchAngle = lerp(gameState.pitchAngle, 0, dt * 6);
      }

      gameState.tireSlip = Math.max(0, gameState.tireSlip - dt * 1.25);
      slipThisFrame = gameState.tireSlip;

      const smkInt = loadRatio * 0.55 + climbStrain * 0.55;
      smokeTimer += dt * (1 + effGas * 6 + rpmNorm * 3 + smkInt * 3);
      if (smokeTimer > 0.15 && particles.length < 95) {
        smokeTimer = 0;
        const par = canvas.parentElement;
        if (par && (currentVeh.cat === 'truck' || currentVeh.cat === 'bus' || currentVeh.cat === 'tractor' || currentVeh.id === 'bullet')) {
          const ry = par.clientHeight * 0.65 - getRoadHeight(gameState.distance, false) * 15 - gameState.verticalOffset * 15 * 1.4 + gameState.suspensionOffset * 16;
          const vx = par.clientWidth * 0.48;
          const ex =
            currentVeh.cat === 'truck'
              ? { x: 16, y: -92 }
              : currentVeh.cat === 'tractor'
                ? { x: 14, y: -74 }
                : currentVeh.cat === 'bus'
                  ? { x: -118, y: -12 }
                  : { x: -34, y: -14 };
          particles.push({
            x: vx + ex.x,
            y: ry + ex.y,
            vx: -1.3 - Math.random() * 1.2 - Math.max(0, gameState.speed * 0.08),
            vy: -1.2 - Math.random(),
            r: 4 + effGas * 5 + smkInt * 5,
            alpha: clamp(0.25 + effGas * 0.35 + smkInt * 0.28, 0, 0.85),
            kind: smkInt > 0.35 ? 'dark' : 'grey',
          });
        }
      }
    } else {
      gameState.rpm = lerp(gameState.rpm, 0, dt * 8);
      gameState.pitchAngle = lerp(gameState.pitchAngle, 0, dt * 6);
      gameState.tireSlip = 0;
    }

    if (!isAirborne) gameState.speed += slopeAccel * dt;
    gameState.speed += -gameState.speed * (0.014 + Math.abs(gameState.speed) * (currentVeh.cat === 'car' || currentVeh.cat === 'bike' ? 0.0011 : currentVeh.cat === 'bus' ? 0.0015 : 0.0026)) * dt;
    if (!isAirborne && effBrake > 0.02) {
      const bDec = 14.8 * effBrake * biome.grip * weatherGrip * (0.55 + 0.45 * weightFactor);
      if (Math.abs(gameState.speed) <= bDec * dt) gameState.speed = 0;
      else gameState.speed -= Math.sign(gameState.speed) * bDec * dt;
      gameState.pitchAngle = lerp(gameState.pitchAngle, effBrake * 0.028 * Math.sign(gameState.speed), dt * 8);
      if (gameState.brake > 0.72 && Math.abs(gameState.speed) > 4 && audio.fxCooldown.squeal <= 0) {
        audio.playBrakeSqueal();
        audio.fxCooldown.squeal = 0.28;
      }
    }

    gameState.distance += gameState.speed * dt;
    if (gameState.distance < 0) {
      gameState.distance = 0;
      if (gameState.speed < 0) gameState.speed = 0;
    } else if (gameState.distance >= MAP_LEN_M) {
      gameState.distance = MAP_LEN_M;
      if (gameState.speed > 0) gameState.speed = 0;
      if (!reached10Km) {
        reached10Km = true;
        playerCash += 500;
        missionsCompleted++;
        audio.playSuccessChime();
        saveProgress();
        showToast('10 KM Highway Complete! +Rs 500 Bonus', 'success', 3200);
        showFriendlyInterstitial('mission_complete');
      }
    }

    // Track total drive distance, best speed & auto-save every ~4 seconds
    const dDelta = gameState.distance - lastDistForTotal;
    if (dDelta > 0 && dDelta < 120) totalDistanceM += dDelta;
    lastDistForTotal = gameState.distance;
    const curKmh = Math.round(Math.abs(gameState.speed) * 3.6);
    if (curKmh > bestSpeedKmh) bestSpeedKmh = curKmh;
    saveTimer += dt;
    if (saveTimer >= 4) {
      saveTimer = 0;
      saveProgress();
    }

    audio.update(dt, currentVeh, gameState.gear, gameState.rpm, effGas, gameState.engineRunning, loadRatio, climbStrain, slipThisFrame, gameState.speed, jakeActive, lugging, sportTune, false);
    updateHUD(clutchEngage, activeCargo, macroSlope, biome, effGas);
    const rState = getRenderState();
    drawSpeedometer(sCtx, speedoCanvas, rState);
    drawScene(ctx, canvas, dt, activeTrailer, activeCargo, biome, rState);
    rafId = requestAnimationFrame(step);
  }

  // Sync saved UI button states (weather/drive/sound) on startup
  document.querySelectorAll<HTMLElement>('.btnDriveBind').forEach((x) => {
    x.textContent = driveMode;
    x.classList.toggle('is4x4', driveMode === '4x4');
  });
  const wLbl = weatherMode === 'day' ? 'Day' : weatherMode === 'rain' ? 'Rain' : 'Night';
  document.querySelectorAll<HTMLElement>('.btnWeatherBind').forEach((x) => {
    x.textContent = wLbl;
    x.classList.toggle('rain-on', weatherMode === 'rain');
    x.classList.toggle('night-on', weatherMode === 'night');
  });
  document.querySelectorAll<HTMLElement>('.btnSoundBind').forEach((x) => {
    x.textContent = audio.soundEnabled ? 'Sound ON' : 'Sound OFF';
  });

  selectNewVehicle(currentVeh);
  updateProgressStatsUI();
  void initPlaygamaBridge({
    onAudioChange: (enabled) => {
      audio.setPlatformMuted(!enabled);
    },
    onPauseChange: (paused) => {
      platformPaused = paused;
      if (paused) {
        clearAllInputs();
        sendGameplayStop();
      } else if (loaderScreen.classList.contains('hidden')) {
        lastTime = performance.now();
        if (!gameState.engineDamaged) sendGameplayStart();
      }
    },
    onRewardedSupportChange: (supported) => {
      btnWatchAdBonus.style.display = supported ? 'inline-flex' : 'none';
    },
  }).then(() => {
    if (disposed) return;
    if (loaderFinished) {
      reportLoadingProgress(100);
      sendGameReady();
    }
    if (loaderScreen.classList.contains('hidden') && !platformPaused && !gameState.engineDamaged) {
      sendGameplayStart();
    }
  });
  rafId = requestAnimationFrame(step);

  return () => {
    saveProgress();
    disposed = true;
    disposePlaygamaBridge();
    window.cancelAnimationFrame(rafId);
    window.clearInterval(loadInt);
    if (toastTimeout !== null) window.clearTimeout(toastTimeout);
    if (loaderFadeTimeout !== null) window.clearTimeout(loaderFadeTimeout);
    if (resetArmedTimer !== null) window.clearTimeout(resetArmedTimer);
    cleanupFns.forEach((fn) => fn());
    audio.dispose();
    document.body.classList.remove('force-landscape', 'is-plane');
  };
}
