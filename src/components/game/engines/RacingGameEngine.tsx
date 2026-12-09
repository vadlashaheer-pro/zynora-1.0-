import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import type { AdvancedGameSpec } from '../../../types/gameStudio';
import { playGameSfx } from '../soundFx';

interface Props {
  spec: AdvancedGameSpec;
  muted: boolean;
  onScoreChange?: (score: number) => void;
}

interface RivalCar {
  progress: number;
  speed: number;
  laneOffset: number;
  color: string;
  lap: number;
}

const W = 720;
const H = 430;
const CX = W / 2;
const CY = H / 2 + 8;
const RX = 270;
const RY = 148;
const TRACK_HALF_W = 46;

function trackPoint(theta: number, offset = 0): { x: number; y: number } {
  const wobble = Math.sin(theta * 2) * 18;
  const rx = RX + wobble + offset;
  const ry = RY - wobble * 0.45 + offset;
  return {
    x: CX + Math.cos(theta) * rx,
    y: CY + Math.sin(theta) * ry,
  };
}

export function RacingGameEngine({ spec, muted, onScoreChange }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cfg = spec.racingConfig ?? {
    trackName: spec.environment || 'Neon Circuit',
    laps: 3,
    maxSpeed: 280,
    boostStrength: 1.5,
    rivalCount: 3,
    trackTheme: 'neon-city',
  };

  const [runId, setRunId] = useState(0);
  const [hud, setHud] = useState({
    lap: 1,
    totalLaps: cfg.laps,
    speedKmh: 0,
    nitro: 100,
    rank: 1,
    elapsed: 0,
    status: 'playing' as 'playing' | 'won',
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const keys: Record<string, boolean> = {};
    const onDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
          e.preventDefault();
        }
      }
      keys[e.key.toLowerCase()] = true;
    };
    const onUp = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);

    const startPt = trackPoint(0, 0);
    const player = {
      x: startPt.x,
      y: startPt.y,
      angle: Math.PI / 2,
      speed: 0,
      nitro: 100,
      lap: 1,
      lastTheta: 0,
      passedHalf: false,
      boostActive: false,
    };

    const rivalColors = ['#EC4899', '#F59E0B', '#A855F7', '#34D399'];
    const rivals: RivalCar[] = Array.from({ length: Math.min(4, cfg.rivalCount || 3) }, (_, i) => ({
      progress: 0.04 + i * 0.07,
      speed: (0.48 + i * 0.045) * (spec.difficulty === 'Challenging' ? 1.15 : spec.difficulty === 'Relaxed' ? 0.85 : 1),
      laneOffset: (i - 1) * 16,
      color: rivalColors[i % rivalColors.length],
      lap: 1,
    }));

    const boostPads = [0.7, 2.3, 4.1, 5.4];
    const startTime = performance.now();
    let prev = startTime;
    let finished = false;
    let raf = 0;

    const drawCar = (x: number, y: number, angle: number, color: string, glowing: boolean) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      if (glowing) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 14;
      }
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(-13, -7, 26, 14, 4);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-3, -5, 10, 10);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(10, -5, 3, 3);
      ctx.fillRect(10, 2, 3, 3);
      ctx.restore();
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.04, (now - prev) / 1000);
      prev = now;

      if (!finished) {
        const accel = keys['w'] || keys['arrowup'] ? 1 : keys['s'] || keys['arrowdown'] ? -0.6 : 0;
        const steer =
          (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
        const boosting = Boolean(keys[' '] && player.nitro > 4 && accel >= 0);

        if (boosting && !player.boostActive) playGameSfx('boost', muted);
        player.boostActive = boosting;

        const maxSpd = (cfg.maxSpeed || 280) * (boosting ? cfg.boostStrength || 1.5 : 1);
        if (boosting) {
          player.nitro = Math.max(0, player.nitro - 42 * dt);
        } else {
          player.nitro = Math.min(100, player.nitro + 16 * dt);
        }

        // Check road grip distance
        const theta = Math.atan2(player.y - CY, player.x - CX);
        const normTheta = theta < 0 ? theta + Math.PI * 2 : theta;
        const centerPt = trackPoint(normTheta, 0);
        const offDist = Math.hypot(player.x - centerPt.x, player.y - centerPt.y);
        const onRoad = offDist <= TRACK_HALF_W + 6;

        const targetAccel = accel * (onRoad ? 310 : 150) * (boosting ? 1.45 : 1);
        player.speed += targetAccel * dt;
        player.speed *= Math.pow(onRoad ? 0.38 : 0.08, dt);
        player.speed = Math.max(-90, Math.min(maxSpd, player.speed));

        const turnFactor = Math.min(1, Math.abs(player.speed) / 80);
        player.angle += steer * 3.15 * turnFactor * dt * (player.speed >= 0 ? 1 : -1);

        player.x = Math.max(24, Math.min(W - 24, player.x + Math.cos(player.angle) * player.speed * dt));
        player.y = Math.max(24, Math.min(H - 24, player.y + Math.sin(player.angle) * player.speed * dt));

        // Boost pad check
        for (const padTheta of boostPads) {
          const pp = trackPoint(padTheta, 0);
          if (Math.hypot(player.x - pp.x, player.y - pp.y) < 22) {
            player.speed = Math.min(maxSpd * 1.15, player.speed + 120 * dt * 8);
            player.nitro = Math.min(100, player.nitro + 25 * dt * 5);
          }
        }

        // Lap progress tracking
        if (normTheta > 2.6 && normTheta < 3.8) player.passedHalf = true;
        if (player.passedHalf && player.lastTheta > 5.0 && normTheta < 1.2) {
          player.passedHalf = false;
          if (player.lap >= cfg.laps) {
            finished = true;
            playGameSfx('victory', muted);
            const finalScore = Math.max(500, Math.round(3000 - (now - startTime) * 0.04));
            onScoreChange?.(finalScore);
          } else {
            player.lap += 1;
            playGameSfx('coin', muted);
          }
        }
        player.lastTheta = normTheta;

        // Rival AI movement
        let ahead = 0;
        const playerTotalProg = (player.lap - 1) * Math.PI * 2 + normTheta;
        for (const r of rivals) {
          r.progress += r.speed * dt;
          if (r.progress >= Math.PI * 2) {
            r.progress -= Math.PI * 2;
            r.lap += 1;
          }
          const rTotal = (r.lap - 1) * Math.PI * 2 + r.progress;
          if (rTotal > playerTotalProg) ahead += 1;
        }

        setHud({
          lap: player.lap,
          totalLaps: cfg.laps,
          speedKmh: Math.round(Math.abs(player.speed) * 0.95),
          nitro: Math.round(player.nitro),
          rank: ahead + 1,
          elapsed: (now - startTime) / 1000,
          status: finished ? 'won' : 'playing',
        });
      }

      // Render Track & Background
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, spec.palette.bgTop);
      bg.addColorStop(1, spec.palette.bgBottom);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle architectural grid
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < W; gx += 36) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 0; gy < H; gy += 36) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }

      // Outer glow & asphalt road
      ctx.beginPath();
      for (let i = 0; i <= 96; i++) {
        const pt = trackPoint((i / 96) * Math.PI * 2, 0);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.strokeStyle = spec.palette.accent;
      ctx.lineWidth = TRACK_HALF_W * 2 + 8;
      ctx.stroke();
      ctx.strokeStyle = '#151C32';
      ctx.lineWidth = TRACK_HALF_W * 2;
      ctx.stroke();
      ctx.setLineDash([14, 14]);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);

      // Start/Finish checkered line
      const finIn = trackPoint(0, -TRACK_HALF_W);
      const finOut = trackPoint(0, TRACK_HALF_W);
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(finIn.x, finIn.y);
      ctx.lineTo(finOut.x, finOut.y);
      ctx.stroke();

      // Boost Pads
      for (const padTheta of boostPads) {
        const pp = trackPoint(padTheta, 0);
        ctx.fillStyle = 'rgba(34,211,238,0.45)';
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#67E8F9';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Draw Rivals
      for (const r of rivals) {
        const pt = trackPoint(r.progress, r.laneOffset);
        const nxt = trackPoint(r.progress + 0.08, r.laneOffset);
        const ang = Math.atan2(nxt.y - pt.y, nxt.x - pt.x);
        drawCar(pt.x, pt.y, ang, r.color, false);
      }

      // Draw Player Car + Nitro Flame
      if (player.boostActive) {
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(
          player.x - Math.cos(player.angle) * 16,
          player.y - Math.sin(player.angle) * 16,
          6,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      drawCar(player.x, player.y, player.angle, spec.palette.primary, true);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [cfg.boostStrength, cfg.laps, cfg.maxSpeed, cfg.rivalCount, muted, onScoreChange, runId, spec.difficulty, spec.palette]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-[#22D3EE] font-semibold">
            LAP {hud.lap}/{hud.totalLaps}
          </span>
          <span className="font-mono text-white">{hud.speedKmh} KM/H</span>
          <span className="font-mono text-amber-300">POS #{hud.rank}</span>
          <span className="inline-flex items-center gap-1.5 text-[#9BA6C5]">
            NITRO
            <span className="w-16 h-2 rounded-full bg-white/10 overflow-hidden inline-block">
              <span
                className="block h-full bg-[#22D3EE]"
                style={{ width: `${hud.nitro}%` }}
              />
            </span>
          </span>
        </div>
        <button
          type="button"
          onClick={() => setRunId((r) => r + 1)}
          className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs text-white inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Restart Race</span>
        </button>
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-white/[0.12] bg-[#070B1E]">
        <canvas ref={canvasRef} width={W} height={H} className="w-full h-auto block" />
        {hud.status === 'won' && (
          <div className="absolute inset-0 bg-[#070B1E]/85 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <Trophy className="w-10 h-10 text-amber-300" />
            <h3 className="font-display text-xl font-semibold text-white">
              Finish Line Crossed! (#{hud.rank} Place)
            </h3>
            <p className="text-xs text-[#9BA6C5]">
              {cfg.trackName} completed in {hud.elapsed.toFixed(1)}s
            </p>
            <button
              type="button"
              onClick={() => setRunId((r) => r + 1)}
              className="px-4 py-2 rounded-xl bg-[#7C5CFF] text-white text-xs font-semibold cursor-pointer"
            >
              Race Again
            </button>
          </div>
        )}
      </div>
      <p className="text-[11px] text-[#8E99B8]">
        Controls: <span className="text-white">W/S</span> or <span className="text-white">Up/Down</span> throttle ·{' '}
        <span className="text-white">A/D</span> or <span className="text-white">Left/Right</span> steer ·{' '}
        <span className="text-white">Space</span> Nitro Boost · Hit cyan pads for extra surge!
      </p>
    </div>
  );
}
