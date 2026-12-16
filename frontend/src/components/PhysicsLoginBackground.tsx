import { useEffect, useRef } from 'react';

export interface ParticleBurstEvent {
  id: number;
  x: number;
  y: number;
}

interface PhysicsLoginBackgroundProps {
  cardHovered: boolean;
  cardFocused: boolean;
  burstEvent: ParticleBurstEvent | null;
}

interface SpaceParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hue: 'cyan' | 'blue' | 'violet';
  alpha: number;
  phase: number;
}

interface CollisionSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
  color: string;
}

interface EnergyRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

const FLOATING_EQUATIONS: Array<{
  text: string;
  className: string;
  delay: string;
  duration: string;
}> = [
  {
    text: 'E = mc²',
    className: 'top-[8%] left-[26%] text-base sm:text-xl hidden sm:block',
    delay: '0s',
    duration: '8.5s',
  },
  {
    text: 'iℏ ∂ψ/∂t = Ĥψ',
    className: 'top-[9%] right-[24%] text-sm sm:text-lg hidden sm:block',
    delay: '-2.1s',
    duration: '10.2s',
  },
  {
    text: 'F = ma',
    className: 'top-[28%] left-[7%] text-sm sm:text-base hidden md:block',
    delay: '-4.3s',
    duration: '9.1s',
  },
  {
    text: '∇ × B = μ₀J + μ₀ε₀ ∂E/∂t',
    className: 'top-[44%] left-[4%] text-xs sm:text-sm hidden lg:block',
    delay: '-1.4s',
    duration: '11.4s',
  },
  {
    text: 'λ = h / p',
    className: 'bottom-[7%] left-[26%] text-sm sm:text-lg',
    delay: '-3.6s',
    duration: '8.8s',
  },
  {
    text: '∮ E · dA = Q / ε₀',
    className: 'top-[46%] right-[6%] text-xs sm:text-base hidden md:block',
    delay: '-5.2s',
    duration: '10.6s',
  },
  {
    text: 'KE = ½mv²',
    className: 'bottom-[26%] right-[9%] text-sm sm:text-lg hidden sm:block',
    delay: '-2.8s',
    duration: '9.4s',
  },
  {
    text: 'Δx · Δp ≥ ℏ / 2',
    className: 'bottom-[7%] right-[14%] text-xs sm:text-base',
    delay: '-6.0s',
    duration: '9.9s',
  },
  {
    text: 'V = IR',
    className: 'top-[7%] left-[48%] text-xs sm:text-sm hidden lg:block',
    delay: '-1.9s',
    duration: '8.2s',
  },
];

function getParticleColor(hue: SpaceParticle['hue'], alpha: number): string {
  if (hue === 'cyan') return `rgba(34, 211, 238, ${alpha})`;
  if (hue === 'violet') return `rgba(167, 139, 250, ${alpha})`;
  return `rgba(59, 130, 246, ${alpha})`;
}

