export type InterstitialState = 'loading' | 'opened' | 'closed' | 'failed';
export type RewardedState = 'loading' | 'opened' | 'closed' | 'rewarded' | 'failed';

interface PlaygamaEventNames {
  INTERSTITIAL_STATE_CHANGED?: string;
  REWARDED_STATE_CHANGED?: string;
  AUDIO_STATE_CHANGED?: string;
  PAUSE_STATE_CHANGED?: string;
}

interface PlaygamaBridge {
  EVENT_NAME?: PlaygamaEventNames;
  initialize: () => Promise<void>;
  setGameLoadingProgress?: (progress: number) => void;
  platform: {
    id?: string;
    language?: string;
    isAudioEnabled?: boolean;
    sendMessage?: (message: string, options?: Record<string, unknown>) => Promise<void> | void;
    on?: (eventName: string, handler: (...args: unknown[]) => void) => void;
    off?: (eventName: string, handler: (...args: unknown[]) => void) => void;
  };
  advertisement: {
    isInterstitialSupported?: boolean;
    isRewardedSupported?: boolean;
    minimumDelayBetweenInterstitial?: number;
    showInterstitial?: (placement?: string) => void;
    showRewarded?: (placement?: string) => void;
    on?: (eventName: string, handler: (...args: unknown[]) => void) => void;
    off?: (eventName: string, handler: (...args: unknown[]) => void) => void;
  };
}

declare global {
  interface Window {
    bridge?: PlaygamaBridge;
  }
}

export interface PlaygamaCallbacks {
  onAudioChange?: (enabled: boolean) => void;
  onPauseChange?: (paused: boolean) => void;
  onRewardedSupportChange?: (supported: boolean) => void;
}

// Player-friendly ad pacing (zero spam)
const FIRST_AD_GRACE_MS = 90_000; // First 1.5 minutes completely ad-free
const INTERSTITIAL_COOLDOWN_MS = 120_000; // At least 2 minutes between interstitials

let initialized = false;
let gameReadySent = false;
let gameplayActive = false;
let adInProgress = false;
let sessionStartMs = Date.now();
let lastInterstitialMs = 0;

let activeRewardedCallback: (() => void) | null = null;
let activeRewardedFallback: (() => void) | null = null;
let activeRewardedGranted = false;
let activeRewardedSettled = false;

let storedCallbacks: PlaygamaCallbacks = {};
let audioHandler: ((enabled: unknown) => void) | null = null;
let pauseHandler: ((paused: unknown) => void) | null = null;
let interstitialHandler: ((state: unknown) => void) | null = null;
let rewardedHandler: ((state: unknown) => void) | null = null;

function getBridge(): PlaygamaBridge | null {
  if (typeof window === 'undefined') return null;
  return window.bridge ?? null;
}

function getEventNames(b: PlaygamaBridge) {
  return {
    interstitial: b.EVENT_NAME?.INTERSTITIAL_STATE_CHANGED ?? 'interstitial_state_changed',
    rewarded: b.EVENT_NAME?.REWARDED_STATE_CHANGED ?? 'rewarded_state_changed',
    audio: b.EVENT_NAME?.AUDIO_STATE_CHANGED ?? 'audio_state_changed',
    pause: b.EVENT_NAME?.PAUSE_STATE_CHANGED ?? 'pause_state_changed',
  };
}

function settleRewardedFallback(): void {
  if (activeRewardedSettled) return;
  activeRewardedSettled = true;
  const fallback = activeRewardedFallback;
  activeRewardedCallback = null;
  activeRewardedFallback = null;
  activeRewardedGranted = false;
  if (fallback) fallback();
}

export async function initPlaygamaBridge(callbacks: PlaygamaCallbacks): Promise<void> {
  storedCallbacks = callbacks;
  sessionStartMs = Date.now();

  const b = getBridge();
  if (!b || typeof b.initialize !== 'function') {
    callbacks.onRewardedSupportChange?.(false);
    return;
  }

  if (initialized) {
    callbacks.onRewardedSupportChange?.(Boolean(b.advertisement?.isRewardedSupported));
    return;
  }

  try {
    // Safety timeout so offline / blocked CDN never stalls loading screen
    await Promise.race([
      b.initialize(),
      new Promise<void>((resolve) => window.setTimeout(resolve, 3500)),
    ]);
  } catch {
    callbacks.onRewardedSupportChange?.(false);
    return;
  }

  initialized = true;
  const ev = getEventNames(b);

  if (typeof b.platform?.isAudioEnabled === 'boolean') {
    storedCallbacks.onAudioChange?.(b.platform.isAudioEnabled);
  }
  storedCallbacks.onRewardedSupportChange?.(Boolean(b.advertisement?.isRewardedSupported));

  audioHandler = (isEnabled: unknown) => {
    if (typeof isEnabled === 'boolean') {
      storedCallbacks.onAudioChange?.(isEnabled);
    }
  };
  pauseHandler = (isPaused: unknown) => {
    if (typeof isPaused === 'boolean') {
      storedCallbacks.onPauseChange?.(isPaused);
    }
  };
  interstitialHandler = (rawState: unknown) => {
    const state = String(rawState) as InterstitialState;
    if (state === 'loading' || state === 'opened') {
      adInProgress = true;
      if (state === 'opened') {
        storedCallbacks.onPauseChange?.(true);
        storedCallbacks.onAudioChange?.(false);
      }
    } else if (state === 'closed' || state === 'failed') {
      adInProgress = false;
      storedCallbacks.onPauseChange?.(false);
      if (b.platform?.isAudioEnabled !== false) {
        storedCallbacks.onAudioChange?.(true);
      }
    }
  };
  rewardedHandler = (rawState: unknown) => {
    const state = String(rawState) as RewardedState;
    if (state === 'loading' || state === 'opened') {
      adInProgress = true;
      if (state === 'opened') {
        storedCallbacks.onPauseChange?.(true);
        storedCallbacks.onAudioChange?.(false);
      }
    } else if (state === 'rewarded') {
      // Strictly grant reward ONLY on 'rewarded' state per Playgama guidelines
      if (!activeRewardedGranted && activeRewardedCallback) {
        activeRewardedGranted = true;
        activeRewardedSettled = true;
        const cb = activeRewardedCallback;
        activeRewardedCallback = null;
        activeRewardedFallback = null;
        cb();
      }
    } else if (state === 'closed' || state === 'failed') {
      adInProgress = false;
      storedCallbacks.onPauseChange?.(false);
      if (b.platform?.isAudioEnabled !== false) {
        storedCallbacks.onAudioChange?.(true);
      }
      if (!activeRewardedGranted && state === 'failed') {
        settleRewardedFallback();
      } else {
        activeRewardedCallback = null;
        activeRewardedFallback = null;
        activeRewardedGranted = false;
        activeRewardedSettled = false;
      }
    }
  };

  try {
    b.platform?.on?.(ev.audio, audioHandler);
    b.platform?.on?.(ev.pause, pauseHandler);
    b.advertisement?.on?.(ev.interstitial, interstitialHandler);
    b.advertisement?.on?.(ev.rewarded, rewardedHandler);
  } catch {
    // ignore listener errors on partial environments
  }
}

