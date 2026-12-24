import { useEffect } from 'react';
import { initSimulator } from './game/engine';

export default function App() {
  useEffect(() => {
    const cleanup = initSimulator();
    return cleanup;
  }, []);

  return (
    <div id="appStage">
      <div className="loader-screen" id="loaderScreen">
        <div className="loader-logo">VCM DRIVING SIMULATOR</div>
        <div className="loader-sub">
          Vehicle Clutch Manual • 34 Vehicles (30 Road + 4 Aeroplanes) • 10-Gear Trucks • 10 KM Highway
        </div>
        <div className="loader-bar-wrap">
          <div className="loader-bar" id="loaderBar" />
        </div>
        <div className="loader-pct" id="loaderPct">
          Loading 0%
        </div>
        <div className="mode-choice-row" id="modeChoiceRow">
          <button className="mode-start-btn mode-free" id="btnStartFree" type="button">
            <span>FREE RIDE</span>
            <span className="sub">Endless Open Highway &amp; Sky</span>
          </button>
          <button className="mode-start-btn mode-mission" id="btnStartMission" type="button">
            <span>MISSIONS (58+)</span>
            <span className="sub">Trucks, Tractors, Bikes, Bus &amp; Planes</span>
          </button>
        </div>
      </div>

      <div className="game-root">
        <canvas id="gameCanvas" />
        <div className="top-hud">
          <div className="top-row">
            <div className="hud-pill-group">
              <span id="vehTitle">Indian Art Truck</span>
              <span style={{ color: '#0284c7' }} id="gearDisplay">
                N
              </span>
              <div className="mini-rpm-bar">
                <div className="mini-rpm-fill" id="rpmBar" />
              </div>
              <span id="rpmVal">0 RPM</span>
              <div className="mini-bite-track ground-only">
                <div className="mini-bite-zone" />
                <div className="mini-bite-cur" id="biteCursor" style={{ left: '100%' }} />
              </div>
              <span className="slope-pill" id="slopeVal">
                Flat
              </span>
              <span id="biomeLabel">Forest</span>
              <span id="fuelVal" style={{ color: '#b45309' }}>
                Fuel 100%
              </span>
              <span id="healthVal" className="hp-badge">
                HP 100%
              </span>
              <span id="cashVal" style={{ color: '#15803d' }}>
                Rs 0
              </span>
              <span id="metaInfo" style={{ color: '#0369a1' }}>
                0m | 0T
              </span>
            </div>
            <div className="top-right-actions">
              <button className="corner-btn refuel" id="btnRefuel" type="button">
                Refuel
              </button>
              <button className="corner-btn" id="btnRepair" type="button">
                Repair
              </button>
              <button className="corner-btn garage-top-btn btnGarageBind" id="btnTopGarage" type="button">
                Garage
              </button>
              <button className="corner-btn settings-btn" id="btnOpenSettings" type="button">
                ⚙ Settings
              </button>
            </div>
          </div>

          <div className="route-strip" id="routeStrip">
            <span className="mission-text" id="missionText">
              10 KM Highway
            </span>
            <span id="missionDist" style={{ color: '#fde047', whiteSpace: 'nowrap' }}>
              0.0/10km
            </span>
          </div>
          <div className="bus-stop-alert" id="busStopAlert" />
        </div>

        <div className="toast" id="toast">
          Tap START to ignite engine.
        </div>

        <div className="bottom-overlay">
          <div className="left-group">
            <div className="pedal clutch ground-only" id="pedalClutch">
              <div className="pedal-ticks" />
              <div className="pedal-fill" id="fillClutch" />
              <div className="pedal-top">▲</div>
              <div className="pedal-pct" id="pctClutch">
                0%
              </div>
              <div className="pedal-lbl">Clutch</div>
            </div>
            <div className="pedal brake" id="pedalPlaneBrake" style={{ display: 'none' }}>
              <div className="pedal-ticks" />
              <div className="pedal-fill" id="fillPlaneBrake" />
              <div className="pedal-top">▲</div>
              <div className="pedal-pct" id="pctPlaneBrake">
                0%
              </div>
              <div className="pedal-lbl">Brk/Rev</div>
            </div>

            <div className="steer-wheel-box ground-only" id="steerWheelBox">
              <div className="steer-lane-hdr">
                <span className="lane-side-lbl go">GO</span>
                <div className="lane-indicator" id="laneIndicator">
                  <div className="lane-indicator-dot" id="laneIndicatorDot" />
                </div>
                <span className="lane-side-lbl come">COME</span>
              </div>
              <div className="steer-wheel-area" id="steerWheelArea" role="slider" aria-label="Steering Wheel" aria-valuemin={-100} aria-valuemax={100} aria-valuenow={0}>
                <div className="steer-wheel-shadow" />
                <div className="steer-wheel-disc" id="steerWheelDisc">
                  <svg viewBox="0 0 140 140" className="steer-wheel-svg" aria-hidden="true">
                    <defs>
                      {/* Smooth dark nappa leather rim gradient */}
                      <radialGradient id="swRimGrad" cx="42%" cy="22%" r="78%">
                        <stop offset="0%" stopColor="#6b7280" />
                        <stop offset="22%" stopColor="#27272a" />
                        <stop offset="68%" stopColor="#111317" />
                        <stop offset="100%" stopColor="#050608" />
                      </radialGradient>
                      {/* Perforated leather texture for 9 & 3 o'clock grips */}
                      <pattern id="swPerfPat" width="4.2" height="4.2" patternUnits="userSpaceOnUse">
                        <rect width="4.2" height="4.2" fill="#181a1f" />
                        <circle cx="1.2" cy="1.2" r="0.72" fill="#050608" />
                        <circle cx="3.3" cy="3.3" r="0.72" fill="#050608" />
                        <circle cx="1.1" cy="1.0" r="0.22" fill="rgba(255,255,255,0.12)" />
                      </pattern>
                      {/* Brushed satin-chrome lower U-spoke & emblem */}
                      <linearGradient id="swChromeGrad" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#f8fafc" />
                        <stop offset="30%" stopColor="#cbd5e1" />
                        <stop offset="55%" stopColor="#64748b" />
                        <stop offset="78%" stopColor="#e2e8f0" />
                        <stop offset="100%" stopColor="#334155" />
                      </linearGradient>
                      <linearGradient id="swChromeVert" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#94a3b8" />
                        <stop offset="25%" stopColor="#f8fafc" />
                        <stop offset="75%" stopColor="#cbd5e1" />
                        <stop offset="100%" stopColor="#475569" />
                      </linearGradient>
                      {/* Sculpted matte-leather airbag hub */}
                      <radialGradient id="swHubGrad" cx="42%" cy="28%" r="72%">
                        <stop offset="0%" stopColor="#4b5563" />
                        <stop offset="38%" stopColor="#262930" />
                        <stop offset="78%" stopColor="#121418" />
                        <stop offset="100%" stopColor="#07080b" />
                      </radialGradient>
                    </defs>

                    {/* Lower sculpted brushed-chrome U-spoke */}
                    <path
                      d="M52 84 L88 84 L83 121 L57 121 Z"
                      fill="url(#swChromeVert)"
                      stroke="#0f172a"
                      strokeWidth="1.4"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M60 88 L80 88 L77 115 L63 115 Z"
                      fill="#0b0d11"
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth="0.9"
                    />

                    {/* Horizontal side spoke wings */}
                    <path
                      d="M15 58 L50 56 L50 80 L18 77 Z"
                      fill="url(#swHubGrad)"
                      stroke="#07080b"
                      strokeWidth="1.4"
                    />
                    <path
                      d="M125 58 L90 56 L90 80 L122 77 Z"
                      fill="url(#swHubGrad)"
                      stroke="#07080b"
                      strokeWidth="1.4"
                    />
                    {/* Satin chrome trim borders on side spokes */}
                    <path d="M18 59.5 L49 57.5" stroke="#cbd5e1" strokeWidth="1" opacity="0.65" />
                    <path d="M122 59.5 L91 57.5" stroke="#cbd5e1" strokeWidth="1" opacity="0.65" />

                    {/* Left multi-function control button pod */}
                    <rect x="20" y="61" width="21" height="14" rx="3.2" fill="#0d0f13" stroke="#94a3b8" strokeWidth="0.9" />
                    <rect x="22.5" y="63.3" width="5.2" height="4" rx="0.9" fill="#272a31" stroke="#64748b" strokeWidth="0.45" />
                    <rect x="29.5" y="63.3" width="8.5" height="4" rx="0.9" fill="#272a31" stroke="#cbd5e1" strokeWidth="0.5" />
                    <circle cx="33.7" cy="65.3" r="1.1" fill="#e2e8f0" />
                    <rect x="22.5" y="68.8" width="5.2" height="3.8" rx="0.9" fill="#272a31" stroke="#64748b" strokeWidth="0.45" />
                    <rect x="29.5" y="68.8" width="8.5" height="3.8" rx="0.9" fill="#272a31" stroke="#64748b" strokeWidth="0.45" />

                    {/* Right multi-function control button pod */}
                    <rect x="99" y="61" width="21" height="14" rx="3.2" fill="#0d0f13" stroke="#94a3b8" strokeWidth="0.9" />
                    <rect x="102" y="63.3" width="8.5" height="4" rx="0.9" fill="#272a31" stroke="#cbd5e1" strokeWidth="0.5" />
                    <circle cx="106.2" cy="65.3" r="1.1" fill="#e2e8f0" />
                    <rect x="112.2" y="63.3" width="5.2" height="4" rx="0.9" fill="#272a31" stroke="#64748b" strokeWidth="0.45" />
                    <rect x="102" y="68.8" width="8.5" height="3.8" rx="0.9" fill="#272a31" stroke="#64748b" strokeWidth="0.45" />
                    <rect x="112.2" y="68.8" width="5.2" height="3.8" rx="0.9" fill="#272a31" stroke="#64748b" strokeWidth="0.45" />

                    {/* Outer contoured dark leather rim */}
                    <circle cx="70" cy="70" r="57" fill="none" stroke="#040507" strokeWidth="19" />
                    <circle cx="70" cy="70" r="57" fill="none" stroke="url(#swRimGrad)" strokeWidth="16" />
                    {/* Subtle glossy top leather specular highlight */}
                    <path
                      d="M27 31 A57 57 0 0 1 113 31"
                      fill="none"
                      stroke="rgba(255,255,255,0.28)"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                    {/* Perforated leather grip bolsters at 9 & 3 o'clock */}
                    <path
                      d="M17.5 47 A57 57 0 0 0 17.5 93"
                      fill="none"
                      stroke="url(#swPerfPat)"
                      strokeWidth="15.5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M122.5 47 A57 57 0 0 1 122.5 93"
                      fill="none"
                      stroke="url(#swPerfPat)"
                      strokeWidth="15.5"
                      strokeLinecap="round"
                    />
                    {/* Inner rim shadow & leather contrast stitching */}
                    <circle cx="70" cy="70" r="49.5" fill="none" stroke="rgba(0,0,0,0.7)" strokeWidth="1.5" />
                    <circle
                      cx="70"
                      cy="70"
                      r="51.2"
                      fill="none"
                      stroke="rgba(203,213,225,0.38)"
                      strokeWidth="0.7"
                      strokeDasharray="2 2.2"
                    />
                    {/* Subtle outer rim highlight */}
                    <circle cx="70" cy="70" r="64.5" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />

                    {/* Sculpted rounded center airbag hub */}
                    <path
                      d="M44 57 C44 45 96 45 96 57 C99 68 95 92 70 94 C45 92 41 68 44 57 Z"
                      fill="#050608"
                      transform="translate(0, 2)"
                      opacity="0.7"
                    />
                    <path
                      d="M44 57 C44 45 96 45 96 57 C99 68 95 92 70 94 C45 92 41 68 44 57 Z"
                      fill="url(#swHubGrad)"
                      stroke="#475569"
                      strokeWidth="1.2"
                    />
                    {/* Upper hub seam arc */}
                    <path
                      d="M47 56 C52 48.5 88 48.5 93 56"
                      fill="none"
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth="1.1"
                    />
                    {/* Tiny horn embossed marks */}
                    <circle cx="49" cy="64" r="1.4" fill="none" stroke="#64748b" strokeWidth="0.7" />
                    <circle cx="91" cy="64" r="1.4" fill="none" stroke="#64748b" strokeWidth="0.7" />
                    {/* Subtle AIRBAG engraving */}
                    <text
                      x="70"
                      y="88.5"
                      textAnchor="middle"
                      fontSize="4.6"
                      fontWeight="700"
                      letterSpacing="0.9"
                      fill="rgba(148,163,184,0.48)"
                    >
                      AIRBAG
                    </text>

                    {/* Center chrome circular emblem ring with 3-pointed star */}
                    <circle cx="70" cy="69" r="12.5" fill="#090b0f" stroke="url(#swChromeGrad)" strokeWidth="2.1" />
                    <circle cx="70" cy="69" r="10.2" fill="none" stroke="rgba(0,0,0,0.65)" strokeWidth="0.8" />
                    <g fill="url(#swChromeGrad)" stroke="#0f172a" strokeWidth="0.45" strokeLinejoin="round">
                      <path d="M70 57.6 L71.9 67.6 L70 69 L68.1 67.6 Z" />
                      <path d="M60.1 74.7 L68.2 68.1 L70 69 L69.8 70.9 Z" />
                      <path d="M79.9 74.7 L70.2 70.9 L70 69 L71.8 68.1 Z" />
                    </g>
                    <circle cx="70" cy="69" r="1.4" fill="#f8fafc" opacity="0.8" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          <div className="bottom-center">
            <div className="clutch-cockpit" id="cockpitPanel">
              <canvas id="speedoCanvas" width={180} height={180} />
              <div className="adv-readout ground-only" id="advReadout">
                <div className="adv-bar-row">
                  <span>GEAR</span>
                  <span className="val" id="advGearVal">
                    N
                  </span>
                </div>
                <div className="adv-bar-row">
                  <span>BOOST</span>
                  <span className="val" id="advBoostVal">
                    0.0b
                  </span>
                </div>
                <div className="adv-bar-row">
                  <span>TEMP</span>
                  <span className="val" id="advTempVal">
                    82°C
                  </span>
                </div>
                <div className="adv-bar-row">
                  <span>TUNE</span>
                  <span className="val" id="advTuneVal">
                    ECO
                  </span>
                </div>
              </div>
              <div className="flight-inst-box" id="flightInstBox">
                <div className="f-row">
                  <span>ALT</span>
                  <span className="f-val" id="fAltVal">
                    0 ft
                  </span>
                </div>
                <div className="f-row">
                  <span>SPD</span>
                  <span className="f-val" id="fSpdVal">
                    0 kts
                  </span>
                </div>
                <div className="f-row">
                  <span>VSI</span>
                  <span className="f-val" id="fVsiVal">
                    0 fpm
                  </span>
                </div>
                <div className="f-row">
                  <span>PITCH</span>
                  <span className="f-val" id="fPitchVal">
                    0°
                  </span>
                </div>
              </div>
              <div className="simple-only-grid ground-only">
                <button className="c-btn start-off btnStartBind" type="button">
                  START
                </button>
                <button className="c-btn horn btnHornBind" type="button">
                  HORN
                </button>
                <button className="c-btn btnCamViewBind" type="button">
                  🎥 INT
                </button>
                <button className="c-btn btnDriveBind" type="button">
                  4x2
                </button>
              </div>
              <div className="adv-ctrl-extra ground-only">
                <button className="c-btn icon-btn start-off btnStartBind" type="button" aria-label="Ignition">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2v10" />
                    <path d="M18.4 6.6a9 9 0 1 1-12.8 0" />
                  </svg>
                  <span>IGN</span>
                </button>
                <button className="c-btn icon-btn" id="btnBeam" type="button" aria-label="Headlight">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10 6a6 6 0 0 1 0 12H7a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3z" />
                    <path d="M16 8l4-1.5" />
                    <path d="M16 12h5" />
                    <path d="M16 16l4 1.5" />
                  </svg>
                  <span id="lblBeamAdv">LOW</span>
                </button>
                <button className="c-btn icon-btn" id="btnParkBrake" type="button" aria-label="Handbrake Parking">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M9.5 16V8h3.2a2.5 2.5 0 0 1 0 5H9.5" />
                  </svg>
                  <span>PARK</span>
                </button>
                <button className="c-btn icon-btn btnCamViewBind" type="button" aria-label="Interior Camera">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9" />
                    <circle cx="12" cy="12" r="2.5" />
                    <path d="M3.5 11h6" />
                    <path d="M14.5 11h6" />
                    <path d="M12 14.5V21" />
                  </svg>
                  <span>INT</span>
                </button>
                <button className="c-btn icon-btn horn btnHornBind" type="button" aria-label="Horn" style={{ gridColumn: 'span 2' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                    <path d="M18.8 5.2a9.5 9.5 0 0 1 0 13.6" />
                  </svg>
                  <span>HORN</span>
                </button>
              </div>
              <div className="flight-ctrl-grid">
                <button className="c-btn start-off btnStartBind" type="button">
                  ENG
                </button>
                <button className="c-btn active-green" id="btnLandingGear" type="button">
                  GEAR:DN
                </button>
                <button className="c-btn" id="btnFlaps" type="button">
                  FLAP:0°
                </button>
                <button className="c-btn" id="btnSpoiler" type="button">
                  AIRBRK
                </button>
                <button className="c-btn" id="btnAfterburner" type="button">
                  BOOST
                </button>
                <button className="c-btn" id="btnAutoPilot" type="button">
                  AP:OFF
                </button>
                <button className="c-btn" id="btnAutoLevel" type="button">
                  LVL
                </button>
                <button className="c-btn btnCamViewBind" type="button">
                  🎥 INT
                </button>
                <button className="c-btn btnGarageBind" type="button">
                  Hangar
                </button>
              </div>
            </div>
          </div>

          <div className="right-group">
            <div className="pedal brake ground-only" id="pedalBrake">
              <div className="pedal-ticks" />
              <div className="pedal-fill" id="fillBrake" />
              <div className="pedal-top">▲</div>
              <div className="pedal-pct" id="pctBrake">
                0%
              </div>
              <div className="pedal-lbl">Brake</div>
            </div>
            <div className="pedal race ground-only" id="pedalGas">
              <div className="pedal-ticks" />
              <div className="pedal-fill" id="fillGas" />
              <div className="pedal-top">▲</div>
              <div className="pedal-pct" id="pctGas">
                0%
              </div>
              <div className="pedal-lbl">Race</div>
            </div>
            <div className="shifter-box ground-only" id="shifterBox">
              <div className="shifter-top-row">
                <span className="shifter-title" id="shifterTitle">
                  H-Gear (Clutch)
                </span>
                <button className="range-btn" id="btnRange" type="button">
                  LO 1-5
                </button>
              </div>
              <div className="h-gate-area" id="hGate">
                <span className="h-bolt tl" />
                <span className="h-bolt tr" />
                <span className="h-bolt bl" />
                <span className="h-bolt br" />
                <div className="h-slot-v" style={{ left: '20%' }} />
                <div className="h-slot-v" style={{ left: '50%' }} />
                <div className="h-slot-v" style={{ left: '80%' }} />
                <div className="h-slot-h" />
                <div className="h-boot" />
                <div className="h-gear-label" data-slot="1" style={{ left: '20%', top: '18%' }}>
                  1
                </div>
                <div className="h-gear-label" data-slot="3" style={{ left: '50%', top: '18%' }}>
                  3
                </div>
                <div className="h-gear-label" data-slot="5" style={{ left: '80%', top: '18%' }}>
                  5
                </div>
                <div className="h-gear-label neutral-lbl active" data-slot="0" style={{ left: '50%', top: '50%' }}>
                  N
                </div>
                <div className="h-gear-label" data-slot="2" style={{ left: '20%', top: '82%' }}>
                  2
                </div>
                <div className="h-gear-label" data-slot="4" style={{ left: '50%', top: '82%' }}>
                  4
                </div>
                <div className="h-gear-label" data-slot="-1" style={{ left: '80%', top: '82%' }}>
                  R
                </div>
                <div className="h-shaft" id="hShaft" />
                <div className="h-knob" id="hKnob" style={{ left: '50%', top: '50%' }}>
                  N
                </div>
              </div>
            </div>
            <div className="pedal throttle" id="pedalThrottle" style={{ display: 'none' }}>
              <div className="pedal-ticks" />
              <div className="pedal-fill" id="fillThrottle" />
              <div className="pedal-top">MAX</div>
              <div className="pedal-pct" id="pctThrottle">
                0%
              </div>
              <div className="pedal-lbl">Throttle</div>
            </div>
            <div className="flight-yoke-box" id="flightYokeBox">
              <div className="stick-header">
                <span>PITCH 3D</span>
                <span className="stick-pitch-pill" id="stickPitchPill">
                  0°
                </span>
              </div>
              <div className="stick-housing" id="flightStickHousing" role="slider" aria-label="Airplane Pitch Control Stick" aria-valuemin={-100} aria-valuemax={100} aria-valuenow={0}>
                <div className="stick-zone-lbl top">▲ CLIMB UP</div>
                <div className="stick-rail" />
                <div className="stick-ticks">
                  <div className="stick-tick-row"><span className="stick-tick up" /><span className="stick-tick up" /></div>
                  <div className="stick-tick-row"><span className="stick-tick" /><span className="stick-tick" /></div>
                  <div className="stick-tick-row"><span className="stick-tick mid" /><span className="stick-tick mid" /></div>
                  <div className="stick-tick-row"><span className="stick-tick" /><span className="stick-tick" /></div>
                  <div className="stick-tick-row"><span className="stick-tick dn" /><span className="stick-tick dn" /></div>
                </div>
                <div className="stick-boot" />
                <div className="stick-shaft" />
                <div className="stick-handle" id="flightStickHandle">
                  <div className="stick-led-ring" />
                  <div className="stick-grip-center">
                    <div className="stick-ridge" />
                    <div className="stick-handle-lbl">HOLD</div>
                    <div className="stick-ridge" />
                  </div>
                  <div className="stick-thumb-cap" />
                </div>
                <div className="stick-zone-lbl bot">▼ DIVE DOWN</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* GARAGE & HANGAR MODAL (Vehicles + Preview + Trailer/Load + Missions) */}
      <div className="modal-backdrop" id="settingsModal">
        <div className="modal">
          <div className="modal-header">
            <h3 id="garageModalTitle">Garage &amp; Hangar (34 Vehicles)</h3>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                className="c-btn"
                id="btnCloseSettings"
                type="button"
                style={{ background: '#0284c7', color: '#fff', borderColor: '#0369a1' }}
              >
                Done
              </button>
            </div>
          </div>
          <div className="modal-body">
            <div className="setting-card">
              <div className="setting-title">
                <span>Select Vehicle / Aeroplane (Naam par tap karein, side me photo dekhein)</span>
              </div>
              <div className="cat-tabs" id="catTabs">
                <button className="cat-tab active" data-cat="truck" type="button">
                  Trucks (7)
                </button>
                <button className="cat-tab" data-cat="car" type="button">
                  Cars (6)
                </button>
                <button className="cat-tab" data-cat="bus" type="button">
                  Buses (6)
                </button>
                <button className="cat-tab" data-cat="tractor" type="button">
                  Tractors (4)
                </button>
                <button className="cat-tab" data-cat="bike" type="button">
                  Bikes (7)
                </button>
                <button className="cat-tab" data-cat="plane" type="button">
                  Planes (4)
                </button>
              </div>
              <div className="garage-veh-layout">
                <div className="veh-grid" id="vehGrid" />
                <div className="veh-preview-panel">
                  <div className="preview-canvas-wrap">
                    <canvas id="garagePreviewCanvas" width={420} height={240} />
                    <span className="preview-cat-chip" id="previewCatChip">
                      TRUCK
                    </span>
                  </div>
                  <div>
                    <div className="preview-title" id="previewVehName">
                      Indian Art Truck
                    </div>
                    <div className="preview-sub" id="previewVehSub">
                      10-Speed | Taj &amp; Folk Art
                    </div>
                  </div>
                  <div className="preview-specs">
                    <div className="spec-box">
                      <div className="spec-lbl" id="specLbl1">
                        Gears
                      </div>
                      <div className="spec-val" id="specVal1">
                        10-Speed
                      </div>
                    </div>
                    <div className="spec-box">
                      <div className="spec-lbl" id="specLbl2">
                        Weight
                      </div>
                      <div className="spec-val" id="specVal2">
                        6.5 Ton
                      </div>
                    </div>
                    <div className="spec-box">
                      <div className="spec-lbl" id="specLbl3">
                        Max RPM
                      </div>
                      <div className="spec-val" id="specVal3">
                        3500
                      </div>
                    </div>
                    <div className="spec-box">
                      <div className="spec-lbl" id="specLbl4">
                        Power
                      </div>
                      <div className="spec-val" id="specVal4">
                        High Torque
                      </div>
                    </div>
                  </div>
                  <button className="preview-select-btn is-current" id="btnSelectPreviewVeh" type="button">
                    CURRENTLY ACTIVE
                  </button>
                </div>
              </div>
            </div>

            <div className="setting-card">
              <div className="setting-title">
                <span>Trailer / Trolley (Trucks &amp; Tractors)</span>
                <span id="trailerNote" style={{ color: '#64748b' }}>
                  Attachable
                </span>
              </div>
              <div className="trailer-opts">
                <button className="tr-btn active" data-trailer="none" type="button">
                  No Trailer
                </button>
                <button className="tr-btn" data-trailer="trolley" type="button">
                  Desi Trolley (+2.5T)
                </button>
                <button className="tr-btn" data-trailer="container" type="button">
                  Container (+6T)
                </button>
              </div>
              <div style={{ marginTop: '8px' }}>
                <div className="setting-title" style={{ marginBottom: '2px' }}>
                  <span>Cargo Load Weight:</span>
                  <span id="weightLabel" style={{ color: '#ea580c' }}>
                    0 Ton
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={5}
                  defaultValue={0}
                  style={{ width: '100%', accentColor: '#ea580c' }}
                  id="weightSlider"
                />
              </div>
            </div>

            <div className="setting-card">
              <div className="setting-title">
                <span>Game Mode &amp; Missions (58+ Total)</span>
                <div style={{ display: 'flex', gap: '5px' }}>
                  <button className="c-btn" id="btnModeFree" type="button">
                    Free Ride
                  </button>
                  <button
                    className="c-btn"
                    id="btnModeMission"
                    type="button"
                    style={{ background: '#16a34a', color: '#fff', borderColor: '#15803d' }}
                  >
                    Missions
                  </button>
                </div>
              </div>
              <div id="modalMissionDesc" style={{ fontSize: '11px', color: '#0f172a', fontWeight: 700 }} />
              <div className="mission-list" id="missionList" />
            </div>
          </div>
        </div>
      </div>

      {/* DEDICATED SETTINGS MODAL */}
      <div className="modal-backdrop" id="settingsPopup">
        <div className="modal modal-compact">
          <div className="modal-header">
            <h3>⚙ Settings</h3>
            <button
              className="c-btn"
              id="btnCloseSettingsPopup"
              type="button"
              style={{ background: '#0284c7', color: '#fff', borderColor: '#0369a1' }}
            >
              Done
            </button>
          </div>
          <div className="modal-body">
            <div className="setting-card">
              <div className="setting-title">
                <span>Control Panel (Road Vehicles)</span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button className="c-btn" id="btnCtrlSimple" type="button">
                    Simple
                  </button>
                  <button className="c-btn" id="btnCtrlAdvance" type="button">
                    Advance
                  </button>
                </div>
              </div>
              <div id="ctrlPanelDesc" style={{ fontSize: '11px', color: '#475569', fontWeight: 600 }}>
                Simple: Classic pedals, speedometer &amp; H-gear shifter.
              </div>
            </div>

            <div className="setting-card">
              <div className="setting-title">
                <span>Game &amp; Driving Settings</span>
              </div>
              <div className="settings-grid">
                <button className="c-btn btnSoundBind" type="button">
                  Sound ON
                </button>
                <button className="c-btn btnWeatherBind" type="button">
                  Day
                </button>
                <button className="c-btn btnDriveBind" type="button">
                  4x2
                </button>
                <button className="c-btn btnCamViewBind" type="button">
                  🎥 INT
                </button>
                <button className="c-btn" id="btnSetWiper" type="button">
                  Wiper OFF
                </button>
                <button className="c-btn" id="btnSetBeam" type="button">
                  Beam: LOW
                </button>
                <button className="c-btn" id="btnSetTune" type="button">
                  Tune: ECO
                </button>
                <button className="c-btn" id="btnCruise" type="button">
                  CRUISE
                </button>
                <button className="c-btn" id="btnJake" type="button">
                  JAKE BRK
                </button>
                <button className="c-btn" id="btnHazard" type="button">
                  HAZARD
                </button>
                <button className="c-btn" id="btnCamReset" type="button" style={{ gridColumn: '1 / -1' }}>
                  Reset Camera View
                </button>
                <button
                  className="c-btn"
                  id="btnWatchAdBonus"
                  type="button"
                  style={{ display: 'none', gridColumn: '1 / -1', background: '#16a34a', color: '#fff', borderColor: '#15803d' }}
                >
                  🎁 Watch Ad (+Rs 250 Bonus)
                </button>
              </div>
            </div>

            <div className="setting-card">
              <div className="setting-title">
                <span>Saved Progress (Auto-Saved)</span>
                <button className="c-btn reset-prog-btn" id="btnResetProgress" type="button">
                  Reset Progress
                </button>
              </div>
              <div className="progress-stats-grid">
                <div className="prog-stat">
                  <div className="prog-stat-lbl">Best Speed</div>
                  <div className="prog-stat-val" id="statBestSpd">0 km/h</div>
                </div>
                <div className="prog-stat">
                  <div className="prog-stat-lbl">Total Drive</div>
                  <div className="prog-stat-val" id="statTotalKm">0.0 km</div>
                </div>
                <div className="prog-stat">
                  <div className="prog-stat-lbl">Missions</div>
                  <div className="prog-stat-val" id="statMissions">0</div>
                </div>
                <div className="prog-stat">
                  <div className="prog-stat-lbl">Cash</div>
                  <div className="prog-stat-val" id="statCash">Rs 0</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
