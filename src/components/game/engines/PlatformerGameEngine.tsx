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
const WORLD_W = 1900;

interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  moving?: { minX: number; maxX: number; speed: number };
  spring?: boolean;
}

export function PlatformerGameEngine({ spec, muted, onScoreChange }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cfg = spec.platformerConfig ?? {
    worldName: spec.environment || 'Sky Islands',
    gravity: 980,
    jumpPower: 430,
    targetStars: 8,
    hazardSpeed: 105,
    theme: 'sky-islands',
  };

  const [runId, setRunId] = useState(0);
  const [hud, setHud] = useState({
    stars: 0,
    totalStars: 8,
    lives: 3,
    status: 'playing' as 'playing' | 'won' | 'lost',
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const platforms: Platform[] = [
      { x: 0, y: 375, w: 310, h: 55 },
      { x: 350, y: 315, w: 150, h: 20 },
      { x: 540, y: 260, w: 130, h: 20, spring: true },
      { x: 710, y: 200, w: 165, h: 20 },
      { x: 920, y: 295, w: 145, h: 20, moving: { minX: 890, maxX: 1090, speed: 95 } },
      { x: 1170, y: 240, w: 150, h: 20 },
      { x: 1360, y: 320, w: 170, h: 20, spring: true },
      { x: 1550, y: 195, w: 300, h: 28 },
    ];

    const stars = [
      { x: 220, y: 335, taken: false },
      { x: 420, y: 270, taken: false },
      { x: 605, y: 185, taken: false },
      { x: 790, y: 155, taken: false },
      { x: 1010, y: 245, taken: false },
      { x: 1245, y: 195, taken: false },
      { x: 1445, y: 245, taken: false },
      { x: 1660, y: 150, taken: false },
    ];

    const patrols = [
      { x: 730, y: 182, minX: 720, maxX: 855, dir: 1 },
      { x: 1590, y: 177, minX: 1565, maxX: 1720, dir: 1 },
    ];

    const portal = { x: 1795, y: 150 };
    const player = {
      x: 70,
      y: 320,
      vx: 0,
      vy: 0,
      w: 26,
      h: 34,
      grounded: false,
      jumpsLeft: 2,
      lives: 3,
      invuln: 0,
    };

    const keys: Record<string, boolean> = {};
    const triggerJump = () => {
      if (player.jumpsLeft > 0) {
        player.vy = -(cfg.jumpPower || 430);
        player.grounded = false;
        player.jumpsLeft -= 1;
        playGameSfx('jump', muted);
      }
    };

    const onDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', ' '].includes(k)) {
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
          e.preventDefault();
        }
      }
      if (!keys[k] && (k === ' ' || k === 'w' || k === 'arrowup')) {
        triggerJump();
      }
      keys[k] = true;
    };
    const onUp = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);

    let camX = 0;
    let status: 'playing' | 'won' | 'lost' = 'playing';
    let prev = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.035, (now - prev) / 1000);
      prev = now;

      if (status === 'playing') {
        const move = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
        player.vx = move * 250;
        player.vy += (cfg.gravity || 980) * dt;
        player.x = Math.max(10, Math.min(WORLD_W - player.w - 10, player.x + player.vx * dt));
        const prevBottom = player.y + player.h;
        player.y += player.vy * dt;
        player.grounded = false;

        // Moving platforms
        for (const p of platforms) {
          if (p.moving) {
            p.x += p.moving.speed * dt;
            if (p.x > p.moving.maxX || p.x < p.moving.minX) p.moving.speed *= -1;
          }
          // Landing collision
          const overlapX = player.x + player.w > p.x && player.x < p.x + p.w;
          if (
            overlapX &&
            player.vy >= 0 &&
            prevBottom <= p.y + 10 &&
            player.y + player.h >= p.y
          ) {
            player.y = p.y - player.h;
            if (p.spring) {
              player.vy = -(cfg.jumpPower || 430) * 1.42;
              player.jumpsLeft = 1;
              playGameSfx('boost', muted);
            } else {
              player.vy = 0;
              player.grounded = true;
              player.jumpsLeft = 2;
            }
          }
        }

        // Fall respawn
        if (player.y > H + 60) {
          player.lives -= 1;
          playGameSfx('hit', muted);
          if (player.lives <= 0) {
            status = 'lost';
            playGameSfx('fail', muted);
          } else {
            player.x = 70;
            player.y = 310;
            player.vy = 0;
          }
        }

        // Collect stars
        let takenCount = 0;
        for (const s of stars) {
          if (!s.taken && Math.hypot(player.x + 13 - s.x, player.y + 17 - s.y) < 26) {
            s.taken = true;
            playGameSfx('coin', muted);
          }
          if (s.taken) takenCount += 1;
        }

        // Patrol hazards
        if (player.invuln > 0) player.invuln -= dt;
        const pSpd =
          (cfg.hazardSpeed || 105) *
          (spec.difficulty === 'Challenging' ? 1.25 : spec.difficulty === 'Relaxed' ? 0.75 : 1);
        for (const h of patrols) {
          h.x += h.dir * pSpd * dt;
          if (h.x > h.maxX || h.x < h.minX) h.dir *= -1;
          if (player.invuln <= 0 && Math.hypot(player.x + 13 - h.x, player.y + 17 - h.y) < 24) {
            player.lives -= 1;
            player.invuln = 1.4;
            player.vy = -260;
            playGameSfx('hit', muted);
            if (player.lives <= 0) {
              status = 'lost';
              playGameSfx('fail', muted);
            }
          }
        }

        // Portal Victory
        if (Math.hypot(player.x + 13 - portal.x, player.y + 17 - portal.y) < 34) {
          status = 'won';
          playGameSfx('victory', muted);
          onScoreChange?.(takenCount * 200 + player.lives * 150);
        }

        camX += (Math.max(0, Math.min(WORLD_W - W, player.x - W * 0.38)) - camX) * Math.min(1, dt * 8);
        setHud({ stars: takenCount, totalStars: stars.length, lives: player.lives, status });
      }

      // Render Scene
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, spec.palette.bgTop);
      bg.addColorStop(1, spec.palette.bgBottom);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Parallax floating mountains/clouds
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let i = 0; i < 8; i++) {
        const bx = ((i * 260 - camX * 0.3) % (W + 260) + (W + 260)) % (W + 260) - 130;
        ctx.beginPath();
        ctx.arc(bx, 110 + (i % 3) * 45, 55, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(-camX, 0);

      // Platforms
      for (const p of platforms) {
        ctx.fillStyle = p.spring ? '#10B981' : '#1E293B';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 8);
        ctx.fill();
        ctx.fillStyle = p.spring ? '#6EE7B7' : spec.palette.primary;
        ctx.fillRect(p.x + 4, p.y, p.w - 8, 4);
      }

      // Starlight Crystals
      for (const s of stars) {
        if (s.taken) continue;
        const bob = Math.sin(now * 0.005 + s.x) * 5;
        ctx.fillStyle = spec.palette.accent;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - 11 + bob);
        ctx.lineTo(s.x + 9, s.y + bob);
        ctx.lineTo(s.x, s.y + 11 + bob);
        ctx.lineTo(s.x - 9, s.y + bob);
        ctx.closePath();
        ctx.fill();
      }

      // Patrol Sentinels
      for (const h of patrols) {
        ctx.fillStyle = spec.palette.hazard;
        ctx.beginPath();
        ctx.arc(h.x, h.y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(h.x - 5, h.y - 3, 10, 4);
      }

      // Summit Portal
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(portal.x, portal.y, 24 + Math.sin(now * 0.006) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(124,92,255,0.45)';
      ctx.fill();

      // Player Character
      if (player.invuln <= 0 || Math.floor(now / 80) % 2 === 0) {
        ctx.fillStyle = spec.palette.primary;
        ctx.beginPath();
        ctx.roundRect(player.x, player.y, player.w, player.h, 7);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(player.x + 5, player.y + 7, 16, 8);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(player.x + 15, player.y + 9, 4, 4);
      }

      ctx.restore();
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [cfg.gravity, cfg.hazardSpeed, cfg.jumpPower, muted, onScoreChange, runId, spec.difficulty, spec.palette]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-4">
          <span className="font-mono text-amber-300 font-semibold">
            CRYSTALS {hud.stars}/{hud.totalStars}
          </span>
          <span className="font-mono text-rose-300">LIVES {'♥'.repeat(Math.max(0, hud.lives))}</span>
          <span className="text-[#9BA6C5] hidden sm:inline">Green platforms = Spring Boost</span>
        </div>
        <button
          type="button"
          onClick={() => setRunId((r) => r + 1)}
          className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs text-white inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Restart</span>
        </button>
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-white/[0.12]">
        <canvas ref={canvasRef} width={W} height={H} className="w-full h-auto block" />
        {hud.status !== 'playing' && (
          <div className="absolute inset-0 bg-[#070B1E]/86 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <Trophy
              className={`w-10 h-10 ${hud.status === 'won' ? 'text-amber-300' : 'text-rose-400'}`}
            />
            <h3 className="font-display text-xl font-semibold text-white">
              {hud.status === 'won' ? 'Summit Portal Reached!' : 'Fell Into the Clouds'}
            </h3>
            <p className="text-xs text-[#9BA6C5]">
              Collected {hud.stars}/{hud.totalStars} Starlight Crystals in {cfg.worldName}.
            </p>
            <button
              type="button"
              onClick={() => setRunId((r) => r + 1)}
              className="px-4 py-2 rounded-xl bg-[#7C5CFF] text-white text-xs font-semibold cursor-pointer"
            >
              Play Again
            </button>
          </div>
        )}
      </div>
      <p className="text-[11px] text-[#8E99B8]">
        Controls: <span className="text-white">A/D</span> or <span className="text-white">Arrows</span> move ·{' '}
        <span className="text-white">Space / W</span> Jump & Double-Jump · Reach the Summit Portal on the far right!
      </p>
    </div>
  );
}