export function disposePlaygamaBridge(): void {
  const b = getBridge();
  if (!b || !initialized) return;
  const ev = getEventNames(b);
  try {
    if (audioHandler) b.platform?.off?.(ev.audio, audioHandler);
    if (pauseHandler) b.platform?.off?.(ev.pause, pauseHandler);
    if (interstitialHandler) b.advertisement?.off?.(ev.interstitial, interstitialHandler);
    if (rewardedHandler) b.advertisement?.off?.(ev.rewarded, rewardedHandler);
  } catch {
    // ignore
  }
  audioHandler = null;
  pauseHandler = null;
  interstitialHandler = null;
  rewardedHandler = null;
  activeRewardedCallback = null;
  activeRewardedFallback = null;
  initialized = false;
}

export function reportLoadingProgress(progress: number): void {
  const b = getBridge();
  if (!b || !initialized || typeof b.setGameLoadingProgress !== 'function') return;
  try {
    b.setGameLoadingProgress(Math.max(0, Math.min(100, Math.round(progress))));
  } catch {
    // ignore
  }
}

export function sendGameReady(): void {
  if (gameReadySent) return;
  const b = getBridge();
  if (!b || !initialized) return;
  gameReadySent = true;
  try {
    b.platform?.sendMessage?.('game_ready');
  } catch {
    // ignore
  }
}

export function sendGameplayStart(): void {
  if (gameplayActive) return;
  const b = getBridge();
  if (!b || !initialized) return;
  gameplayActive = true;
  try {
    b.platform?.sendMessage?.('gameplay_started');
  } catch {
    // ignore
  }
}

export function sendGameplayStop(): void {
  if (!gameplayActive) return;
  const b = getBridge();
  if (!b || !initialized) return;
  gameplayActive = false;
  try {
    b.platform?.sendMessage?.('gameplay_stopped');
  } catch {
    // ignore
  }
}

export function isRewardedAdSupported(): boolean {
  const b = getBridge();
  return Boolean(initialized && b?.advertisement?.isRewardedSupported && typeof b.advertisement?.showRewarded === 'function');
}

/**
 * Player-friendly interstitial ad:
 * - Only triggered at natural pauses (mission complete / engine repair)
 * - First 90 seconds ad-free
 * - Minimum 120s cooldown between interstitials
 * - Silently skips if unsupported, offline, or already showing an ad
 */
export function showFriendlyInterstitial(placementId: string): boolean {
  const b = getBridge();
  if (!b || !initialized || adInProgress) return false;
  if (!b.advertisement?.isInterstitialSupported || typeof b.advertisement?.showInterstitial !== 'function') return false;

  const now = Date.now();
  if (now - sessionStartMs < FIRST_AD_GRACE_MS) return false;
  if (lastInterstitialMs > 0 && now - lastInterstitialMs < INTERSTITIAL_COOLDOWN_MS) return false;

  try {
    lastInterstitialMs = now;
    adInProgress = true;
    b.advertisement.showInterstitial(placementId);
    return true;
  } catch {
    adInProgress = false;
    return false;
  }
}

/**
 * Opt-in rewarded ad:
 * - Strictly grants reward ONLY when Playgama emits 'rewarded'
 * - If platform does not support rewarded ads or fails, runs onUnavailable immediately
 *   so the player is never blocked or frustrated.
 */
export function showRewardedAd(
  placementId: string,
  onReward: () => void,
  onUnavailable?: () => void
): boolean {
  const b = getBridge();
  if (
    !b ||
    !initialized ||
    adInProgress ||
    !b.advertisement?.isRewardedSupported ||
    typeof b.advertisement?.showRewarded !== 'function'
  ) {
    onUnavailable?.();
    return false;
  }

  activeRewardedCallback = onReward;
  activeRewardedFallback = onUnavailable ?? null;
  activeRewardedGranted = false;
  activeRewardedSettled = false;

  try {
    adInProgress = true;
    b.advertisement.showRewarded(placementId);
    return true;
  } catch {
    adInProgress = false;
    settleRewardedFallback();
    return false;
  }
}
