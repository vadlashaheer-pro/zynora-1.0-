import React, { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Shield, Trophy } from 'lucide-react';
import type { AdvancedGameSpec } from '../../../types/gameStudio';
import { playGameSfx } from '../soundFx';

interface Props {
  spec: AdvancedGameSpec;
  muted: boolean;
  onScoreChange?: (score: number) => void;
}

type TowerKind = 'pulse' | 'frost' | 'prism';

interface Tower {
  x: number;
  y: number;
  kind: TowerKind;
  cooldown: number;
}

interface Enemy {
  pathIdx: number;
  t: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  slowTimer: number;
}

interface Beam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
}

const W = 720;
const H = 430;
const PATH: [number, number][] = [
  [30, 80],
  [210, 80],
  [210, 320],
  [450, 320],
  [450, 120],
  [665, 120],
];

const BUILD_PADS: [number, number][] = [
  [125, 155],
  [290, 140],
  [290, 245],
  [370, 245],
  [530, 210],
  [580, 195],
  [130, 280],
  [370, 110],
];

const TOWER_SPECS: Record<
  TowerKind,
  { name: string; cost: number; range: number; damage: number; rate: number; color: string; desc: string }
> = {
  pulse: { name: 'Pulse Turret', cost: 45, range: 135, damage: 18, rate: 0.45, color: '#22D3EE', desc: 'Fast laser' },
  frost: { name: 'Frost Relay', cost: 60, range: 125, damage: 10, rate: 0.65, color: '#60A5FA', desc: 'Slows 45%' },
  prism: { name: 'Prism Cannon', cost: 85, range: 165, damage: 46, rate: 1.1, color: '#EC4899', desc: 'Heavy burst' },
};

