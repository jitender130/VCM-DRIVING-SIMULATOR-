export type VehicleCat = 'truck' | 'car' | 'bus' | 'tractor' | 'bike' | 'plane';
export type PlaneType = 'prop' | 'jet' | 'fighter' | 'cargo';
export type TrailerType = 'none' | 'trolley' | 'container';
export type WeatherMode = 'day' | 'rain' | 'night';
export type PlayMode = 'free' | 'mission';
export type ControlPanelMode = 'simple' | 'advance';

export interface VehicleDef {
  id: string;
  cat: VehicleCat;
  gears: number;
  name: string;
  sub: string;
  baseMass: number;
  idleRpm: number;
  maxRpm: number;
  wheelR: number;
  finalDrive: number;
  ratios: Record<string, number>;
  torque: number;
  sound: string;
  horn: string;
  color: string;
  color2: string;
  defaultTrailer?: TrailerType;
  planeType?: PlaneType;
  stallMs?: number;
  takeoffMs?: number;
  maxMs?: number;
  thrustAccel?: number;
  liftPower?: number;
}

export interface EngineProfile {
  base: number;
  span: number;
  harm: number;
  sub: number;
  lfoMul: number;
  lfoDepth: number;
  filtBase: number;
  filtSpan: number;
  q: number;
  dist: number;
  wave: OscillatorType;
  turbo: number;
  rattle: number;
  whine: number;
}

export interface MissionTemplate {
  title: string;
  visual?: string;
  cargo?: number;
  dist: number;
  reward: number;
}

export interface BiomeDef {
  id: 'forest' | 'farms' | 'mountain' | 'city' | 'desert' | 'snow';
  name: string;
  skyTop: string;
  skyBot: string;
  grip: number;
}

export interface BusWaitingPax {
  shirt: string;
  hops: number;
  ratePerM: number;
}

export interface BusStopDef {
  idx: number;
  m: number;
  name: string;
  waiting: BusWaitingPax[];
}

export type SignalPhase = 'green' | 'yellow' | 'red';

export interface TrafficSignalDef {
  idx: number;
  m: number;
  name: string;
  offsetSec: number;
  greenSec: number;
  yellowSec: number;
  redSec: number;
}

export interface TollPlazaDef {
  idx: number;
  m: number;
  name: string;
  fee: number;
}

export interface TrafficVehicle {
  id: number;
  m: number;
  speed: number;
  baseSpeed?: number;
  isStoppedHonking?: boolean;
  hornCd?: number;
  dir: 1 | -1; // 1 = same direction (ahead), -1 = oncoming opposite lane
  kind: 'car' | 'truck' | 'bus' | 'auto';
  color: string;
  color2: string;
  laneOffset: number; // meters from center line (negative = left lane, positive = right oncoming lane)
}

export const MAP_LEN_M = 10000; // 10.0 km realistic highway map

