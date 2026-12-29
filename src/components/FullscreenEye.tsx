import { useEffect, useRef, useState, useCallback } from 'react';
import {
  motion,
  useTransform,
  useReducedMotion,
  AnimatePresence,
  MotionValue,
} from 'framer-motion';
import type { EyeMood } from '../hooks/useEyeGaze';
import { eyeSound } from '../utils/eyeAudio';

export type IrisPigmentId =
  | 'amber'
  | 'noordzee'
  | 'smaragd'
  | 'koper'
  | 'karmijn'
  | 'kwik';

export interface IrisPigment {
  id: IrisPigmentId;
  label: string;
  swatch: string;
  limbus: string;
  outer: string;
  mid: string;
  inner: string;
  fiberLight: string;
  fiberDark: string;
  caustic: string;
  aura: string;
}

export const IRIS_PIGMENTS: IrisPigment[] = [
  {
    id: 'amber',
    label: 'Goud-Amber',
    swatch: '#D4A853',
    limbus: '#160F08',
    outer: '#4A2F12',
    mid: '#A36F28',
    inner: '#EAC069',
    fiberLight: 'rgba(255, 224, 152, 0.56)',
    fiberDark: 'rgba(38, 20, 6, 0.48)',
    caustic: 'rgba(236, 188, 92, 0.48)',
    aura: 'rgba(212, 168, 83, 0.24)',
  },
  {
    id: 'noordzee',
    label: 'Noordzee-Leisteen',
    swatch: '#6F95AE',
    limbus: '#0A131A',
    outer: '#1E3647',
    mid: '#4D738C',
    inner: '#C6D8DF',
    fiberLight: 'rgba(222, 240, 248, 0.52)',
    fiberDark: 'rgba(14, 28, 38, 0.50)',
    caustic: 'rgba(154, 208, 232, 0.44)',
    aura: 'rgba(111, 149, 174, 0.22)',
  },
  {
    id: 'smaragd',
    label: 'Smaragd-Mos',
    swatch: '#4F8B69',
    limbus: '#091610',
    outer: '#183A28',
    mid: '#3F7256',
    inner: '#D4B668',
    fiberLight: 'rgba(196, 234, 202, 0.48)',
    fiberDark: 'rgba(12, 34, 22, 0.50)',
    caustic: 'rgba(138, 212, 164, 0.42)',
    aura: 'rgba(79, 139, 105, 0.22)',
  },
  {
    id: 'karmijn',
    label: 'Eclips-Karmijn',
    swatch: '#BC3B4E',
    limbus: '#16060A',
    outer: '#4A101C',
    mid: '#9C283B',
    inner: '#E59A62',
    fiberLight: 'rgba(255, 178, 164, 0.50)',
    fiberDark: 'rgba(42, 6, 14, 0.54)',
    caustic: 'rgba(232, 92, 114, 0.44)',
    aura: 'rgba(188, 59, 78, 0.24)',
  },
  {
    id: 'koper',
    label: 'Obsidiaan-Koper',
    swatch: '#C26E3F',
    limbus: '#120A07',
    outer: '#2F1810',
    mid: '#844222',
    inner: '#E49B68',
    fiberLight: 'rgba(250, 192, 142, 0.50)',
    fiberDark: 'rgba(26, 11, 6, 0.54)',
    caustic: 'rgba(232, 144, 88, 0.46)',
    aura: 'rgba(194, 110, 63, 0.23)',
  },
  {
    id: 'kwik',
    label: 'Zilver-Kwik',
    swatch: '#BFC7CE',
    limbus: '#0D0F12',
    outer: '#353B42',
    mid: '#7E8791',
    inner: '#EEF2F6',
    fiberLight: 'rgba(248, 250, 255, 0.58)',
    fiberDark: 'rgba(24, 28, 34, 0.50)',
    caustic: 'rgba(216, 226, 240, 0.42)',
    aura: 'rgba(191, 199, 206, 0.19)',
  },
];

interface FullscreenEyeProps {
  gazeX: MotionValue<number>;
  gazeY: MotionValue<number>;
  pupilScale: MotionValue<number>;
  gravityTiltX: MotionValue<number>;
  pigment: IrisPigment;
  mood: EyeMood;
  startleCount: number;
  morphTrigger: number;
  isRaining: boolean;
  rainIntensity: number;
  spotlightActive: boolean;
  onCyclePigment: () => void;
  onHypnosisChange: (active: boolean) => void;
  onPulsePupil: () => void;
}

