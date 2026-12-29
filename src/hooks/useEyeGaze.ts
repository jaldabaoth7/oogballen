import { useEffect, useRef, useState, useCallback, RefObject } from 'react';
import { useMotionValue, useSpring, useReducedMotion, MotionValue } from 'framer-motion';
import { eyeSound } from '../utils/eyeAudio';

export type GyroStatus = 'unsupported' | 'prompt' | 'active' | 'denied';
export type EyeMood =
  | 'watching'
  | 'startled'
  | 'hypnotized'
  | 'squinting'
  | 'drowsy'
  | 'crying';

export interface EyeGazeController {
  gazeX: MotionValue<number>;
  gazeY: MotionValue<number>;
  pupilScale: MotionValue<number>;
  gravityTiltX: MotionValue<number>;
  pointerX: MotionValue<number>;
  pointerY: MotionValue<number>;
  gyroStatus: GyroStatus;
  mood: EyeMood;
  startleCount: number;
  requestGyroscope: () => Promise<void>;
  disableGyroscope: () => void;
  setHypnotized: (active: boolean) => void;
  pulsePupil: (targetScale?: number) => void;
}

interface DeviceOrientationEventiOS extends DeviceOrientationEvent {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export function useEyeGaze(
  eyeRef: RefObject<HTMLDivElement | null>,
  options: { spotlightActive: boolean; isRaining: boolean }
): EyeGazeController {
  const prefersReducedMotion = useReducedMotion();

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rawPupil = useMotionValue(1);
  const rawGravityX = useMotionValue(0);
  const pointerX = useMotionValue(-400);
  const pointerY = useMotionValue(-400);

  const gazeX = useSpring(rawX, { stiffness: 120, damping: 18, mass: 0.72 });
  const gazeY = useSpring(rawY, { stiffness: 120, damping: 18, mass: 0.72 });
  const pupilScale = useSpring(rawPupil, { stiffness: 105, damping: 16, mass: 0.85 });
  const gravityTiltX = useSpring(rawGravityX, { stiffness: 75, damping: 20 });

  const [gyroStatus, setGyroStatus] = useState<GyroStatus>('unsupported');
  const [mood, setMood] = useState<EyeMood>('watching');
  const [startleCount, setStartleCount] = useState(0);

  const lastPointerMoveRef = useRef<number>(Date.now());
  const lastPointerPosRef = useRef<{ x: number; y: number; t: number }>({
    x: 0,
    y: 0,
    t: Date.now(),
  });
  const gyroEnabledRef = useRef<boolean>(false);
  const hypnotizedRef = useRef<boolean>(false);
  const startledUntilRef = useRef<number>(0);
  const staringSinceRef = useRef<number | null>(null);
  const spotlightRef = useRef<boolean>(options.spotlightActive);
  const rainingRef = useRef<boolean>(options.isRaining);

  spotlightRef.current = options.spotlightActive;
  rainingRef.current = options.isRaining;

  // Detect gyroscope availability
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('DeviceOrientationEvent' in window) {
      setGyroStatus('prompt');
    } else {
      setGyroStatus('unsupported');
    }
  }, []);

  const triggerStartle = useCallback(() => {
    const now = Date.now();
    if (now < startledUntilRef.current) return;
    startledUntilRef.current = now + 1150;
    setMood('startled');
    setStartleCount((c) => c + 1);
    rawPupil.set(1.42);
    window.setTimeout(() => {
      if (!hypnotizedRef.current) {
        rawPupil.set(spotlightRef.current ? 0.68 : 1.0);
        setMood(rainingRef.current ? 'crying' : 'watching');
      }
    }, 950);
  }, [rawPupil]);

  const handleOrientation = useCallback(
    (event: DeviceOrientationEvent) => {
      if (!gyroEnabledRef.current) return;
      const gamma = event.gamma;
      const beta = event.beta;
      if (gamma === null || beta === null) return;

      const normX = Math.max(-1, Math.min(1, gamma / 32));
      const normY = Math.max(-1, Math.min(1, (beta - 46) / 34));

      rawX.set(normX);
      rawY.set(normY);
      rawGravityX.set(normX);
      lastPointerMoveRef.current = Date.now();
      eyeSound.modulateGaze(normX, normY, hypnotizedRef.current);

      if (!hypnotizedRef.current && Date.now() > startledUntilRef.current) {
        const dist = Math.hypot(normX, normY);
        rawPupil.set(spotlightRef.current ? 0.66 + dist * 0.25 : 0.96 + dist * 0.16);
      }
    },
    [rawGravityX, rawPupil, rawX, rawY]
  );

  const handleMotion = useCallback(
    (event: DeviceMotionEvent) => {
      if (!gyroEnabledRef.current) return;
      const acc = event.accelerationIncludingGravity;
      if (!acc) return;
      const total = Math.hypot(acc.x ?? 0, acc.y ?? 0, acc.z ?? 0);
      if (total > 23) {
        triggerStartle();
      }
    },
    [triggerStartle]
  );

  const requestGyroscope = useCallback(async () => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setGyroStatus('unsupported');
      return;
    }
    try {
      const DeviceOrientationCtor = window.DeviceOrientationEvent as unknown as DeviceOrientationEventiOS;
      if (typeof DeviceOrientationCtor?.requestPermission === 'function') {
        const result = await DeviceOrientationCtor.requestPermission();
        if (result !== 'granted') {
          setGyroStatus('denied');
          return;
        }
      }
      gyroEnabledRef.current = true;
      setGyroStatus('active');
      window.addEventListener('deviceorientation', handleOrientation, true);
      window.addEventListener('devicemotion', handleMotion, true);
    } catch {
      setGyroStatus('denied');
    }
  }, [handleMotion, handleOrientation]);

  const disableGyroscope = useCallback(() => {
    gyroEnabledRef.current = false;
    window.removeEventListener('deviceorientation', handleOrientation, true);
    window.removeEventListener('devicemotion', handleMotion, true);
    rawGravityX.set(0);
    setGyroStatus('prompt');
  }, [handleMotion, handleOrientation, rawGravityX]);

  useEffect(() => {
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation, true);
      window.removeEventListener('devicemotion', handleMotion, true);
    };
  }, [handleMotion, handleOrientation]);

  // Desktop & touch pointer gaze + velocity startle + staring-contest detection
  useEffect(() => {
    if (prefersReducedMotion) return;

    const handlePointerMove = (e: PointerEvent) => {
      pointerX.set(e.clientX);
      pointerY.set(e.clientY);

      if (gyroEnabledRef.current) return;
      const el = eyeRef.current;
      if (!el) return;

      const now = Date.now();
      const dt = Math.max(8, now - lastPointerPosRef.current.t);
      const speed = Math.hypot(
        e.clientX - lastPointerPosRef.current.x,
        e.clientY - lastPointerPosRef.current.y
      ) / dt;
      lastPointerPosRef.current = { x: e.clientX, y: e.clientY, t: now };

      // Fast cursor whip startles the eye!
      if (speed > 4.2 && !hypnotizedRef.current) {
        triggerStartle();
      }

      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const dx = e.clientX - centerX;
      const dy = e.clientY - centerY;
      const radius = Math.max(window.innerWidth, window.innerHeight) * 0.4;

      const nx = Math.tanh((dx / radius) * 1.55);
      const ny = Math.tanh((dy / radius) * 1.55);

      rawX.set(nx);
      rawY.set(ny);
      lastPointerMoveRef.current = now;
      eyeSound.modulateGaze(nx, ny, hypnotizedRef.current);

      const pixelDist = Math.hypot(dx, dy);
      const nearPupil = pixelDist < rect.width * 0.12;
      if (nearPupil) {
        if (staringSinceRef.current === null) {
          staringSinceRef.current = now;
        }
      } else {
        staringSinceRef.current = null;
      }

      if (!hypnotizedRef.current && now > startledUntilRef.current) {
        const distRatio = Math.min(1, pixelDist / (rect.width * 0.85));
        if (spotlightRef.current) {
          rawPupil.set(0.56 + distRatio * 0.42);
        } else {
          rawPupil.set(0.76 + distRatio * 0.34);
        }
        setMood((prev) => {
          if (prev === 'squinting' && nearPupil) return prev;
          return rainingRef.current ? 'crying' : 'watching';
        });
      }
    };

    const handlePointerLeave = () => {
      if (gyroEnabledRef.current) return;
      rawX.set(0);
      rawY.set(0);
      staringSinceRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handlePointerLeave);
    };
  }, [eyeRef, pointerX, pointerY, prefersReducedMotion, rawPupil, rawX, rawY, triggerStartle]);

  // Mood sync for rain & spotlight changes
  useEffect(() => {
    if (!hypnotizedRef.current) {
      rawPupil.set(options.spotlightActive ? 0.64 : 1.02);
    }
  }, [options.spotlightActive, rawPupil]);

  useEffect(() => {
    if (!hypnotizedRef.current && Date.now() > startledUntilRef.current) {
      setMood(options.isRaining ? 'crying' : 'watching');
    }
  }, [options.isRaining]);

  // Idle micro-saccades, sleepy droop after 8.5s, and playful staring-contest squint
  useEffect(() => {
    if (prefersReducedMotion) return;

    const timer = window.setInterval(() => {
      if (gyroEnabledRef.current || hypnotizedRef.current) return;
      const now = Date.now();
      if (now < startledUntilRef.current) return;

      // Staring directly into pupil for >2.2s → mischievous squint & shy glance
      if (staringSinceRef.current !== null && now - staringSinceRef.current > 2200) {
        setMood('squinting');
        const shyDir = Math.random() > 0.5 ? 0.72 : -0.72;
        rawX.set(shyDir);
        rawY.set(-0.22);
        staringSinceRef.current = null;
        return;
      }

      const idleMs = now - lastPointerMoveRef.current;
      if (idleMs > 8500) {
        setMood('drowsy');
        const angle = Math.random() * Math.PI * 2;
        rawX.set(Math.cos(angle) * 0.14);
        rawY.set(0.18 + Math.sin(angle) * 0.08);
        rawPupil.set(1.16);
      } else if (idleMs > 2600) {
        const angle = Math.random() * Math.PI * 2;
        const mag = 0.12 + Math.random() * 0.34;
        rawX.set(Math.cos(angle) * mag);
        rawY.set(Math.sin(angle) * mag * 0.7);
        rawPupil.set(spotlightRef.current ? 0.68 : 0.94 + Math.random() * 0.18);
      }
    }, 1700);

    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, rawPupil, rawX, rawY]);

  const setHypnotized = useCallback(
    (active: boolean) => {
      hypnotizedRef.current = active;
      if (active) {
        setMood('hypnotized');
        rawX.set(0);
        rawY.set(0);
        rawPupil.set(1.52);
        eyeSound.modulateGaze(0, 0, true);
      } else {
        setMood(rainingRef.current ? 'crying' : 'watching');
        rawPupil.set(spotlightRef.current ? 0.66 : 1.0);
        eyeSound.modulateGaze(rawX.get(), rawY.get(), false);
      }
    },
    [rawPupil, rawX, rawY]
  );

  const pulsePupil = useCallback(
    (targetScale = 0.64) => {
      rawPupil.set(targetScale);
      window.setTimeout(() => {
        if (!hypnotizedRef.current) {
          rawPupil.set(spotlightRef.current ? 0.66 : 1.02);
        }
      }, 260);
    },
    [rawPupil]
  );

  return {
    gazeX,
    gazeY,
    pupilScale,
    gravityTiltX,
    pointerX,
    pointerY,
    gyroStatus,
    mood,
    startleCount,
    requestGyroscope,
    disableGyroscope,
    setHypnotized,
    pulsePupil,
  };
}