export const clamp = (v: number, mn: number, mx: number): number => Math.max(mn, Math.min(mx, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const vibrateSafe = (ms: number | number[]): void => {
  try {
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    // ignore
  }
};

export const hexToRgb = (h: string): [number, number, number] => {
  const s = String(h).trim();
  const rgbMatch = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgbMatch) {
    return [
      clamp(Math.round(Number(rgbMatch[1])), 0, 255),
      clamp(Math.round(Number(rgbMatch[2])), 0, 255),
      clamp(Math.round(Number(rgbMatch[3])), 0, 255),
    ];
  }
  let x = s.replace('#', '');
  if (x.length === 3) x = x[0] + x[0] + x[1] + x[1] + x[2] + x[2];
  const r = parseInt(x.slice(0, 2), 16);
  const g = parseInt(x.slice(2, 4), 16);
  const b = parseInt(x.slice(4, 6), 16);
  return [
    Number.isFinite(r) ? r : 0,
    Number.isFinite(g) ? g : 0,
    Number.isFinite(b) ? b : 0,
  ];
};

export const lerpColor = (h1: string, h2: string, t: number): string => {
  const k = clamp(Number.isFinite(t) ? t : 0, 0, 1);
  const a = hexToRgb(h1);
  const b = hexToRgb(h2);
  return `rgb(${clamp(Math.round(lerp(a[0], b[0], k)), 0, 255)},${clamp(Math.round(lerp(a[1], b[1], k)), 0, 255)},${clamp(Math.round(lerp(a[2], b[2], k)), 0, 255)})`;
};

export const T_RAT: Record<string, number> = {
  '-1': -2.2,
  '0': 0,
  '1': 2.45,
  '2': 1.88,
  '3': 1.48,
  '4': 1.2,
  '5': 1.0,
  '6': 0.86,
  '7': 0.75,
  '8': 0.66,
  '9': 0.59,
  '10': 0.53,
};

export const VEHICLES: VehicleDef[] = [
  { id: 'indian_art', cat: 'truck', gears: 10, name: 'Indian Art Truck', sub: '10-Speed | Taj & Folk Art', baseMass: 6500, idleRpm: 620, maxRpm: 3500, wheelR: 0.5, finalDrive: 3.85, ratios: T_RAT, torque: 1.5, sound: 'indian_art', horn: 'air_indian', color: '#0284c7', color2: '#facc15', defaultTrailer: 'none' },
  { id: 'eicher_cage', cat: 'truck', gears: 10, name: 'Eicher Pro Cage', sub: '10-Speed | Orange Carrier', baseMass: 6000, idleRpm: 640, maxRpm: 3600, wheelR: 0.48, finalDrive: 3.75, ratios: T_RAT, torque: 1.48, sound: 'eicher_cage', horn: 'air_indian', color: '#ea580c', color2: '#facc15', defaultTrailer: 'none' },
  { id: 'leyland_tipper', cat: 'truck', gears: 10, name: 'Leyland Tipper 10W', sub: '10-Speed | 4-Axle Dumper', baseMass: 9000, idleRpm: 580, maxRpm: 3300, wheelR: 0.52, finalDrive: 4.1, ratios: T_RAT, torque: 1.75, sound: 'leyland_tipper', horn: 'air_deep', color: '#f8fafc', color2: '#475569', defaultTrailer: 'none' },
  { id: 'red_container', cat: 'truck', gears: 10, name: 'Red 8W Container', sub: '10-Speed | Red Cab Box', baseMass: 8200, idleRpm: 630, maxRpm: 3500, wheelR: 0.5, finalDrive: 3.8, ratios: T_RAT, torque: 1.62, sound: 'red_container', horn: 'air_dual', color: '#ef4444', color2: '#cbd5e1', defaultTrailer: 'none' },
  { id: 'semi_usa', cat: 'truck', gears: 10, name: 'Red Long-Nose Semi', sub: '10-Speed | Chrome Heavy', baseMass: 9500, idleRpm: 560, maxRpm: 3200, wheelR: 0.54, finalDrive: 3.65, ratios: T_RAT, torque: 1.95, sound: 'semi_usa', horn: 'air_deep', color: '#dc2626', color2: '#e2e8f0', defaultTrailer: 'container' },
  { id: 'semi_euro_wb', cat: 'truck', gears: 10, name: 'Euro White/Black Semi', sub: '10-Speed | Actros Liner', baseMass: 8800, idleRpm: 600, maxRpm: 3400, wheelR: 0.52, finalDrive: 3.6, ratios: T_RAT, torque: 1.85, sound: 'semi_euro_wb', horn: 'air_dual', color: '#f8fafc', color2: '#1e293b', defaultTrailer: 'container' },
  { id: 'semi_euro_blue', cat: 'truck', gears: 10, name: 'Blue Euro Liner', sub: '10-Speed | Royal DAF Semi', baseMass: 8800, idleRpm: 600, maxRpm: 3400, wheelR: 0.52, finalDrive: 3.6, ratios: T_RAT, torque: 1.85, sound: 'semi_euro_blue', horn: 'air_dual', color: '#2563eb', color2: '#60a5fa', defaultTrailer: 'container' },
  { id: 'scorpio', cat: 'car', gears: 5, name: 'Black Scorpio SUV', sub: '5-Speed | High-Speed Diesel', baseMass: 1950, idleRpm: 750, maxRpm: 4800, wheelR: 0.36, finalDrive: 4.0, ratios: { '-1': -2.1, '0': 0, '1': 1.85, '2': 1.22, '3': 0.88, '4': 0.67, '5': 0.52 }, torque: 2.35, sound: 'scorpio', horn: 'car_dual', color: '#0f172a', color2: '#94a3b8' },
  { id: 'landcruiser', cat: 'car', gears: 5, name: 'White Land Cruiser', sub: '5-Speed | Pearl Prado 4x4', baseMass: 2300, idleRpm: 700, maxRpm: 4600, wheelR: 0.38, finalDrive: 3.8, ratios: { '-1': -2.05, '0': 0, '1': 1.8, '2': 1.18, '3': 0.85, '4': 0.65, '5': 0.5 }, torque: 2.55, sound: 'landcruiser', horn: 'car_dual', color: '#f8fafc', color2: '#64748b' },
  { id: 'prado_gold', cat: 'car', gears: 5, name: 'Champagne Prado SUV', sub: '5-Speed | Luxury 4x4', baseMass: 2250, idleRpm: 700, maxRpm: 4600, wheelR: 0.38, finalDrive: 3.8, ratios: { '-1': -2.05, '0': 0, '1': 1.8, '2': 1.18, '3': 0.85, '4': 0.65, '5': 0.5 }, torque: 2.5, sound: 'prado_gold', horn: 'car_dual', color: '#d6d3c4', color2: '#475569' },
  { id: 'yellow_gt', cat: 'car', gears: 5, name: 'Yellow GT Supercar', sub: '5-Speed | 440+ km/h Coupe', baseMass: 1450, idleRpm: 950, maxRpm: 8000, wheelR: 0.33, finalDrive: 3.6, ratios: { '-1': -2.1, '0': 0, '1': 2.05, '2': 1.35, '3': 0.98, '4': 0.76, '5': 0.62 }, torque: 3.4, sound: 'yellow_gt', horn: 'car_dual', color: '#facc15', color2: '#0f172a' },
  { id: 'swift', cat: 'car', gears: 5, name: 'Swift Hatchback', sub: '5-Speed | Fast Petrol', baseMass: 980, idleRpm: 800, maxRpm: 6500, wheelR: 0.3, finalDrive: 4.0, ratios: { '-1': -2.1, '0': 0, '1': 1.95, '2': 1.25, '3': 0.88, '4': 0.67, '5': 0.54 }, torque: 2.15, sound: 'swift', horn: 'car_beep', color: '#2563eb', color2: '#1e293b' },
  { id: 'city', cat: 'car', gears: 5, name: 'City Sedan', sub: '5-Speed | Fast i-VTEC', baseMass: 1200, idleRpm: 780, maxRpm: 7000, wheelR: 0.31, finalDrive: 4.0, ratios: { '-1': -2.05, '0': 0, '1': 1.95, '2': 1.24, '3': 0.86, '4': 0.66, '5': 0.53 }, torque: 2.3, sound: 'city', horn: 'car_beep', color: '#475569', color2: '#e2e8f0' },
  { id: 'gold_coach', cat: 'bus', gears: 5, name: 'Golden Luxury Coach', sub: '5-Speed | Fast Tourist Volvo', baseMass: 10500, idleRpm: 620, maxRpm: 3650, wheelR: 0.52, finalDrive: 3.1, ratios: { '-1': -3.6, '0': 0, '1': 3.3, '2': 2.08, '3': 1.42, '4': 1.0, '5': 0.72 }, torque: 2.45, sound: 'gold_coach', horn: 'air_deep', color: '#eab308', color2: '#92400e' },
  { id: 'white_volvo', cat: 'bus', gears: 5, name: 'White AC Volvo 3-Axle', sub: '5-Speed | Express Sleeper', baseMass: 10800, idleRpm: 620, maxRpm: 3700, wheelR: 0.52, finalDrive: 3.05, ratios: { '-1': -3.6, '0': 0, '1': 3.25, '2': 2.04, '3': 1.38, '4': 0.98, '5': 0.7 }, torque: 2.55, sound: 'white_volvo', horn: 'air_deep', color: '#f8fafc', color2: '#1e293b' },
  { id: 'blue_metro', cat: 'bus', gears: 5, name: 'Blue City Metro Bus', sub: '5-Speed | Fast CNG Express', baseMass: 9000, idleRpm: 680, maxRpm: 3800, wheelR: 0.48, finalDrive: 3.35, ratios: { '-1': -3.8, '0': 0, '1': 3.45, '2': 2.18, '3': 1.48, '4': 1.04, '5': 0.76 }, torque: 2.15, sound: 'blue_metro', horn: 'air_dual', color: '#f8fafc', color2: '#0284c7' },
  { id: 'green_mini', cat: 'bus', gears: 5, name: 'Green/White Mini Bus', sub: '5-Speed | Rapid Shuttle', baseMass: 6100, idleRpm: 680, maxRpm: 3900, wheelR: 0.45, finalDrive: 3.4, ratios: { '-1': -3.8, '0': 0, '1': 3.4, '2': 2.12, '3': 1.45, '4': 1.02, '5': 0.74 }, torque: 2.1, sound: 'green_mini', horn: 'air_dual', color: '#059669', color2: '#f8fafc' },
  { id: 'stbus', cat: 'bus', gears: 5, name: 'Roadways ST Bus', sub: '5-Speed | Superfast State', baseMass: 8600, idleRpm: 640, maxRpm: 3650, wheelR: 0.5, finalDrive: 3.45, ratios: { '-1': -3.9, '0': 0, '1': 3.6, '2': 2.24, '3': 1.52, '4': 1.06, '5': 0.77 }, torque: 2.2, sound: 'stbus', horn: 'air_indian', color: '#dc2626', color2: '#fef3c7' },
  { id: 'schoolbus', cat: 'bus', gears: 5, name: 'Yellow School Bus', sub: '5-Speed | Highway Express', baseMass: 7400, idleRpm: 660, maxRpm: 3750, wheelR: 0.47, finalDrive: 3.4, ratios: { '-1': -3.8, '0': 0, '1': 3.45, '2': 2.15, '3': 1.48, '4': 1.04, '5': 0.76 }, torque: 2.05, sound: 'schoolbus', horn: 'air_dual', color: '#facc15', color2: '#1e293b' },
  { id: 'swaraj735', cat: 'tractor', gears: 5, name: 'Swaraj 735 XT', sub: '5-Speed | Desi Phut-Phut', baseMass: 2300, idleRpm: 500, maxRpm: 2300, wheelR: 0.62, finalDrive: 5.8, ratios: { '-1': -6.2, '0': 0, '1': 6.5, '2': 4.0, '3': 2.6, '4': 1.7, '5': 1.2 }, torque: 1.75, sound: 'swaraj735', horn: 'tractor_horn', color: '#0284c7', color2: '#fef3c7', defaultTrailer: 'trolley' },
  { id: 'nh3032', cat: 'tractor', gears: 5, name: 'New Holland 3032', sub: '5-Speed | Blue/White Farm', baseMass: 2500, idleRpm: 530, maxRpm: 2450, wheelR: 0.62, finalDrive: 5.7, ratios: { '-1': -6.1, '0': 0, '1': 6.3, '2': 3.9, '3': 2.5, '4': 1.65, '5': 1.15 }, torque: 1.8, sound: 'nh3032', horn: 'tractor_horn', color: '#1d4ed8', color2: '#f8fafc', defaultTrailer: 'trolley' },
  { id: 'johndeere', cat: 'tractor', gears: 5, name: 'John Deere AC Cab', sub: '5-Speed | Mega Tractor', baseMass: 4200, idleRpm: 580, maxRpm: 2600, wheelR: 0.68, finalDrive: 5.3, ratios: { '-1': -5.9, '0': 0, '1': 6.0, '2': 3.7, '3': 2.35, '4': 1.55, '5': 1.08 }, torque: 2.05, sound: 'johndeere', horn: 'tractor_horn', color: '#16a34a', color2: '#facc15', defaultTrailer: 'trolley' },
  { id: 'nh_heavy', cat: 'tractor', gears: 5, name: 'Blue Heavy AC Tractor', sub: '5-Speed | 4WD Farm Giant', baseMass: 4400, idleRpm: 580, maxRpm: 2650, wheelR: 0.68, finalDrive: 5.3, ratios: { '-1': -5.9, '0': 0, '1': 6.0, '2': 3.7, '3': 2.35, '4': 1.55, '5': 1.08 }, torque: 2.1, sound: 'nh_heavy', horn: 'tractor_horn', color: '#1d4ed8', color2: '#facc15', defaultTrailer: 'trolley' },
  { id: 'blue_r1', cat: 'bike', gears: 5, name: 'Blue R1 Superbike', sub: '5-Speed | 12k RPM Sport', baseMass: 205, idleRpm: 1300, maxRpm: 12000, wheelR: 0.31, finalDrive: 2.7, ratios: { '-1': -2.8, '0': 0, '1': 2.8, '2': 2.0, '3': 1.55, '4': 1.25, '5': 1.02 }, torque: 3.45, sound: 'blue_r1', horn: 'bike_horn', color: '#0284c7', color2: '#eab308' },
  { id: 'naked_blk', cat: 'bike', gears: 5, name: 'Black Naked Fighter', sub: '5-Speed | Gold Forks', baseMass: 198, idleRpm: 1200, maxRpm: 10500, wheelR: 0.31, finalDrive: 2.9, ratios: { '-1': -2.9, '0': 0, '1': 3.0, '2': 2.1, '3': 1.58, '4': 1.24, '5': 0.98 }, torque: 2.9, sound: 'naked_blk', horn: 'bike_horn', color: '#1e293b', color2: '#eab308' },
  { id: 'cruiser', cat: 'bike', gears: 5, name: 'Chrome V-Twin Cruiser', sub: '5-Speed | Deep Rumble', baseMass: 295, idleRpm: 850, maxRpm: 5600, wheelR: 0.32, finalDrive: 3.4, ratios: { '-1': -3.1, '0': 0, '1': 3.3, '2': 2.15, '3': 1.5, '4': 1.15, '5': 0.92 }, torque: 2.15, sound: 'cruiser', horn: 'bike_horn', color: '#0f172a', color2: '#e2e8f0' },
  { id: 'splendor_red', cat: 'bike', gears: 5, name: 'Splendor+ Red/Silver', sub: '5-Speed | Classic 100cc', baseMass: 112, idleRpm: 1100, maxRpm: 7500, wheelR: 0.28, finalDrive: 4.0, ratios: { '-1': -3.0, '0': 0, '1': 3.4, '2': 2.15, '3': 1.55, '4': 1.18, '5': 0.95 }, torque: 1.65, sound: 'splendor_red', horn: 'bike_horn', color: '#dc2626', color2: '#cbd5e1' },
  { id: 'splendor_blk', cat: 'bike', gears: 5, name: 'Splendor+ Black/Blue', sub: '5-Speed | Hero Edition', baseMass: 112, idleRpm: 1100, maxRpm: 7500, wheelR: 0.28, finalDrive: 4.0, ratios: { '-1': -3.0, '0': 0, '1': 3.4, '2': 2.15, '3': 1.55, '4': 1.18, '5': 0.95 }, torque: 1.65, sound: 'splendor_blk', horn: 'bike_horn', color: '#0f172a', color2: '#3b82f6' },
  { id: 'passion_red', cat: 'bike', gears: 5, name: 'Passion XPro Red', sub: '5-Speed | Sporty 110cc', baseMass: 118, idleRpm: 1100, maxRpm: 7800, wheelR: 0.28, finalDrive: 3.9, ratios: { '-1': -3.0, '0': 0, '1': 3.35, '2': 2.12, '3': 1.52, '4': 1.16, '5': 0.93 }, torque: 1.75, sound: 'passion_red', horn: 'bike_horn', color: '#ef4444', color2: '#1e293b' },
  { id: 'bullet', cat: 'bike', gears: 5, name: 'Classic 350 Bullet', sub: '5-Speed | Dug-Dug Thump', baseMass: 195, idleRpm: 950, maxRpm: 5800, wheelR: 0.3, finalDrive: 3.7, ratios: { '-1': -3.0, '0': 0, '1': 3.5, '2': 2.25, '3': 1.6, '4': 1.2, '5': 0.95 }, torque: 1.95, sound: 'bullet', horn: 'bike_horn', color: '#1e293b', color2: '#cbd5e1' },
  { id: 'cessna172', cat: 'plane', gears: 1, name: 'Cessna 172 Skyhawk', sub: 'Propeller Trainer | Short Takeoff', baseMass: 1100, idleRpm: 700, maxRpm: 2700, wheelR: 0.26, finalDrive: 1, ratios: { '0': 0 }, torque: 1, sound: 'prop_light', horn: 'air_dual', color: '#f8fafc', color2: '#dc2626', planeType: 'prop', stallMs: 22, takeoffMs: 28, maxMs: 74, thrustAccel: 16, liftPower: 1.25 },
  { id: 'airbus320', cat: 'plane', gears: 1, name: 'Airbus A320 Airliner', sub: 'Twin-Jet Commercial | Cruise', baseMass: 62000, idleRpm: 2200, maxRpm: 10000, wheelR: 0.48, finalDrive: 1, ratios: { '0': 0 }, torque: 1, sound: 'jet_liner', horn: 'air_deep', color: '#f8fafc', color2: '#0284c7', planeType: 'jet', stallMs: 44, takeoffMs: 54, maxMs: 165, thrustAccel: 24, liftPower: 1.08 },
  { id: 'su30_jet', cat: 'plane', gears: 1, name: 'Sukhoi Su-30 Fighter', sub: 'Supersonic Afterburner Jet', baseMass: 24000, idleRpm: 3200, maxRpm: 14000, wheelR: 0.38, finalDrive: 1, ratios: { '0': 0 }, torque: 1, sound: 'jet_fighter', horn: 'air_deep', color: '#64748b', color2: '#f97316', planeType: 'fighter', stallMs: 46, takeoffMs: 56, maxMs: 260, thrustAccel: 38, liftPower: 1.35 },
  { id: 'c130_cargo', cat: 'plane', gears: 1, name: 'C-130 Hercules Cargo', sub: '4-Prop Heavy Transport', baseMass: 54000, idleRpm: 1100, maxRpm: 4500, wheelR: 0.46, finalDrive: 1, ratios: { '0': 0 }, torque: 1, sound: 'prop_heavy', horn: 'air_deep', color: '#4d7c0f', color2: '#1e293b', planeType: 'cargo', stallMs: 34, takeoffMs: 42, maxMs: 125, thrustAccel: 20, liftPower: 1.18 },
];

type EpTuple = [number, number, number, number, number, number, number, number, number, number, OscillatorType, number, number, number];

const EP: Record<string, EpTuple> = {
  indian_art: [22, 58, 1.5, 0.95, 1.45, 92, 155, 340, 2.9, 17, 'sawtooth', 0.006, 0.012, 0.012],
  eicher_cage: [24, 60, 1.5, 0.82, 1.55, 82, 170, 350, 2.6, 15, 'sawtooth', 0.007, 0.009, 0.01],
  leyland_tipper: [17, 50, 1.5, 1.12, 1.35, 102, 132, 290, 2.7, 18, 'sawtooth', 0.012, 0.01, 0.014],
  red_container: [20, 56, 1.5, 0.92, 1.45, 78, 160, 325, 2.3, 13, 'sawtooth', 0.01, 0.005, 0.011],
  semi_usa: [15, 48, 1.5, 1.22, 1.25, 112, 122, 280, 3.0, 19, 'sawtooth', 0.014, 0.006, 0.015],
  semi_euro_wb: [18, 52, 1.5, 0.96, 1.4, 68, 155, 315, 2.2, 12, 'sawtooth', 0.013, 0.003, 0.012],
  semi_euro_blue: [19, 54, 1.5, 0.94, 1.42, 64, 162, 320, 2.1, 11, 'sawtooth', 0.013, 0.003, 0.012],
  scorpio: [24, 84, 1.5, 0.78, 1.5, 72, 198, 390, 2.3, 14, 'sawtooth', 0.008, 0.003, 0.004],
  landcruiser: [22, 80, 1.5, 0.86, 1.55, 64, 182, 370, 2.1, 13, 'sawtooth', 0.009, 0.002, 0.004],
  prado_gold: [23, 82, 1.5, 0.82, 1.52, 60, 188, 375, 2.1, 12, 'sawtooth', 0.008, 0.002, 0.004],
  yellow_gt: [38, 215, 1.5, 0.72, 2.0, 54, 360, 1050, 2.8, 17, 'sawtooth', 0.003, 0, 0.015],
  swift: [30, 142, 2.0, 0.48, 1.8, 18, 270, 660, 1.8, 9, 'triangle', 0, 0, 0.004],
  city: [28, 152, 2.0, 0.5, 2.0, 14, 255, 710, 1.7, 8, 'triangle', 0, 0, 0.004],
  gold_coach: [17, 46, 1.5, 1.02, 1.35, 68, 145, 290, 2.2, 12, 'sawtooth', 0.012, 0.003, 0.01],
  white_volvo: [18, 48, 1.5, 0.96, 1.38, 62, 150, 300, 2.1, 11, 'sawtooth', 0.013, 0.002, 0.01],
  blue_metro: [22, 60, 2.0, 0.65, 1.6, 36, 200, 350, 1.8, 8, 'triangle', 0.003, 0.002, 0.008],
  green_mini: [24, 64, 1.5, 0.72, 1.65, 52, 190, 360, 2.1, 12, 'sawtooth', 0.005, 0.004, 0.007],
  stbus: [19, 54, 1.5, 0.92, 1.4, 94, 150, 315, 2.9, 17, 'sawtooth', 0.004, 0.014, 0.011],
  schoolbus: [21, 58, 1.5, 0.82, 1.5, 74, 170, 335, 2.4, 13, 'sawtooth', 0.006, 0.008, 0.009],
  swaraj735: [15, 40, 1.5, 1.1, 0.85, 145, 132, 240, 3.2, 18, 'sawtooth', 0, 0.014, 0.01],
  nh3032: [16, 44, 1.5, 1.02, 0.92, 135, 140, 255, 3.0, 16, 'sawtooth', 0, 0.011, 0.01],
  johndeere: [18, 48, 1.5, 1.06, 1.18, 110, 150, 275, 2.7, 15, 'sawtooth', 0.007, 0.007, 0.011],
  nh_heavy: [19, 50, 1.5, 1.0, 1.22, 104, 155, 285, 2.6, 14, 'sawtooth', 0.008, 0.006, 0.011],
  blue_r1: [60, 365, 2.0, 0.55, 0, 0, 540, 1620, 2.5, 15, 'sawtooth', 0, 0, 0.018],
  naked_blk: [52, 310, 2.0, 0.62, 0, 0, 460, 1380, 2.6, 16, 'sawtooth', 0, 0, 0.014],
  cruiser: [21, 72, 1.5, 1.12, 0.72, 142, 162, 295, 2.9, 16, 'sawtooth', 0, 0.004, 0.004],
  splendor_red: [33, 115, 2.0, 0.48, 0.5, 38, 275, 490, 1.9, 9, 'triangle', 0, 0.002, 0.004],
  splendor_blk: [34, 118, 2.0, 0.46, 0.5, 35, 280, 500, 1.9, 9, 'triangle', 0, 0.002, 0.004],
  passion_red: [36, 126, 2.0, 0.48, 0.52, 33, 295, 530, 2.0, 10, 'triangle', 0, 0.002, 0.005],
  bullet: [24, 78, 2.0, 1.08, 0.54, 158, 176, 310, 3.1, 17, 'sawtooth', 0, 0.005, 0.004],
  prop_light: [28, 68, 1.5, 0.95, 1.6, 115, 210, 410, 2.2, 12, 'sawtooth', 0, 0.004, 0.005],
  prop_heavy: [20, 52, 1.5, 1.25, 1.4, 135, 160, 340, 2.5, 14, 'sawtooth', 0.018, 0.006, 0.016],
  jet_liner: [45, 120, 2.0, 0.7, 0, 0, 380, 1200, 1.6, 6, 'sine', 0.032, 0, 0.026],
  jet_fighter: [55, 175, 2.0, 0.95, 0, 0, 460, 1550, 2.1, 14, 'sawtooth', 0.042, 0, 0.032],
};

export const getProf = (k: string): EngineProfile => {
  const a = EP[k] || EP.indian_art;
  return {
    base: a[0],
    span: a[1],
    harm: a[2],
    sub: a[3],
    lfoMul: a[4],
    lfoDepth: a[5],
    filtBase: a[6],
    filtSpan: a[7],
    q: a[8],
    dist: a[9],
    wave: a[10],
    turbo: a[11],
    rattle: a[12],
    whine: a[13],
  };
};

const mkM = (arr: Array<[string, string, number, number, number]>): MissionTemplate[] =>
  arr.map((x) => ({ title: x[0], visual: x[1], cargo: x[2], dist: x[3], reward: x[4] }));

export const TRUCK_MISSIONS = mkM([
  ['Car Carrier: Showroom Cars -> City Mall', 'cars', 20, 1600, 4500],
  ['Tochan Rescue: Breakdown Car -> Garage', 'tochan', 10, 950, 2900],
  ['Heavy Machine: Excavator -> Mountain Mine', 'machine', 35, 2200, 6200],
  ['Timber Logs: Forest Sawmill -> Depot', 'logs', 25, 1200, 3600],
  ['Steel Pipes: Plant -> Desert Site', 'pipes', 30, 3100, 6800],
  ['Diesel Drums: Refinery -> Hill Camp', 'drums', 20, 1900, 4800],
  ['Red Bricks: Kiln -> City Building', 'bricks', 30, 1500, 4900],
  ['River Sand: Quarry -> Flyover', 'sand', 40, 1400, 5400],
  ['Tochan SUV: Stuck 4x4 Tow -> Service', 'tochan', 15, 2000, 4900],
  ['2 Luxury Cars -> Alpine Resort', 'cars', 20, 3600, 7800],
  ['Bulldozer Machine -> Desert Quarry', 'machine', 45, 3200, 8100],
  ['Fruit Crates: Mandi -> City Market', 'crates', 15, 1400, 3400],
  ['Bridge Girders -> Mountain Pass', 'pipes', 40, 2400, 7000],
  ['Pine Timber -> Snow Valley Mill', 'logs', 30, 3900, 7600],
  ['Tochan Sedan -> Checkpost', 'tochan', 10, 800, 2500],
  ['Generator Machine -> Snow Station', 'machine', 35, 4200, 8500],
  ['3 Export Cars -> City Port Yard', 'cars', 25, 2600, 5900],
  ['Chemical Drums -> Industrial Plant', 'drums', 25, 1750, 4600],
  ['Cement Sacks -> Mountain Dam', 'crates', 40, 2300, 6500],
  ['Crushed Gravel -> Metro Line', 'sand', 45, 2800, 6900],
  ['Tractor Machine -> Village Farm', 'machine', 20, 1100, 3700],
  ['Tochan Sports Car -> Desert Track', 'tochan', 10, 3000, 5600],
  ['Hardware Bricks -> Snow Outpost', 'bricks', 35, 4100, 7900],
  ['Mega 50T Overload Haul -> Terminal', 'crates', 50, 4800, 10500],
]);

export const TRACTOR_MISSIONS = mkM([
  ['Wheat Sacks (Gehu): Khet -> Mandi', 'wheat', 10, 750, 2200],
  ['Sugarcane (Ganna) -> Sugar Mill', 'sugarcane', 15, 1400, 3600],
  ['Green Fodder (Chara) -> Dairy', 'fodder', 5, 600, 1700],
  ['Red Bricks (Eent) -> House Site', 'bricks', 15, 950, 2600],
  ['River Sand (Reti) -> Farm Canal', 'sand', 20, 1150, 3200],
  ['Fertilizer (Khad) -> Farm Depot', 'wheat', 10, 850, 2300],
  ['Tall Sugarcane -> Highway Market', 'sugarcane', 20, 1800, 4200],
  ['Timber Logs -> Forest Saw Yard', 'logs', 15, 700, 2100],
  ['Stone Gitti -> Hill Road Repair', 'sand', 25, 1950, 4700],
  ['Mustard Sacks -> City Oil Mill', 'wheat', 15, 2200, 4100],
  ['Fodder & Straw -> Desert Camp', 'fodder', 10, 2700, 4300],
  ['Brick Trolley -> Hill Checkpost', 'bricks', 20, 2100, 4800],
  ['Potato Sacks -> Cold Storage', 'wheat', 15, 1650, 3600],
  ['Heavy Wood & Stone -> Snow Camp', 'logs', 25, 3600, 6000],
]);

export const BIKE_MISSIONS: MissionTemplate[] = [
  'Hot Biryani -> Farm Dhaba|680|950',
  'Express Pizza -> City Mall|1450|1550',
  'Medicine Kit -> Hill Clinic|1800|2400',
  'Grocery Bag -> Village Ghar|520|850',
  'Courier Parcel -> Desert Camp|2800|2900',
  'Coffee & Snacks -> Snow Point|3600|3500',
  'Office Tiffin -> Industrial Area|1350|1450',
  'Birthday Cake -> City Residency|1600|1700',
  'Bike Parts -> Highway Garage|920|1150',
  'Documents -> Forest Office|460|800',
  'Midnight Meal -> Hill Hotel|2100|2600',
  'Express Parcel -> Long Highway|4200|4100',
].map((s) => {
  const p = s.split('|');
  return { title: p[0], visual: 'bag', dist: +p[1], reward: +p[2] };
});

export const PLANE_MISSIONS: MissionTemplate[] = (
  [
    ['Takeoff & Land -> Jaipur Airport', 4950, 6500],
    ['Domestic Flight -> Mumbai Hub', 9750, 11500],
    ['High-Altitude -> Leh Airfield', 14550, 16500],
    ['Cargo Airlift -> Desert Airbase', 19350, 21000],
    ['VIP Charter -> Alpine Runway', 24150, 25500],
    ['Heavy Supply -> Eastern Terminal', 28950, 30000],
    ['Fighter Patrol -> Border Station', 33750, 35000],
    ['Mega Trans-Highway Flight', 38550, 42000],
  ] as Array<[string, number, number]>
).map((x) => ({ title: x[0], dist: x[1], reward: x[2] }));

export const getCategoryMissions = (cat: VehicleCat): MissionTemplate[] =>
  cat === 'truck'
    ? TRUCK_MISSIONS
    : cat === 'tractor'
      ? TRACTOR_MISSIONS
      : cat === 'bike'
        ? BIKE_MISSIONS
        : cat === 'plane'
          ? PLANE_MISSIONS
          : [];

export const BIOME_DEFS: BiomeDef[] = [
  { id: 'forest', name: 'Forest', skyTop: '#38bdf8', skyBot: '#d9f99d', grip: 1 },
  { id: 'farms', name: 'Farms', skyTop: '#60a5fa', skyBot: '#fef9c3', grip: 1 },
  { id: 'mountain', name: 'Mountain', skyTop: '#0284c7', skyBot: '#cbd5e1', grip: 0.95 },
  { id: 'city', name: 'City', skyTop: '#93c5fd', skyBot: '#e0f2fe', grip: 1.02 },
  { id: 'desert', name: 'Desert', skyTop: '#f59e0b', skyBot: '#fef3c7', grip: 0.88 },
  { id: 'snow', name: 'Snow', skyTop: '#94a3b8', skyBot: '#f1f5f9', grip: 0.72 },
];

export const hashNum = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const smoothRamp = (t: number): number => {
  const c = clamp(t, 0, 1);
  return 0.5 * (1 - Math.cos(Math.PI * c));
};

export const AIRPORT_INTERVAL = 4800;
export const RUNWAY_LEN = 1100;

export function isAirportZone(d: number, forPlane: boolean): { start: number; end: number; idx: number } | false {
  if (d < 0) return false;
  if (forPlane && d <= RUNWAY_LEN) return { start: 0, end: RUNWAY_LEN, idx: 0 };
  const k = Math.floor((d + 400) / AIRPORT_INTERVAL);
  if (k >= 1) {
    const s = k * AIRPORT_INTERVAL - 400;
    const e = s + RUNWAY_LEN;
    if (d >= s && d <= e) return { start: s, end: e, idx: k };
  }
  return false;
}

export function getBiomeInfo(d: number): BiomeDef {
  if (d < 0) return BIOME_DEFS[0];
  const seg = Math.floor(d / 850);
  if (seg < 6) return BIOME_DEFS[seg];
  const p = Math.floor(hashNum(seg - 1 + 19) * 6);
  const r = Math.floor(hashNum(seg + 19) * 6);
  return BIOME_DEFS[r === p ? (r + 1 + Math.floor(hashNum(seg * 3) * 4)) % 6 : r];
}

export function getMacroHeight(d: number, forPlane: boolean): number {
  if (d < 90) return 0;
  if (isAirportZone(d, forPlane)) return 0;
  const segLen = 450;
  const idx = Math.floor(d / segLen);
  const t = (d - idx * segLen) / segLen;
  const pk = 0.32 + hashNum(idx * 13.1) * 0.36;
  const amp = 3.5 + hashNum(idx * 7.3) * 12.5;
  let h =
    idx === 0
      ? 4.2 * smoothRamp(clamp((d - 140) / 130, 0, 1)) * (1 - smoothRamp(clamp((d - 310) / 130, 0, 1)))
      : t < pk
        ? amp * smoothRamp(t / pk)
        : amp * (1 - smoothRamp((t - pk) / (1 - pk)));

  // Smooth ramp out of Runway 0 so planes never hit a sudden cliff at 1100m
  if (forPlane && d > RUNWAY_LEN && d < RUNWAY_LEN + 220) {
    h *= smoothRamp((d - RUNWAY_LEN) / 220);
  }

  const kN = Math.round(d / AIRPORT_INTERVAL);
  if (kN >= 1) {
    const aS = kN * AIRPORT_INTERVAL - 400;
    const aE = aS + RUNWAY_LEN;
    if (d > aS - 180 && d < aS) h *= smoothRamp((aS - d) / 180);
    else if (d > aE && d < aE + 180) h *= smoothRamp((d - aE) / 180);
  }
  return h;
}

export function getVehMaxDialSpd(v: VehicleDef): number {
  if (v.cat === 'plane') return Math.round((v.maxMs || 100) * 1.94);
  if (v.id === 'yellow_gt') return 450;
  if (v.cat === 'car') return 340;
  if (v.cat === 'truck') return 320;
  if (v.id === 'blue_r1' || v.id === 'naked_blk') return 299;
  if (v.cat === 'bike') return 200;
  if (v.cat === 'bus') return 220;
  return 150;
}

// 10 km Highway Fixed Realistic Landmarks
export const PETROL_PUMPS: number[] = [560, 1950, 3450, 5050, 6480, 7920, 9220];

export const BREAKERS_10KM: number[] = [
  240, 770, 1340, 1520, 2000, 2760, 3260, 4080, 4500, 5350, 5760, 6680, 7000, 7620, 8260, 8880, 9410, 9760,
];

export const TRAFFIC_SIGNALS: TrafficSignalDef[] = [
  { idx: 0, m: 840, name: 'Forest Crossing Signal', offsetSec: 0, greenSec: 12, yellowSec: 3, redSec: 9 },
  { idx: 1, m: 2120, name: 'Farm Mandi Chowk', offsetSec: 7, greenSec: 12, yellowSec: 3, redSec: 9 },
  { idx: 2, m: 3340, name: 'Ghat Entry Signal', offsetSec: 14, greenSec: 12, yellowSec: 3, redSec: 9 },
  { idx: 3, m: 4580, name: 'City Main Crossing', offsetSec: 4, greenSec: 11, yellowSec: 3, redSec: 10 },
  { idx: 4, m: 5840, name: 'Metro Junction Signal', offsetSec: 11, greenSec: 11, yellowSec: 3, redSec: 10 },
  { idx: 5, m: 7080, name: 'Desert Highway Signal', offsetSec: 18, greenSec: 12, yellowSec: 3, redSec: 9 },
  { idx: 6, m: 8340, name: 'Alpine Checkpost Light', offsetSec: 6, greenSec: 12, yellowSec: 3, redSec: 9 },
  { idx: 7, m: 9480, name: 'Terminal Gate Signal', offsetSec: 15, greenSec: 12, yellowSec: 3, redSec: 9 },
];

export const TOLL_PLAZAS: TollPlazaDef[] = [
  { idx: 0, m: 1600, name: 'NH-48 Khet Toll Plaza', fee: 60 },
  { idx: 1, m: 4160, name: 'City Express Toll', fee: 80 },
  { idx: 2, m: 6760, name: 'Desert FASTag Plaza', fee: 90 },
  { idx: 3, m: 8960, name: 'Himalaya Border Toll', fee: 110 },
];

export const BUS_STOP_POSITIONS_10KM: number[] = [
  320, 960, 1440, 2240, 2860, 3560, 4280, 4880, 5480, 6080, 6600, 7220, 7740, 8460, 9080, 9620,
];

export function getSignalState(sig: TrafficSignalDef, simTimeSec: number): { phase: SignalPhase; timeLeft: number } {
  const cycle = sig.greenSec + sig.yellowSec + sig.redSec;
  const t = (((simTimeSec + sig.offsetSec) % cycle) + cycle) % cycle;
  if (t < sig.greenSec) return { phase: 'green', timeLeft: Math.ceil(sig.greenSec - t) };
  if (t < sig.greenSec + sig.yellowSec) return { phase: 'yellow', timeLeft: Math.ceil(sig.greenSec + sig.yellowSec - t) };
  return { phase: 'red', timeLeft: Math.ceil(cycle - t) };
}

export const getBreakerAtSeg = (s: number): number =>
  s >= 0 && s < BREAKERS_10KM.length ? BREAKERS_10KM[s] : 999999;

export function getBumpHeight(d: number, forPlane: boolean): number {
  if (d < 80 || forPlane || d > MAP_LEN_M) return 0;
  for (let i = 0; i < BREAKERS_10KM.length; i++) {
    const dt = d - BREAKERS_10KM[i];
    if (dt >= -1.8 && dt <= 1.8) return 0.11 * (1 + Math.cos(Math.PI * (dt / 1.8)));
  }
  return 0;
}

export const getRoadHeight = (d: number, forPlane: boolean): number =>
  getMacroHeight(d, forPlane) + getBumpHeight(d, forPlane);

export const getRoadSlope = (d: number, forPlane: boolean): number =>
  getMacroHeight(d + 0.5, forPlane) - getMacroHeight(d - 0.5, forPlane);

export const getPumpPos = (idx: number): number => {
  if (idx >= 0 && idx < PETROL_PUMPS.length) return PETROL_PUMPS[idx];
  return 999999;
};

export function getNextPumpAfter(d: number): number {
  for (let i = 0; i < PETROL_PUMPS.length; i++) {
    if (PETROL_PUMPS[i] >= d - 28) return PETROL_PUMPS[i];
  }
  return PETROL_PUMPS[PETROL_PUMPS.length - 1];
}

export const STOP_NAMES = [
  'Forest Gate Stand',
  'Village Chowk',
  'Farm Mandi Stop',
  'Dhaba Bypass Stand',
  'Ghat Base Stand',
  'Mountain Summit Stop',
  'City Bypass Stand',
  'Central Terminal',
  'Metro Gate Stop',
  'Industrial Chowk',
  'Desert Oasis Stop',
  'Sand Dunes Stand',
  'Alpine Checkpost',
  'Snow Valley Stand',
  'Highway Dhaba Stop',
  'Grand Terminal 10KM',
];