function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function HighResIrisCanvas({ pigment }: { pigment: IrisPigment }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const size = 560;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2 - 2;
    const rand = mulberry32(84910234);

    ctx.clearRect(0, 0, size, size);

    // 1. Rich multi-stop radial iris stroma
    const baseGrad = ctx.createRadialGradient(cx, cy, r * 0.14, cx, cy, r);
    baseGrad.addColorStop(0, pigment.inner);
    baseGrad.addColorStop(0.35, pigment.mid);
    baseGrad.addColorStop(0.79, pigment.outer);
    baseGrad.addColorStop(0.92, pigment.limbus);
    baseGrad.addColorStop(1, '#060608');

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = baseGrad;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
    ctx.clip();

    // 2. 320 layered organic radial fibers
    const fiberCount = 320;
    for (let i = 0; i < fiberCount; i++) {
      const baseAngle = (i / fiberCount) * Math.PI * 2 + (rand() - 0.5) * 0.028;
      const startR = r * (0.2 + rand() * 0.11);
      const endR = r * (0.83 + rand() * 0.13);
      const bend = (rand() - 0.5) * 0.16;
      const midR = (startR + endR) * 0.52;

      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(baseAngle) * startR, cy + Math.sin(baseAngle) * startR);
      ctx.quadraticCurveTo(
        cx + Math.cos(baseAngle + bend) * midR,
        cy + Math.sin(baseAngle + bend) * midR,
        cx + Math.cos(baseAngle + bend * 0.3) * endR,
        cy + Math.sin(baseAngle + bend * 0.3) * endR
      );

      const isLight = rand() > 0.42;
      ctx.strokeStyle = isLight ? pigment.fiberLight : pigment.fiberDark;
      ctx.lineWidth = 0.75 + rand() * 2.2;
      ctx.globalAlpha = 0.25 + rand() * 0.58;
      ctx.stroke();
    }

    // 3. Organic stroma crypts & golden pigment flecks
    ctx.globalAlpha = 1;
    for (let i = 0; i < 48; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = r * (0.38 + rand() * 0.36);
      const px = cx + Math.cos(angle) * dist;
      const py = cy + Math.sin(angle) * dist;
      const rx = 3.5 + rand() * 9;
      const ry = 1.6 + rand() * 4.2;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = rand() > 0.8 ? pigment.fiberLight : 'rgba(5, 4, 7, 0.30)';
      ctx.fill();
      ctx.restore();
    }

    // 4. Undulating collarette ring
    ctx.beginPath();
    const steps = 112;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const wobble = Math.sin(a * 7) * 7 + Math.cos(a * 13) * 4.2 + (rand() - 0.5) * 5;
      const rad = r * 0.44 + wobble;
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = pigment.fiberLight;
    ctx.lineWidth = 2.8;
    ctx.globalAlpha = 0.58;
    ctx.stroke();

    // 5. Concentric contraction furrows
    ctx.globalAlpha = 0.22;
    for (const frac of [0.67, 0.76, 0.82]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * frac, 0.15, Math.PI * 1.9);
      ctx.strokeStyle = pigment.limbus;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    // 6. Deep limbal shadow ring
    ctx.globalAlpha = 1;
    const limbalGrad = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, r);
    limbalGrad.addColorStop(0, 'rgba(0,0,0,0)');
    limbalGrad.addColorStop(0.68, 'rgba(6,6,9,0.44)');
    limbalGrad.addColorStop(1, 'rgba(4,4,6,0.92)');
    ctx.fillStyle = limbalGrad;
    ctx.fillRect(0, 0, size, size);

    ctx.restore();
  }, [pigment]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="h-full w-full rounded-full object-cover"
    />
  );
}

interface TearDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius: number;
  phase: 'swelling' | 'falling';
  opacity: number;
  crossedLid: boolean;
  trail: Array<{ x: number; y: number; r: number }>;
  wobbleOffset: number;
}