export function PhysicsLoginBackground({
  cardHovered,
  cardFocused,
  burstEvent,
}: PhysicsLoginBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -9999,
    y: -9999,
    active: false,
  });
  const cardStateRef = useRef({ hovered: cardHovered, focused: cardFocused });
  const pendingBurstRef = useRef<ParticleBurstEvent | null>(null);

  useEffect(() => {
    cardStateRef.current = { hovered: cardHovered, focused: cardFocused };
  }, [cardHovered, cardFocused]);

  useEffect(() => {
    if (burstEvent) {
      pendingBurstRef.current = burstEvent;
    }
  }, [burstEvent]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const particles: SpaceParticle[] = [];
    const sparks: CollisionSpark[] = [];
    const rings: EnergyRing[] = [];
    let lastBurstId = 0;

    const createParticles = () => {
      particles.length = 0;
      const targetCount = width < 640 ? 24 : width < 1024 ? 38 : 56;
      const hues: SpaceParticle['hue'][] = ['cyan', 'cyan', 'blue', 'blue', 'violet'];
      for (let i = 0; i < targetCount; i++) {
        const speed = 0.22 + Math.random() * 0.42;
        const angle = Math.random() * Math.PI * 2;
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 1.3 + Math.random() * 2.1,
          hue: hues[i % hues.length],
          alpha: 0.45 + Math.random() * 0.45,
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createParticles();
    };

    const spawnCollision = (x: number, y: number, count: number, maxRadius: number) => {
      rings.push({
        x,
        y,
        radius: 6,
        maxRadius,
        alpha: 0.72,
        color: 'rgba(103, 232, 249, 1)',
      });
      const palette = ['#67E8F9', '#38BDF8', '#60A5FA', '#A78BFA', '#FFFFFF'];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = 1.4 + Math.random() * 3.4;
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 24 + Math.random() * 22,
          radius: 1.2 + Math.random() * 1.8,
          color: palette[i % palette.length],
        });
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
    };

    const handlePointerLeave = () => {
      pointerRef.current.active = false;
    };

    const handleMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave);
    motionQuery.addEventListener('change', handleMotionChange);

    let animId = 0;
    let time = 0;
    let lastAmbientCollision = 0;
    let lastEnergyWave = 0;

    const drawElectromagneticWaves = (t: number) => {
      const pointerLift = pointerRef.current.active
        ? ((pointerRef.current.y / Math.max(height, 1)) - 0.5) * 14
        : 0;

      const bands = [
        { baseY: height * 0.19, amp: 14, freq: 0.011, speed: 1.3, color: 'rgba(34, 211, 238, 0.28)' },
        { baseY: height * 0.19, amp: 10, freq: 0.015, speed: 1.85, color: 'rgba(139, 92, 246, 0.2)' },
        { baseY: height * 0.89, amp: 16, freq: 0.01, speed: -1.25, color: 'rgba(56, 189, 248, 0.3)' },
        { baseY: height * 0.89, amp: 11, freq: 0.016, speed: -1.7, color: 'rgba(37, 99, 235, 0.24)' },
      ];

      ctx.save();
      for (const band of bands) {
        ctx.beginPath();
        const step = width < 640 ? 20 : 14;
        for (let x = 0; x <= width + step; x += step) {
          const envelope = Math.sin((x / Math.max(width, 1)) * Math.PI);
          const y =
            band.baseY +
            pointerLift * 0.35 +
            Math.sin(x * band.freq + t * band.speed) * band.amp * (0.45 + 0.55 * envelope);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = band.color;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawNewtonsCradle = (t: number) => {
      const compact = width < 768;
      const anchorY = compact ? 18 : 42;
      const centerX = compact ? width * 0.5 : Math.max(150, width * 0.16);
      const count = 5;
      const ballRadius = compact ? 5.5 : 8;
      const spacing = ballRadius * 2.15;
      const stringLength = compact ? 52 : 84;

      const phase = t * 2.2;
      const swing = Math.sin(phase);
      const maxAngle = 0.44;
      const leftAngle = swing < 0 ? swing * maxAngle : 0;
      const rightAngle = swing > 0 ? swing * maxAngle : 0;
      const impactIntensity = Math.max(0, 1 - Math.abs(swing) * 7.5);

      ctx.save();
      const barHalf = ((count - 1) * spacing) / 2 + 18;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(centerX - barHalf, anchorY);
      ctx.lineTo(centerX + barHalf, anchorY);
      ctx.stroke();

      for (let i = 0; i < count; i++) {
        const pivotX = centerX + (i - (count - 1) / 2) * spacing;
        let angle = 0;
        if (i === 0) angle = leftAngle;
        else if (i === count - 1) angle = rightAngle;
        else if (i === 1 && leftAngle < -0.02) angle = leftAngle * 0.08;
        else if (i === count - 2 && rightAngle > 0.02) angle = rightAngle * 0.08;

        const bx = pivotX + Math.sin(angle) * stringLength;
        const by = anchorY + Math.cos(angle) * stringLength;

        ctx.beginPath();
        ctx.moveTo(pivotX, anchorY);
        ctx.lineTo(bx, by);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Outer soft halo
        ctx.beginPath();
        ctx.arc(bx, by, ballRadius * 1.7, 0, Math.PI * 2);
        ctx.fillStyle =
          i === 0 || i === count - 1 ? 'rgba(34, 211, 238, 0.18)' : 'rgba(34, 211, 238, 0.09)';
        ctx.fill();

        const grad = ctx.createRadialGradient(bx - 2, by - 2, 1, bx, by, ballRadius);
        grad.addColorStop(0, '#E0F2FE');
        grad.addColorStop(0.55, '#22D3EE');
        grad.addColorStop(1, '#1D4ED8');

        ctx.beginPath();
        ctx.arc(bx, by, ballRadius, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
      }

      if (impactIntensity > 0.08 && !reducedMotion) {
        ctx.beginPath();
        ctx.arc(centerX, anchorY + stringLength, ballRadius * 2.1 * impactIntensity, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(103, 232, 249, ${impactIntensity * 0.45})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.restore();
    };

    const renderFrame = (advance: boolean) => {
      ctx.clearRect(0, 0, width, height);

      if (advance) {
        time += 0.016;
      }

      if (pendingBurstRef.current && pendingBurstRef.current.id !== lastBurstId) {
        lastBurstId = pendingBurstRef.current.id;
        spawnCollision(pendingBurstRef.current.x, pendingBurstRef.current.y, 22, 175);
      }

      if (advance && time - lastAmbientCollision > 3.6 && sparks.length < 40) {
        lastAmbientCollision = time;
        const sideLeft = Math.random() > 0.5;
        const cx = sideLeft ? width * (0.12 + Math.random() * 0.16) : width * (0.72 + Math.random() * 0.16);
        const cy = height * (0.24 + Math.random() * 0.52);
        spawnCollision(cx, cy, 10, 64);
      }

      if (advance && time - lastEnergyWave > 4.4) {
        lastEnergyWave = time;
        rings.push({
          x: width * 0.5,
          y: height * 0.5,
          radius: 90,
          maxRadius: Math.min(width, height) * 0.52,
          alpha: cardStateRef.current.focused || cardStateRef.current.hovered ? 0.24 : 0.14,
          color: cardStateRef.current.focused ? 'rgba(34, 211, 238, 1)' : 'rgba(59, 130, 246, 1)',
        });
      }

      drawElectromagneticWaves(time);
      drawNewtonsCradle(time);

      const ptr = pointerRef.current;
      const interactionBoost = cardStateRef.current.focused ? 1.25 : cardStateRef.current.hovered ? 1.12 : 1;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (advance) {
          p.x += p.vx + Math.sin(time * 0.7 + p.phase) * 0.12;
          p.y += p.vy + Math.cos(time * 0.6 + p.phase) * 0.12;

          if (ptr.active) {
            const dx = ptr.x - p.x;
            const dy = ptr.y - p.y;
            const distSq = dx * dx + dy * dy;
            if (distSq > 16 && distSq < 180 * 180) {
              const dist = Math.sqrt(distSq);
              const pull = (1 - dist / 180) * 0.045;
              p.vx += (dx / dist) * pull - (dy / dist) * pull * 0.35;
              p.vy += (dy / dist) * pull + (dx / dist) * pull * 0.35;
            }
          }

          const speed = Math.hypot(p.vx, p.vy);
          if (speed > 1.35) {
            p.vx = (p.vx / speed) * 1.35;
            p.vy = (p.vy / speed) * 1.35;
          } else if (speed < 0.18) {
            p.vx *= 1.04;
            p.vy *= 1.04;
          }

          if (p.x < -20) p.x = width + 20;
          if (p.x > width + 20) p.x = -20;
          if (p.y < -20) p.y = height + 20;
          if (p.y > height + 20) p.y = -20;
        }

        const pulse = 0.8 + 0.2 * Math.sin(time * 2.4 + p.phase);
        const alpha = Math.min(1, p.alpha * pulse * interactionBoost);

        // Soft outer glow halo (fast alternative to shadowBlur)
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 3.1, 0, Math.PI * 2);
        ctx.fillStyle = getParticleColor(p.hue, alpha * 0.16);
        ctx.fill();

        // Core particle
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = getParticleColor(p.hue, alpha);
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 125 * 125) {
            const lineAlpha = (1 - Math.sqrt(d2) / 125) * 0.18 * interactionBoost;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = `rgba(56, 189, 248, ${lineAlpha})`;
            ctx.lineWidth = 0.85;
            ctx.stroke();
          }
        }

        if (ptr.active) {
          const pdx = ptr.x - p.x;
          const pdy = ptr.y - p.y;
          const pd2 = pdx * pdx + pdy * pdy;
          if (pd2 < 165 * 165) {
            const pAlpha = (1 - Math.sqrt(pd2) / 165) * 0.36;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(ptr.x, ptr.y);
            ctx.strokeStyle = `rgba(34, 211, 238, ${pAlpha})`;
            ctx.lineWidth = 0.95;
            ctx.stroke();
          }
        }
      }

      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        if (advance) {
          ring.radius += (ring.maxRadius - ring.radius) * 0.055 + 1.8;
          ring.alpha *= 0.945;
        }
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
        ctx.strokeStyle = ring.color.replace(/[\d.]+\)$/, `${ring.alpha})`);
        ctx.lineWidth = 1.6;
        ctx.stroke();

        if (ring.alpha < 0.015 || ring.radius >= ring.maxRadius) {
          rings.splice(i, 1);
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        if (advance) {
          s.x += s.vx;
          s.y += s.vy;
          s.vx *= 0.97;
          s.vy *= 0.97;
          s.life += 1;
        }
        const progress = s.life / s.maxLife;
        const alpha = Math.max(0, 1 - progress);
        ctx.save();
        ctx.globalAlpha = alpha * 0.35;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius * 2.4, 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.fill();
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius * (1 - progress * 0.4), 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.fill();
        ctx.restore();

        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
        }
      }
    };

    const tick = () => {
      if (!document.hidden) {
        renderFrame(!reducedMotion);
      }
      if (!reducedMotion) {
        animId = window.requestAnimationFrame(tick);
      }
    };

    if (reducedMotion) {
      renderFrame(false);
    } else {
      animId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden bg-[#02050D] select-none"
    >
      {/* Deep obsidian, navy, electric blue & subtle violet atmospheric lighting */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(29, 78, 216, 0.24) 0%, rgba(14, 116, 144, 0.14) 28%, rgba(8, 17, 42, 0.72) 58%, #02040B 100%)',
        }}
      />
      <div
        className="absolute -top-32 left-1/4 w-[520px] h-[520px] rounded-full opacity-35"
        style={{
          background:
            'radial-gradient(circle, rgba(34, 211, 238, 0.28) 0%, rgba(34, 211, 238, 0.08) 42%, transparent 72%)',
        }}
      />
      <div
        className="absolute -bottom-36 right-1/5 w-[560px] h-[560px] rounded-full opacity-30"
        style={{
          background:
            'radial-gradient(circle, rgba(124, 58, 237, 0.3) 0%, rgba(124, 58, 237, 0.08) 45%, transparent 72%)',
        }}
      />

      {/* Cinematic diagonal light rays */}
      <div
        className="physics-ray absolute -top-1/3 left-[16%] w-52 h-[160%]"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(56, 189, 248, 0.14) 50%, transparent 100%)',
        }}
      />
      <div
        className="physics-ray absolute -top-1/3 right-[20%] w-44 h-[155%]"
        style={{
          animationDelay: '-6s',
          background:
            'linear-gradient(90deg, transparent 0%, rgba(139, 92, 246, 0.12) 50%, transparent 100%)',
        }}
      />

      {/* Subtle scientific coordinate grid */}
      <div
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(34, 211, 238, 0.055) 1px, transparent 1px), linear-gradient(to bottom, rgba(59, 130, 246, 0.055) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Holographic polar rings, magnetic dipole field lines & rotating atoms */}
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <radialGradient id="nucleusGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor="#22D3EE" />
            <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="magFluxCyan" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.08" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.12" />
          </linearGradient>
        </defs>

        {/* Central holographic orbital reticle framing the login card */}
        <g transform="translate(720 450)">
          <circle
            r="268"
            fill="none"
            stroke="rgba(34, 211, 238, 0.14)"
            strokeWidth="1"
            strokeDasharray="6 10"
            className="physics-orbit-cw"
          />
          <circle
            r="322"
            fill="none"
            stroke="rgba(59, 130, 246, 0.12)"
            strokeWidth="1"
            strokeDasharray="28 18 4 18"
            className="physics-orbit-ccw"
          />
          <circle r="390" fill="none" stroke="rgba(139, 92, 246, 0.08)" strokeWidth="1" />
        </g>

        {/* Animated magnetic dipole field lines (left & right hemispheres) */}
        <g fill="none" stroke="url(#magFluxCyan)">
          <path
            d="M 410 450 C 260 240, 260 660, 410 450"
            strokeWidth="1.4"
            className="physics-flux-dash"
            opacity="0.65"
          />
          <path
            d="M 445 450 C 175 135, 175 765, 445 450"
            strokeWidth="1.1"
            className="physics-flux-dash-slow"
            opacity="0.5"
          />
          <path
            d="M 1030 450 C 1180 240, 1180 660, 1030 450"
            strokeWidth="1.4"
            className="physics-flux-dash"
            opacity="0.65"
          />
          <path
            d="M 995 450 C 1265 135, 1265 765, 995 450"
            strokeWidth="1.1"
            className="physics-flux-dash-slow"
            opacity="0.5"
          />
        </g>

        {/* Rotating Atom 1 (Upper-Right) */}
        <g transform="translate(1210 215)">
          <g className="physics-orbit-cw">
            <ellipse
              rx="104"
              ry="34"
              fill="none"
              stroke="rgba(34, 211, 238, 0.45)"
              strokeWidth="1.3"
              transform="rotate(24)"
            />
            <ellipse
              rx="104"
              ry="34"
              fill="none"
              stroke="rgba(59, 130, 246, 0.4)"
              strokeWidth="1.3"
              transform="rotate(-36)"
            />
            <ellipse
              rx="104"
              ry="34"
              fill="none"
              stroke="rgba(167, 139, 250, 0.35)"
              strokeWidth="1.2"
              transform="rotate(84)"
            />
            <circle cx="95" cy="42" r="4" fill="#67E8F9" />
            <circle cx="-84" cy="61" r="3.5" fill="#60A5FA" />
            <circle cx="11" cy="-103" r="3.5" fill="#C4B5FD" />
          </g>
          <circle r="15" fill="url(#nucleusGlow)" />
          <circle r="4.5" fill="#E0F2FE" />
        </g>

        {/* Rotating Atom 2 (Lower-Left) */}
        <g transform="translate(225 680)">
          <g className="physics-orbit-ccw">
            <ellipse
              rx="88"
              ry="29"
              fill="none"
              stroke="rgba(56, 189, 248, 0.42)"
              strokeWidth="1.25"
              transform="rotate(-22)"
            />
            <ellipse
              rx="88"
              ry="29"
              fill="none"
              stroke="rgba(139, 92, 246, 0.35)"
              strokeWidth="1.25"
              transform="rotate(38)"
            />
            <ellipse
              rx="88"
              ry="29"
              fill="none"
              stroke="rgba(34, 211, 238, 0.35)"
              strokeWidth="1.2"
              transform="rotate(94)"
            />
            <circle cx="81" cy="-33" r="3.6" fill="#22D3EE" />
            <circle cx="-70" cy="-54" r="3.2" fill="#A78BFA" />
          </g>
          <circle r="13" fill="url(#nucleusGlow)" />
          <circle r="4" fill="#FFFFFF" />
        </g>

        {/* Subtle corner holographic calibration brackets */}
        <g stroke="rgba(34, 211, 238, 0.25)" strokeWidth="1.2" fill="none">
          <path d="M 36 74 L 36 36 L 74 36" />
          <path d="M 1366 36 L 1404 36 L 1404 74" />
          <path d="M 36 826 L 36 864 L 74 864" />
          <path d="M 1366 864 L 1404 864 L 1404 826" />
        </g>
      </svg>

      {/* Interactive HTML5 Canvas for particles, collisions, EM waves, energy ripples & Newton's motion */}
      <canvas
        ref={canvasRef}
        data-testid="physics-login-canvas"
        className="absolute inset-0 block w-full h-full"
      />

      {/* Slowly floating luminous mathematical Physics equations */}
      <div className="absolute inset-0">
        {FLOATING_EQUATIONS.map((eq) => (
          <span
            key={eq.text}
            className={`physics-eq-float absolute font-mono font-medium tracking-wide text-white/90 ${eq.className}`}
            style={{
              animationDelay: eq.delay,
              animationDuration: eq.duration,
              textShadow: '0 0 16px rgba(34, 211, 238, 0.65), 0 0 4px rgba(255, 255, 255, 0.5)',
            }}
          >
            {eq.text}
          </span>
        ))}
      </div>

      {/* Subtle focus/hover ambient aura centered behind the login card */}
      <div
        className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full transition-opacity duration-300 ${
          cardFocused
            ? 'opacity-65'
            : cardHovered
            ? 'opacity-45'
            : 'opacity-28'
        }`}
        style={{
          background:
            'radial-gradient(circle, rgba(34, 211, 238, 0.28) 0%, rgba(37, 99, 235, 0.16) 42%, rgba(139, 92, 246, 0.09) 64%, transparent 74%)',
        }}
      />
    </div>
  );
}
