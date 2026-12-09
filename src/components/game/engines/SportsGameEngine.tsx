import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import type { AdvancedGameSpec } from '../../../types/gameStudio';
import { playGameSfx } from '../soundFx';

interface Props {
  spec: AdvancedGameSpec;
  muted: boolean;
  onScoreChange?: (score: number) => void;
}

const W = 720;
const H = 430;

export function SportsGameEngine({ spec, muted, onScoreChange }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cfg = spec.sportsConfig ?? {
    stadiumName: spec.environment || 'Skyline Arena',
    sportType: 'hover-soccer',
    shotsPerMatch: 7,
    targetScore: 5,
    windStrength: 1.0,
  };

  const [runId, setRunId] = useState(0);
  const [hud, setHud] = useState({
    goals: 0,
    shotsLeft: cfg.shotsPerMatch || 7,
    streak: 0,
    wind: 0,
    phase: 'aim' as 'aim' | 'power' | 'flight' | 'done',
    banner: 'Click or press Space to lock Aim Angle!',
  });

  const actionRef = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const goalLeft = 170;
    const goalRight = 550;
    const goalTop = 82;
    const goalBottom = 212;

    let phase: 'aim' | 'power' | 'flight' | 'done' = 'aim';
    let aimAngle = 0; // -1..1
    let aimDir = 1;
    let power = 0.2; // 0..1
    let powerDir = 1;
    let wind = Number(((Math.random() - 0.5) * 1.6 * (cfg.windStrength || 1)).toFixed(1));

    let goals = 0;
    let shotsLeft = cfg.shotsPerMatch || 7;
    let streak = 0;
    let banner = 'Click canvas or press Space to lock Aim Angle!';

    const keeper = { x: W / 2, dir: 1, w: 68 };
    const ball = { x: W / 2, y: 372, vx: 0, vy: 0, z: 0, vz: 0, t: 0 };

    const resetBall = () => {
      ball.x = W / 2;
      ball.y = 372;
      ball.vx = 0;
      ball.vy = 0;
      ball.z = 0;
      ball.t = 0;
      wind = Number(((Math.random() - 0.5) * 1.6 * (cfg.windStrength || 1)).toFixed(1));
      if (shotsLeft <= 0) {
        phase = 'done';
        playGameSfx(goals >= (cfg.targetScore || 5) ? 'victory' : 'fail', muted);
        onScoreChange?.(goals * 250 + streak * 100);
      } else {
        phase = 'aim';
        banner = 'Lock Aim Angle (Click / Space)';
      }
    };

    const handleAction = () => {
      if (phase === 'aim') {
        phase = 'power';
        power = 0.15;
        playGameSfx('click', muted);
        banner = 'Now lock Shot Power (Click / Space)!';
      } else if (phase === 'power') {
        phase = 'flight';
        const targetX = W / 2 + aimAngle * 185 + wind * 26;
        const flightDuration = 0.62;
        ball.vx = (targetX - ball.x) / flightDuration;
        ball.vy = (goalBottom - 45 - power * 80 - ball.y) / flightDuration;
        ball.t = 0;
        playGameSfx('boost', muted);
        banner = 'Shot away!';
      }
    };
    actionRef.current = handleAction;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        handleAction();
      }
    };
    window.addEventListener('keydown', onKey);

    let prev = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.04, (now - prev) / 1000);
      prev = now;

      // Keeper patrol
      const keeperSpd = spec.difficulty === 'Challenging' ? 240 : spec.difficulty === 'Relaxed' ? 145 : 190;
      keeper.x += keeper.dir * keeperSpd * dt;
      if (keeper.x > goalRight - 42) keeper.dir = -1;
      if (keeper.x < goalLeft + 42) keeper.dir = 1;

      if (phase === 'aim') {
        aimAngle += aimDir * 1.9 * dt;
        if (aimAngle > 1) {
          aimAngle = 1;
          aimDir = -1;
        } else if (aimAngle < -1) {
          aimAngle = -1;
          aimDir = 1;
        }
      } else if (phase === 'power') {
        power += powerDir * 2.2 * dt;
        if (power > 1) {
          power = 1;
          powerDir = -1;
        } else if (power < 0.1) {
          power = 0.1;
          powerDir = 1;
        }
      } else if (phase === 'flight') {
        ball.t += dt;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        ball.z = Math.sin(Math.min(1, ball.t / 0.62) * Math.PI) * (42 + power * 36);

        if (ball.t >= 0.62) {
          shotsLeft -= 1;
          const inGoalX = ball.x > goalLeft + 12 && ball.x < goalRight - 12;
          const inGoalY = ball.y > goalTop + 8 && ball.y < goalBottom;
          const saved = Math.abs(ball.x - keeper.x) < keeper.w * 0.56;

          if (inGoalX && inGoalY && !saved) {
            const topCorner =
              ball.y < goalTop + 52 && (ball.x < goalLeft + 85 || ball.x > goalRight - 85);
            goals += topCorner ? 2 : 1;
            streak += 1;
            playGameSfx('coin', muted);
            banner = topCorner ? 'TOP CORNER BONUS! (+2 PTS)' : 'GOAL! (+1 PT)';
          } else if (saved) {
            streak = 0;
            playGameSfx('hit', muted);
            banner = 'Saved by the Cyber Keeper!';
          } else {
            streak = 0;
            playGameSfx('hit', muted);
            banner = 'Wide of the posts!';
          }
          resetBall();
        }
      }

      setHud({ goals, shotsLeft, streak, wind, phase, banner });

      // Draw Stadium Pitch
      const sky = ctx.createLinearGradient(0, 0, 0, 220);
      sky.addColorStop(0, spec.palette.bgTop);
      sky.addColorStop(1, '#10203A');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, 220);

      const turf = ctx.createLinearGradient(0, 212, 0, H);
      turf.addColorStop(0, '#0F4C3A');
      turf.addColorStop(1, '#082E24');
      ctx.fillStyle = turf;
      ctx.fillRect(0, 212, W, H - 212);

      // Goal Net & Frame
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(goalLeft, goalTop, goalRight - goalLeft, goalBottom - goalTop);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      for (let gx = goalLeft; gx <= goalRight; gx += 24) {
        ctx.beginPath();
        ctx.moveTo(gx, goalTop);
        ctx.lineTo(gx, goalBottom);
        ctx.stroke();
      }
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 6;
      ctx.strokeRect(goalLeft, goalTop, goalRight - goalLeft, goalBottom - goalTop);

      // Top-corner bonus rings
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(goalLeft + 44, goalTop + 34, 22, 0, Math.PI * 2);
      ctx.arc(goalRight - 44, goalTop + 34, 22, 0, Math.PI * 2);
      ctx.stroke();

      // Cyber Goalkeeper
      ctx.fillStyle = spec.palette.hazard;
      ctx.beginPath();
      ctx.roundRect(keeper.x - keeper.w / 2, goalBottom - 62, keeper.w, 56, 12);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(keeper.x - 16, goalBottom - 46, 32, 8);

      // Aim Reticle Line
      if (phase === 'aim' || phase === 'power') {
        const ax = W / 2 + aimAngle * 185;
        ctx.strokeStyle = spec.palette.primary;
        ctx.setLineDash([7, 7]);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(W / 2, 372);
        ctx.lineTo(ax, 150);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = spec.palette.accent;
        ctx.beginPath();
        ctx.arc(ax, 150, 8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Power Bar (left side)
      if (phase === 'power') {
        ctx.fillStyle = 'rgba(10,14,31,0.85)';
        ctx.fillRect(36, 230, 22, 150);
        ctx.fillStyle = power > 0.85 ? '#F43F5E' : '#22D3EE';
        ctx.fillRect(39, 378 - power * 144, 16, power * 144);
      }

      // Hover-Ball + Shadow
      const scale = phase === 'flight' ? Math.max(0.5, 1 - ball.t * 0.7) : 1;
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(ball.x, ball.y + 8, 16 * scale, 6 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y - ball.z * 0.45, 16 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = spec.palette.primary;
      ctx.lineWidth = 3;
      ctx.stroke();
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, [cfg.shotsPerMatch, cfg.targetScore, cfg.windStrength, muted, onScoreChange, runId, spec.difficulty, spec.palette]);

  const won = hud.phase === 'done' && hud.goals >= (cfg.targetScore || 5);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-[#22D3EE] font-semibold">
            SCORE: {hud.goals}/{cfg.targetScore || 5}
          </span>
          <span className="font-mono text-white">SHOTS LEFT: {hud.shotsLeft}</span>
          <span className="font-mono text-amber-300">
            WIND: {hud.wind > 0 ? `+${hud.wind} →` : hud.wind < 0 ? `${hud.wind} ←` : 'CALM'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setRunId((r) => r + 1)}
          className="px-2.5 py-1 rounded-lg bg-white/[0.06] text-xs text-white inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>New Match</span>
        </button>
      </div>

      <div
        onClick={() => actionRef.current()}
        className="relative rounded-2xl overflow-hidden border border-white/[0.12] cursor-pointer"
      >
        <canvas ref={canvasRef} width={W} height={H} className="w-full h-auto block" />
        <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-lg bg-[#070B1E]/85 border border-white/15 text-xs font-semibold text-white">
          {hud.banner}
        </div>
        {hud.phase === 'done' && (
          <div className="absolute inset-0 bg-[#070B1E]/86 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <Trophy className={`w-10 h-10 ${won ? 'text-amber-300' : 'text-rose-400'}`} />
            <h3 className="font-display text-xl font-semibold text-white">
              {won ? 'Championship Victory!' : 'Full Time — Close Match!'}
            </h3>
            <p className="text-xs text-[#9BA6C5]">
              Final Score: {hud.goals} points at {cfg.stadiumName}
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setRunId((r) => r + 1);
              }}
              className="px-4 py-2 rounded-xl bg-[#7C5CFF] text-white text-xs font-semibold cursor-pointer"
            >
              Play Rematch
            </button>
          </div>
        )}
      </div>
      <p className="text-[11px] text-[#8E99B8]">
        Click anywhere on the pitch (or press Space) to lock Aim Angle, then click again to strike! Hit the golden corner rings for +2 bonus points.
      </p>
    </div>
  );
}