// Extended canvas that starts over the eyeball AND extends below it so tears roll right down the dark void!
function OverflowingTearCanvas({
  active,
  intensity,
  gravityTiltX,
}: {
  active: boolean;
  intensity: number;
  gravityTiltX: MotionValue<number>;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const activeRef = useRef(active);
  const intensityRef = useRef(intensity);
  activeRef.current = active;
  intensityRef.current = intensity;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = 640;
    const height = 660; // Top 380px covers the eye, bottom 280px lets tears stream down the dark glass
    const eyeBottomY = 318;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drops: TearDrop[] = [];
    let meniscusLevel = activeRef.current ? 0.72 : 0;
    let lastSpawn = 0;
    let rafId = 0;

    const spawnDrop = () => {
      // Spawn either along the lower tear meniscus or near the inner corneal arc
      const onMeniscus = Math.random() > 0.36;
      const x = onMeniscus
        ? width * (0.24 + Math.random() * 0.52)
        : width * (0.31 + Math.random() * 0.38);
      const y = onMeniscus
        ? 250 + Math.sin(((x / width - 0.2) / 0.6) * Math.PI) * 56
        : 118 + Math.random() * 75;

      drops.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 0.14,
        vy: 0.04,
        radius: 1.8,
        maxRadius: 5.4 + Math.random() * 4.8,
        phase: 'swelling',
        opacity: 0.12,
        crossedLid: false,
        trail: [],
        wobbleOffset: Math.random() * Math.PI * 2,
      });
    };

    const render = (time: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const isActive = activeRef.current;
      const levelTarget = isActive ? Math.max(0.6, intensityRef.current) : 0;
      meniscusLevel += (levelTarget - meniscusLevel) * 0.025;

      // 1. Glistening lower tear meniscus tucked cleanly along the lower almond curve
      if (meniscusLevel > 0.015) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(width * 0.13, 214);
        ctx.quadraticCurveTo(width * 0.5, 362, width * 0.87, 214);
        ctx.quadraticCurveTo(width * 0.5, 336 - meniscusLevel * 14, width * 0.13, 214);
        ctx.closePath();

        const menGrad = ctx.createLinearGradient(0, 240, 0, 355);
        menGrad.addColorStop(0, `rgba(240, 246, 255, ${0.06 * meniscusLevel})`);
        menGrad.addColorStop(0.55, `rgba(222, 236, 252, ${0.24 * meniscusLevel})`);
        menGrad.addColorStop(1, `rgba(255, 255, 255, ${0.06 * meniscusLevel})`);
        ctx.fillStyle = menGrad;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(width * 0.24, 258);
        ctx.quadraticCurveTo(width * 0.5, 334, width * 0.76, 258);
        ctx.strokeStyle = `rgba(255, 252, 244, ${0.46 * meniscusLevel})`;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }

      // 2. Spawn organic teardrops
      const spawnInterval = Math.max(820, 2100 - intensityRef.current * 1050);
      if (isActive && !prefersReducedMotion && time - lastSpawn > spawnInterval && drops.length < 9) {
        lastSpawn = time;
        spawnDrop();
      }

      const tiltX = gravityTiltX.get();

      // 3. Simulate & render each glossy teardrop
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];

        if (d.phase === 'swelling') {
          d.radius += 0.048;
          d.opacity = Math.min(0.95, d.opacity + 0.022);
          if (d.radius >= d.maxRadius) {
            d.phase = 'falling';
          }
        } else {
          const dxCenter = (d.x - width / 2) / (width * 0.5);
          d.vy = Math.min(3.35, d.vy + 0.028 + d.radius * 0.0028);
          d.vx +=
            tiltX * 0.13 +
            dxCenter * 0.01 +
            Math.sin(time * 0.0042 + d.wobbleOffset) * 0.016;
          d.vx *= 0.945;

          d.x += d.vx;
          d.y += d.vy;

          if (!d.crossedLid && d.y > eyeBottomY) {
            d.crossedLid = true;
            eyeSound.playTearDrop();
          }

          if (Math.random() > 0.3) {
            d.trail.push({ x: d.x, y: d.y - d.radius * 0.38, r: d.radius * 0.34 });
            if (d.trail.length > 22) d.trail.shift();
          }
        }

        // Fade gently near very bottom of canvas or when rain turns off
        if (!isActive) {
          d.opacity -= 0.014;
        } else if (d.y > height - 95) {
          d.opacity *= 0.94;
        }

        // Delicate glistening wet trail
        for (let t = 0; t < d.trail.length; t++) {
          const pt = d.trail[t];
          const frac = t / d.trail.length;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r * frac, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(232, 242, 255, ${0.15 * frac * d.opacity})`;
          ctx.fill();
        }

        const stretchY = d.phase === 'falling' ? 1.28 + Math.min(0.32, d.vy * 0.11) : 1.04;
        const stretchX = d.phase === 'falling' ? 0.9 : 1.0;

        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(Math.atan2(d.vx, Math.max(0.85, d.vy)) * -0.45);
        ctx.scale(stretchX, stretchY);

        // Soft refraction shadow underneath droplet
        ctx.beginPath();
        ctx.arc(1, 2.5, d.radius * 1.04, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(2, 4, 10, ${0.32 * d.opacity})`;
        ctx.fill();

        // Translucent liquid glass droplet body
        const dropGrad = ctx.createRadialGradient(
          -d.radius * 0.25,
          -d.radius * 0.28,
          d.radius * 0.1,
          0,
          0,
          d.radius
        );
        dropGrad.addColorStop(0, `rgba(255, 255, 255, ${0.46 * d.opacity})`);
        dropGrad.addColorStop(0.54, `rgba(210, 228, 248, ${0.16 * d.opacity})`);
        dropGrad.addColorStop(0.88, `rgba(244, 218, 170, ${0.36 * d.opacity})`);
        dropGrad.addColorStop(1, `rgba(255, 255, 255, ${0.72 * d.opacity})`);

        ctx.beginPath();
        ctx.arc(0, 0, d.radius, 0, Math.PI * 2);
        ctx.fillStyle = dropGrad;
        ctx.fill();

        // Crisp specular catchlight pin
        ctx.beginPath();
        ctx.arc(
          -d.radius * 0.34,
          -d.radius * 0.34,
          Math.max(1.1, d.radius * 0.26),
          0,
          Math.PI * 2
        );
        ctx.fillStyle = `rgba(255, 255, 255, ${0.92 * d.opacity})`;
        ctx.fill();

        // Lower caustic bounce arc
        ctx.beginPath();
        ctx.arc(0, d.radius * 0.36, d.radius * 0.45, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.strokeStyle = `rgba(255, 240, 208, ${0.6 * d.opacity})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.restore();

        if (d.y > height + 20 || d.opacity <= 0.015) {
          drops.splice(i, 1);
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [gravityTiltX, prefersReducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 w-full"
      style={{ height: '173%' }}
    />
  );
}

export function FullscreenEye({
  gazeX,
  gazeY,
  pupilScale,
  gravityTiltX,
  pigment,
  mood,
  startleCount,
  morphTrigger,
  isRaining,
  rainIntensity,
  spotlightActive,
  onCyclePigment,
  onHypnosisChange,
  onPulsePupil,
}: FullscreenEyeProps) {
  const prefersReducedMotion = useReducedMotion();
  const [isBlinking, setIsBlinking] = useState(false);
  const [rippleKey, setRippleKey] = useState(0);

  const holdTimerRef = useRef<number | null>(null);
  const isHoldingRef = useRef(false);
  const clickTimeoutRef = useRef<number | null>(null);

  const triggerBlink = useCallback((withSound = true) => {
    setIsBlinking(true);
    if (withSound) eyeSound.playBlink();
    window.setTimeout(() => setIsBlinking(false), 150);
  }, []);

  const triggerBlinkMorph = useCallback(() => {
    setIsBlinking(true);
    eyeSound.playMorph();
    window.setTimeout(() => {
      onCyclePigment();
      setRippleKey((k) => k + 1);
    }, 105);
    window.setTimeout(() => {
      setIsBlinking(false);
    }, 210);
  }, [onCyclePigment]);

  useEffect(() => {
    if (morphTrigger === 0) return;
    triggerBlinkMorph();
  }, [morphTrigger, triggerBlinkMorph]);

  // Rapid startled double-blink when cursor whips fast or phone shakes
  useEffect(() => {
    if (startleCount === 0) return;
    triggerBlink(true);
    setRippleKey((k) => k + 1);
    const t = window.setTimeout(() => triggerBlink(false), 250);
    return () => window.clearTimeout(t);
  }, [startleCount, triggerBlink]);

  // Organic spontaneous blinking
  useEffect(() => {
    if (prefersReducedMotion) return;
    let timeoutId = 0;
    const schedule = () => {
      const delay = 3800 + Math.random() * 3800;
      timeoutId = window.setTimeout(() => {
        if (!isHoldingRef.current) {
          triggerBlink(false);
        }
        schedule();
      }, delay);
    };
    schedule();
    return () => window.clearTimeout(timeoutId);
  }, [prefersReducedMotion, triggerBlink]);

  // Multi-plane 3D optical parallax transforms
  const irisX = useTransform(gazeX, [-1, 1], [-108, 108]);
  const irisY = useTransform(gazeY, [-1, 1], [-54, 54]);
  const irisScaleX = useTransform(gazeX, [-1, 0, 1], [0.89, 1, 0.89]);
  const irisScaleY = useTransform(gazeY, [-1, 0, 1], [0.91, 1, 0.91]);

  const pupilShiftX = useTransform(gazeX, [-1, 1], [-9, 9]);
  const pupilShiftY = useTransform(gazeY, [-1, 1], [-5, 5]);

  const glintX = useTransform(gazeX, [-1, 1], [-28, 34]);
  const glintY = useTransform(gazeY, [-1, 1], [-18, 22]);

  const auraX = useTransform(gazeX, [-1, 1], [-48, 48]);
  const auraY = useTransform(gazeY, [-1, 1], [-32, 32]);

  // Eyelid expressions driven by live mood & blink state
  const upperLidY = (() => {
    if (isBlinking) return '0%';
    if (mood === 'drowsy') return '-54%';
    if (mood === 'squinting') return '-66%';
    if (mood === 'startled') return '-106%';
    return '-102%';
  })();

  const lowerLidY = (() => {
    if (isBlinking) return '0%';
    if (mood === 'squinting') return '52%';
    if (mood === 'drowsy') return '84%';
    return '102%';
  })();

  // Pointer press-and-hold → Hypnose | Click → Blink | Double-Click → Blink-Morph Iris!
  const handlePointerDown = () => {
    holdTimerRef.current = window.setTimeout(() => {
      isHoldingRef.current = true;
      onHypnosisChange(true);
      setRippleKey((k) => k + 1);
    }, 340);
  };

  const clearHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (isHoldingRef.current) {
      isHoldingRef.current = false;
      onHypnosisChange(false);
    }
  };

  const handleClick = () => {
    if (isHoldingRef.current) return;
    if (clickTimeoutRef.current !== null) {
      // Double-click detected → Blink-Morph to next surreal iris pigment!
      window.clearTimeout(clickTimeoutRef.current);
      clickTimeoutRef.current = null;
      triggerBlinkMorph();
      return;
    }

    clickTimeoutRef.current = window.setTimeout(() => {
      clickTimeoutRef.current = null;
      triggerBlink(true);
      onPulsePupil();
    }, 220);
  };

  const isHypnotized = mood === 'hypnotized';

  return (
    <div className="relative flex w-full items-center justify-center select-none">
      {/* Vast atmospheric color aura drifting behind the sculptural eyeball */}
      <motion.div
        aria-hidden="true"
        style={{ x: auraX, y: auraY }}
        animate={{
          scale: isHypnotized ? [1, 1.24, 1.08] : 1,
          opacity: isHypnotized ? 0.85 : spotlightActive ? 0.62 : 0.45,
        }}
        transition={{
          scale: isHypnotized
            ? { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }
            : { duration: 0.6 },
          opacity: { duration: 0.6 },
        }}
        className="pointer-events-none absolute h-[74vmin] w-[74vmin] max-h-[680px] max-w-[680px] rounded-full blur-[96px] will-change-transform"
      >
        <div
          className="h-full w-full rounded-full transition-colors duration-700"
          style={{
            background: `radial-gradient(circle, ${pigment.aura} 0%, rgba(4,4,6,0) 70%)`,
          }}
        />
      </motion.div>

      {/* Hypnotic / Morph shockwave optical rings radiating into the dark void */}
      <AnimatePresence>
        {(isHypnotized || rippleKey > 0) && (
          <motion.div
            key={`ripple-${rippleKey}-${isHypnotized ? 'h' : 'n'}`}
            aria-hidden="true"
            initial={{ scale: 0.72, opacity: 0.55 }}
            animate={{ scale: isHypnotized ? 1.55 : 1.32, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: isHypnotized ? 2.4 : 1.1,
              repeat: isHypnotized ? Infinity : 0,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="pointer-events-none absolute aspect-[560/340] w-[min(90vw,860px)] rounded-full border will-change-transform"
            style={{ borderColor: pigment.caustic }}
          />
        )}
      </AnimatePresence>

      {/* Monumental Centerpiece Eye Container */}
      <div className="relative aspect-[560/340] w-[min(92vw,860px)] max-h-[68dvh]">
        {/* Hidden normalized SVG almond clipPath */}
        <svg width="0" height="0" className="absolute" aria-hidden="true">
          <defs>
            <clipPath id="monumental-eye-clip" clipPathUnits="objectBoundingBox">
              <path d="M 0.055,0.5 Q 0.5,0.035 0.945,0.5 Q 0.5,0.965 0.055,0.5 Z" />
            </clipPath>
          </defs>
        </svg>

        {/* Subtle Leica-style golden hairline celestial halo around the eye */}
        <svg
          viewBox="0 0 560 340"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <path
            d="M 22 170 Q 280 -4 538 170 Q 280 344 22 170 Z"
            fill="none"
            stroke="rgba(212, 168, 83, 0.16)"
            strokeWidth="0.9"
          />
          <line x1="280" y1="0" x2="280" y2="11" stroke="#D4A853" strokeOpacity="0.35" strokeWidth="1" />
          <line x1="280" y1="329" x2="280" y2="340" stroke="#D4A853" strokeOpacity="0.35" strokeWidth="1" />
          <line x1="4" y1="170" x2="18" y2="170" stroke="#D4A853" strokeOpacity="0.35" strokeWidth="1" />
          <line x1="542" y1="170" x2="556" y2="170" stroke="#D4A853" strokeOpacity="0.35" strokeWidth="1" />
        </svg>

        {/* Interactive Living Eye Surface */}
        <button
          type="button"
          onClick={handleClick}
          onPointerDown={handlePointerDown}
          onPointerUp={clearHold}
          onPointerLeave={clearHold}
          onPointerCancel={clearHold}
          aria-label="Interactief oog — klik om te knipperen, dubbelklik voor een nieuwe iris, houd vast voor hypnose"
          className="relative block h-full w-full cursor-pointer rounded-full focus-visible:outline-none"
        >
          {/* Clipped Anatomical Eyeball */}
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ clipPath: 'url(#monumental-eye-clip)' }}
          >
            {/* 1. Spherical Porcelain Sclera */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 68% 72% at 50% 47%, #FAF7F0 0%, #EAE2D5 52%, #C4B9AC 81%, #776B63 100%)',
              }}
            />

            {/* Delicate organic corner vascular warmth */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 88% 82% at 50% 50%, rgba(164, 102, 92, 0) 68%, rgba(134, 72, 66, 0.28) 94%, rgba(30, 14, 16, 0.62) 100%)',
              }}
            />

            {/* 2. 3D Parallax Iris & Pupil Assembly */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <motion.div
                style={{
                  x: irisX,
                  y: irisY,
                  scaleX: irisScaleX,
                  scaleY: irisScaleY,
                }}
                animate={{
                  rotate: isHypnotized ? 360 : 0,
                }}
                transition={
                  isHypnotized
                    ? { duration: 14, repeat: Infinity, ease: 'linear' }
                    : { duration: 1.2, ease: [0.16, 1, 0.3, 1] }
                }
                className="relative aspect-square h-[62%] will-change-transform"
              >
                {/* Grounding contact shadow on sclera */}
                <div className="absolute -inset-3 rounded-full bg-black/30 blur-lg" />

                <div className="relative h-full w-full overflow-hidden rounded-full shadow-[inset_0_0_32px_rgba(0,0,0,0.72)]">
                  <HighResIrisCanvas pigment={pigment} />

                  {/* Internal caustic bounce light inside iris */}
                  <div
                    className="pointer-events-none absolute inset-0 rounded-full mix-blend-screen"
                    style={{
                      background: `radial-gradient(circle at 67% 72%, ${pigment.caustic} 0%, rgba(0,0,0,0) 58%)`,
                    }}
                  />

                  {/* Subtle hypnotic inner concentric golden ring */}
                  {isHypnotized && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.7 }}
                      animate={{ opacity: [0.25, 0.85, 0.25], scale: [0.85, 1.05, 0.85] }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                      className="pointer-events-none absolute inset-[14%] rounded-full border border-[#F8D992]/55"
                    />
                  )}

                  {/* Recessed Obsidian Pupil */}
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <motion.div
                      style={{
                        x: pupilShiftX,
                        y: pupilShiftY,
                        scale: pupilScale,
                      }}
                      className="relative aspect-square h-[34%] rounded-full bg-[#040406] shadow-[0_0_24px_rgba(0,0,0,0.95),inset_0_0_16px_rgba(255,255,255,0.06)] will-change-transform"
                    >
                      <div className="absolute inset-2 rounded-full border border-white/[0.04]" />
                    </motion.div>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* 3. Counter-Parallax Corneal Specular Catchlights */}
            <motion.div
              style={{ x: glintX, y: glintY }}
              className="pointer-events-none absolute inset-0 will-change-transform"
            >
              <div
                className="absolute top-[25%] left-[36%] h-[13%] w-[10%] -rotate-18 rounded-[48%] bg-white/88 blur-[1px] transition-opacity duration-300"
                style={{ opacity: spotlightActive ? 0.98 : 0.8 }}
              />
              <div
                className="absolute top-[56%] left-[59%] h-[3.2%] w-[2%] rounded-full bg-[#FFF7E6]/85 blur-[0.5px] transition-opacity duration-300"
                style={{ opacity: spotlightActive ? 0.94 : 0.58 }}
              />
              {spotlightActive && (
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(circle at 42% 36%, rgba(255, 246, 224, 0.25) 0%, rgba(255,255,255,0) 48%)',
                  }}
                />
              )}
            </motion.div>

            {/* 4. Upper & Lower Eyelid Ambient Occlusion Shadows */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(4,4,6,0.78) 0%, rgba(4,4,6,0.22) 22%, rgba(4,4,6,0) 44%, rgba(4,4,6,0.18) 84%, rgba(4,4,6,0.58) 100%)',
              }}
            />

            {/* 5. Animated Emotional Eyelids (blink / drowsy / squint / startled) */}
            <motion.div
              aria-hidden="true"
              initial={false}
              animate={{ y: upperLidY }}
              transition={{
                duration: isBlinking ? 0.1 : mood === 'drowsy' ? 0.9 : 0.24,
                ease: isBlinking ? [0.4, 0, 1, 1] : [0.16, 1, 0.3, 1],
              }}
              className="pointer-events-none absolute inset-x-0 top-0 h-[74%] bg-[#060609] shadow-[0_18px_36px_rgba(0,0,0,0.9)] will-change-transform"
              style={{
                borderBottom: '1px solid rgba(212, 168, 83, 0.38)',
                borderBottomLeftRadius: '50% 28px',
                borderBottomRightRadius: '50% 28px',
              }}
            />
            <motion.div
              aria-hidden="true"
              initial={false}
              animate={{ y: lowerLidY }}
              transition={{
                duration: isBlinking ? 0.1 : mood === 'drowsy' ? 0.9 : 0.24,
                ease: isBlinking ? [0.4, 0, 1, 1] : [0.16, 1, 0.3, 1],
              }}
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[36%] bg-[#060609] shadow-[0_-14px_28px_rgba(0,0,0,0.82)] will-change-transform"
              style={{
                borderTop: '1px solid rgba(212, 168, 83, 0.24)',
                borderTopLeftRadius: '50% 22px',
                borderTopRightRadius: '50% 22px',
              }}
            />
          </div>

          {/* Crisp luminous gold rim defining the sculptural aperture */}
          <svg
            viewBox="0 0 560 340"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <path
              d="M 31 170 Q 280 12 529 170"
              fill="none"
              stroke="rgba(212, 168, 83, 0.56)"
              strokeWidth="1.25"
            />
            <path
              d="M 31 170 Q 280 328 529 170"
              fill="none"
              stroke="rgba(245, 243, 238, 0.16)"
              strokeWidth="1"
            />
          </svg>
        </button>

        {/* Overflowing Real-Time Zuid-Nederland Tear Physics Canvas (extends past lower lid onto dark obsidian screen!) */}
        <OverflowingTearCanvas
          active={isRaining}
          intensity={rainIntensity}
          gravityTiltX={gravityTiltX}
        />
      </div>
    </div>
  );
}