export function StrategyGameEngine({ spec, muted, onScoreChange }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cfg = spec.strategyConfig ?? {
    battlefieldName: spec.environment || 'Prism Bastion',
    totalWaves: 5,
    startingEnergy: 140,
    baseHealth: 100,
    theme: 'prism-citadel',
  };

  const [runId, setRunId] = useState(0);
  const [selectedTower, setSelectedTower] = useState<TowerKind>('pulse');
  const selectedRef = useRef<TowerKind>('pulse');
  selectedRef.current = selectedTower;

  const [hud, setHud] = useState({
    energy: cfg.startingEnergy || 140,
    baseHp: cfg.baseHealth || 100,
    wave: 0,
    totalWaves: cfg.totalWaves || 5,
    waveActive: false,
    status: 'playing' as 'playing' | 'won' | 'lost',
  });

  const startWaveRef = useRef<() => void>(() => {});
  const placePadRef = useRef<(mx: number, my: number) => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let energy = cfg.startingEnergy || 140;
    let baseHp = cfg.baseHealth || 100;
    let wave = 0;
    const totalWaves = cfg.totalWaves || 5;
    let toSpawn = 0;
    let spawnTimer = 0;
    let status: 'playing' | 'won' | 'lost' = 'playing';

    const towers: Tower[] = [];
    const enemies: Enemy[] = [];
    const beams: Beam[] = [];

    startWaveRef.current = () => {
      if (status !== 'playing' || toSpawn > 0 || enemies.length > 0) return;
      wave += 1;
      toSpawn = 5 + wave * 3;
      spawnTimer = 0.2;
      playGameSfx('unlock', muted);
    };

    placePadRef.current = (mx: number, my: number) => {
      if (status !== 'playing') return;
      for (const [px, py] of BUILD_PADS) {
        if (Math.hypot(mx - px, my - py) < 26) {
          if (towers.some((t) => t.x === px && t.y === py)) return;
          const kind = selectedRef.current;
          const cost = TOWER_SPECS[kind].cost;
          if (energy < cost) {
            playGameSfx('hit', muted);
            return;
          }
          energy -= cost;
          towers.push({ x: px, y: py, kind, cooldown: 0 });
          playGameSfx('click', muted);
          return;
        }
      }
    };

    let prev = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.04, (now - prev) / 1000);
      prev = now;

      if (status === 'playing') {
        if (toSpawn > 0) {
          spawnTimer -= dt;
          if (spawnTimer <= 0) {
            toSpawn -= 1;
            spawnTimer = Math.max(0.45, 1.05 - wave * 0.08);
            const hp = 36 + wave * 24;
            enemies.push({
              pathIdx: 0,
              t: 0,
              x: PATH[0][0],
              y: PATH[0][1],
              hp,
              maxHp: hp,
              speed: 62 + wave * 9,
              slowTimer: 0,
            });
          }
        }

        // Move enemies
        for (let i = enemies.length - 1; i >= 0; i--) {
          const e = enemies[i];
          if (e.slowTimer > 0) e.slowTimer -= dt;
          const spd = e.speed * (e.slowTimer > 0 ? 0.55 : 1);
          const a = PATH[e.pathIdx];
          const b = PATH[e.pathIdx + 1];
          const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
          e.t += (spd * dt) / Math.max(1, segLen);
          if (e.t >= 1) {
            e.pathIdx += 1;
            e.t = 0;
            if (e.pathIdx >= PATH.length - 1) {
              baseHp = Math.max(0, baseHp - 18);
              enemies.splice(i, 1);
              playGameSfx('hit', muted);
              if (baseHp <= 0) {
                status = 'lost';
                playGameSfx('fail', muted);
              }
              continue;
            }
          }
          const na = PATH[e.pathIdx];
          const nb = PATH[e.pathIdx + 1];
          e.x = na[0] + (nb[0] - na[0]) * e.t;
          e.y = na[1] + (nb[1] - na[1]) * e.t;
        }

        // Tower targeting & fire
        for (const t of towers) {
          t.cooldown = Math.max(0, t.cooldown - dt);
          if (t.cooldown > 0) continue;
          const ts = TOWER_SPECS[t.kind];
          const target = enemies.find((e) => Math.hypot(e.x - t.x, e.y - t.y) <= ts.range);
          if (target) {
            t.cooldown = ts.rate;
            target.hp -= ts.damage;
            if (t.kind === 'frost') target.slowTimer = 1.6;
            beams.push({ x1: t.x, y1: t.y, x2: target.x, y2: target.y, color: ts.color, life: 0.14 });
            playGameSfx('shoot', muted);
          }
        }

        // Clean defeated enemies
        for (let i = enemies.length - 1; i >= 0; i--) {
          if (enemies[i].hp <= 0) {
            energy += 18;
            enemies.splice(i, 1);
          }
        }

        for (let i = beams.length - 1; i >= 0; i--) {
          beams[i].life -= dt;
          if (beams[i].life <= 0) beams.splice(i, 1);
        }

        if (wave >= totalWaves && toSpawn === 0 && enemies.length === 0 && baseHp > 0) {
          status = 'won';
          playGameSfx('victory', muted);
          onScoreChange?.(baseHp * 20 + energy * 4);
        }

        setHud({
          energy,
          baseHp,
          wave,
          totalWaves,
          waveActive: toSpawn > 0 || enemies.length > 0,
          status,
        });
      }

      // Draw Tactical Grid
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, spec.palette.bgTop);
      bg.addColorStop(1, spec.palette.bgBottom);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Enemy lane road
      ctx.strokeStyle = 'rgba(124,92,255,0.28)';
      ctx.lineWidth = 34;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      PATH.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();

      ctx.strokeStyle = 'rgba(34,211,238,0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Nexus Core (Goal)
      const [gx, gy] = PATH[PATH.length - 1];
      ctx.fillStyle = '#22D3EE';
      ctx.beginPath();
      ctx.arc(gx, gy, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Build Pads
      for (const [px, py] of BUILD_PADS) {
        const occupied = towers.some((t) => t.x === px && t.y === py);
        ctx.fillStyle = occupied ? 'rgba(34,211,238,0.12)' : 'rgba(255,255,255,0.07)';
        ctx.strokeStyle = occupied ? 'rgba(34,211,238,0.4)' : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(px - 19, py - 19, 38, 38, 8);
        ctx.fill();
        ctx.stroke();
      }

      // Towers
      for (const t of towers) {
        const ts = TOWER_SPECS[t.kind];
        ctx.fillStyle = ts.color;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 13, 0, Math.PI * 2);
        ctx.fill();
      }

      // Beams
      for (const b of beams) {
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
      }

      // Enemies
      for (const e of enemies) {
        ctx.fillStyle = e.slowTimer > 0 ? '#60A5FA' : spec.palette.hazard;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(e.x - 13, e.y - 19, 26, 4);
        ctx.fillStyle = '#34D399';
        ctx.fillRect(e.x - 13, e.y - 19, 26 * Math.max(0, e.hp / e.maxHp), 4);
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [cfg.baseHealth, cfg.startingEnergy, cfg.totalWaves, muted, onScoreChange, runId, spec.palette]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;
    placePadRef.current(mx, my);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-[#22D3EE] font-semibold">ENERGY: {hud.energy}</span>
          <span className="font-mono text-emerald-300 inline-flex items-center gap-1">
            <Shield className="w-3.5 h-3.5" />
            CORE HP: {hud.baseHp}
          </span>
          <span className="font-mono text-amber-300">
            WAVE {hud.wave}/{hud.totalWaves}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={hud.waveActive || hud.status !== 'playing'}
            onClick={() => startWaveRef.current()}
            className="px-3 py-1 rounded-lg bg-[#7C5CFF] disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{hud.wave === 0 ? 'Start Wave 1' : `Launch Wave ${hud.wave + 1}`}</span>
          </button>
          <button
            type="button"
            onClick={() => setRunId((r) => r + 1)}
            className="px-2.5 py-1 rounded-lg bg-white/[0.06] text-xs text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Tower Class Selector */}
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(TOWER_SPECS) as TowerKind[]).map((k) => {
          const ts = TOWER_SPECS[k];
          return (
            <button
              key={k}
              type="button"
              onClick={() => setSelectedTower(k)}
              className={`p-2 rounded-xl border text-left cursor-pointer ${
                selectedTower === k
                  ? 'bg-[#171E3E] border-[#22D3EE]'
                  : 'bg-white/[0.03] border-white/[0.08]'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-white">
                <span style={{ color: ts.color }}>{ts.name}</span>
                <span className="font-mono text-[#22D3EE]">{ts.cost}</span>
              </div>
              <p className="text-[10px] text-[#8E99B8]">{ts.desc}</p>
            </button>
          );
        })}
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-white/[0.12]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onClick={handleCanvasClick}
          className="w-full h-auto block cursor-crosshair"
        />
        {hud.status !== 'playing' && (
          <div className="absolute inset-0 bg-[#070B1E]/86 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <Trophy
              className={`w-10 h-10 ${hud.status === 'won' ? 'text-amber-300' : 'text-rose-400'}`}
            />
            <h3 className="font-display text-xl font-semibold text-white">
              {hud.status === 'won' ? 'Nexus Core Defended!' : 'Core Breached'}
            </h3>
            <p className="text-xs text-[#9BA6C5]">
              {hud.status === 'won'
                ? `Survived all ${hud.totalWaves} tactical waves in ${cfg.battlefieldName}!`
                : `Reached Wave ${hud.wave} — try combining Frost Relays with Prism Cannons.`}
            </p>
            <button
              type="button"
              onClick={() => setRunId((r) => r + 1)}
              className="px-4 py-2 rounded-xl bg-[#7C5CFF] text-white text-xs font-semibold cursor-pointer"
            >
              Deploy Again
            </button>
          </div>
        )}
      </div>

      <p className="text-[11px] text-[#8E99B8]">
        Select a Turret Class above, click the glowing square build pads along the lane, then click Launch Wave!
      </p>
    </div>
  );
}
