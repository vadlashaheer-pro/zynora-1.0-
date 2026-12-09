import React, { useMemo, useState } from 'react';
import { Lightbulb, RotateCcw, Trophy } from 'lucide-react';
import type { AdvancedGameSpec } from '../../../types/gameStudio';
import { playGameSfx } from '../soundFx';

interface Props {
  spec: AdvancedGameSpec;
  muted: boolean;
  onScoreChange?: (score: number) => void;
}

type TileKind = 'source' | 'receiver' | 'straight' | 'elbow' | 'tee';
interface TileCell {
  kind: TileKind;
  rot: number; // 0, 1, 2, 3 (90 deg clockwise)
  solutionRot: number;
}

// Directions: 0 = Up, 1 = Right, 2 = Down, 3 = Left
function getOpenPorts(kind: TileKind, rot: number): number[] {
  const base: Record<TileKind, number[]> = {
    source: [1, 2],
    receiver: [3],
    straight: [1, 3],
    elbow: [0, 1],
    tee: [0, 1, 3],
  };
  return base[kind].map((d) => (d + rot) % 4);
}

const LEVELS: TileCell[][][] = [
  // Level 1 (4x4)
  [
    [
      { kind: 'source', rot: 0, solutionRot: 0 },
      { kind: 'straight', rot: 1, solutionRot: 0 },
      { kind: 'elbow', rot: 0, solutionRot: 2 },
      { kind: 'receiver', rot: 0, solutionRot: 0 },
    ],
    [
      { kind: 'straight', rot: 0, solutionRot: 1 },
      { kind: 'elbow', rot: 3, solutionRot: 1 },
      { kind: 'tee', rot: 1, solutionRot: 3 },
      { kind: 'straight', rot: 1, solutionRot: 0 },
    ],
    [
      { kind: 'elbow', rot: 2, solutionRot: 0 },
      { kind: 'straight', rot: 1, solutionRot: 0 },
      { kind: 'elbow', rot: 1, solutionRot: 3 },
      { kind: 'elbow', rot: 0, solutionRot: 2 },
    ],
    [
      { kind: 'elbow', rot: 0, solutionRot: 0 },
      { kind: 'straight', rot: 1, solutionRot: 0 },
      { kind: 'straight', rot: 1, solutionRot: 0 },
      { kind: 'receiver', rot: 2, solutionRot: 0 },
    ],
  ],
  // Level 2 (4x4)
  [
    [
      { kind: 'source', rot: 0, solutionRot: 0 },
      { kind: 'tee', rot: 0, solutionRot: 2 },
      { kind: 'straight', rot: 1, solutionRot: 0 },
      { kind: 'receiver', rot: 2, solutionRot: 0 },
    ],
    [
      { kind: 'elbow', rot: 2, solutionRot: 0 },
      { kind: 'elbow', rot: 1, solutionRot: 3 },
      { kind: 'elbow', rot: 0, solutionRot: 2 },
      { kind: 'straight', rot: 0, solutionRot: 1 },
    ],
    [
      { kind: 'straight', rot: 0, solutionRot: 1 },
      { kind: 'elbow', rot: 0, solutionRot: 1 },
      { kind: 'tee', rot: 2, solutionRot: 0 },
      { kind: 'elbow', rot: 1, solutionRot: 3 },
    ],
    [
      { kind: 'elbow', rot: 2, solutionRot: 0 },
      { kind: 'straight', rot: 1, solutionRot: 0 },
      { kind: 'receiver', rot: 1, solutionRot: 0 },
      { kind: 'receiver', rot: 3, solutionRot: 0 },
    ],
  ],
];

// Clean deterministic guaranteed-solvable level builder
function buildSolvableGrid(levelIdx: number): TileCell[][] {
  // Hand-verified 4x4 circuits where every receiver is reachable from (0,0)
  if (levelIdx === 0) {
    // Path: (0,0)->(0,1)->(0,2)->(0,3) [receiver] AND (0,0)->(1,0)->(2,0)->(2,1)->(2,2)->(3,2)->(3,3) [receiver]
    const sol: [TileKind, number][][] = [
      [['source', 0], ['straight', 0], ['straight', 0], ['receiver', 0]],
      [['straight', 1], ['elbow', 2], ['straight', 0], ['elbow', 3]],
      [['elbow', 0], ['straight', 0], ['elbow', 2], ['straight', 1]],
      [['elbow', 0], ['straight', 0], ['elbow', 0], ['receiver', 0]],
    ];
    return sol.map((row, r) =>
      row.map(([kind, solutionRot], c) => ({
        kind,
        solutionRot,
        rot: kind === 'source' ? solutionRot : (solutionRot + ((r + c) % 3) + 1) % 4,
      }))
    );
  }
  // Level 2: branching tee at (0,1) -> (0,2)->(0,3)[R] and (1,1)->(1,2)->(2,2)->(2,3)[R] and (0,0)->(1,0)->(2,0)->(3,0)->(3,1)[R]
  const sol2: [TileKind, number][][] = [
    [['source', 0], ['tee', 2], ['straight', 0], ['receiver', 0]],
    [['straight', 1], ['elbow', 0], ['elbow', 2], ['elbow', 3]],
    [['straight', 1], ['elbow', 1], ['elbow', 0], ['receiver', 0]],
    [['elbow', 0], ['receiver', 0], ['straight', 0], ['elbow', 3]],
  ];
  return sol2.map((row, r) =>
    row.map(([kind, solutionRot], c) => ({
      kind,
      solutionRot,
      rot: kind === 'source' ? solutionRot : (solutionRot + ((r * 2 + c) % 3) + 1) % 4,
    }))
  );
}

export function PuzzleGameEngine({ spec, muted, onScoreChange }: Props) {
  const [level, setLevel] = useState(0);
  const [grid, setGrid] = useState<TileCell[][]>(() => buildSolvableGrid(0));
  const [moves, setMoves] = useState(0);
  const [hintCell, setHintCell] = useState<string | null>(null);

  // BFS live energy flow from (0,0)
  const { powered, allReceiversLit } = useMemo(() => {
    const rows = grid.length;
    const cols = grid[0].length;
    const lit = new Set<string>(['0,0']);
    const queue: [number, number][] = [[0, 0]];
    const dirs: [number, number][] = [
      [-1, 0], // 0 Up
      [0, 1], // 1 Right
      [1, 0], // 2 Down
      [0, -1], // 3 Left
    ];

    while (queue.length > 0) {
      const [r, c] = queue.shift()!;
      const cell = grid[r][c];
      const ports = getOpenPorts(cell.kind, cell.rot);
      for (const dir of ports) {
        const nr = r + dirs[dir][0];
        const nc = c + dirs[dir][1];
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        const key = `${nr},${nc}`;
        if (lit.has(key)) continue;
        const neighbor = grid[nr][nc];
        const opp = (dir + 2) % 4;
        if (getOpenPorts(neighbor.kind, neighbor.rot).includes(opp)) {
          lit.add(key);
          queue.push([nr, nc]);
        }
      }
    }

    let receivers = 0;
    let receiversLit = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c].kind === 'receiver') {
          receivers += 1;
          if (lit.has(`${r},${c}`)) receiversLit += 1;
        }
      }
    }
    return { powered: lit, allReceiversLit: receivers > 0 && receivers === receiversLit };
  }, [grid]);

  const rotateTile = (r: number, c: number) => {
    if (grid[r][c].kind === 'source' || allReceiversLit) return;
    playGameSfx('click', muted);
    setHintCell(null);
    setMoves((m) => m + 1);
    setGrid((prev) =>
      prev.map((row, ri) =>
        row.map((cell, ci) =>
          ri === r && ci === c ? { ...cell, rot: (cell.rot + 1) % 4 } : cell
        )
      )
    );
  };

  const triggerHint = () => {
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        const cell = grid[r][c];
        if (cell.kind !== 'source' && cell.rot !== cell.solutionRot) {
          setHintCell(`${r},${c}`);
          playGameSfx('unlock', muted);
          return;
        }
      }
    }
  };

  const loadLevel = (idx: number) => {
    setLevel(idx);
    setGrid(buildSolvableGrid(idx));
    setMoves(0);
    setHintCell(null);
  };

  const handleNextOrFinish = () => {
    playGameSfx('victory', muted);
    onScoreChange?.(Math.max(400, 1400 - moves * 20));
    if (level < LEVELS.length - 1) {
      loadLevel(level + 1);
    } else {
      loadLevel(0);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[#22D3EE] font-semibold">
            GRID LEVEL {level + 1}/{LEVELS.length}
          </span>
          <span className="font-mono text-white">MOVES: {moves}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={triggerHint}
            className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs inline-flex items-center gap-1 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>Hint</span>
          </button>
          <button
            type="button"
            onClick={() => loadLevel(level)}
            className="px-2.5 py-1 rounded-lg bg-white/[0.06] text-xs text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <div
        className="relative rounded-2xl p-6 border border-white/[0.12] flex flex-col items-center justify-center"
        style={{
          background: `linear-gradient(155deg, ${spec.palette.bgTop}, ${spec.palette.bgBottom})`,
        }}
      >
        <div className="grid grid-cols-4 gap-2.5 w-full max-w-[360px]">
          {grid.map((row, r) =>
            row.map((cell, c) => {
              const key = `${r},${c}`;
              const isLit = powered.has(key);
              const isHint = hintCell === key;
              const ports = getOpenPorts(cell.kind, cell.rot);
              const pipeColor = isLit ? spec.palette.primary : '#475569';

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => rotateTile(r, c)}
                  className={`aspect-square rounded-xl border relative transition-all cursor-pointer ${
                    isHint
                      ? 'border-amber-300 bg-amber-500/15 ring-2 ring-amber-300/60'
                      : isLit
                        ? 'border-[#22D3EE]/55 bg-[#121D3A]'
                        : 'border-white/[0.1] bg-[#0B1022] hover:border-white/25'
                  }`}
                >
                  <svg viewBox="0 0 100 100" className="w-full h-full">
                    {ports.includes(0) && (
                      <line x1="50" y1="50" x2="50" y2="0" stroke={pipeColor} strokeWidth="14" strokeLinecap="round" />
                    )}
                    {ports.includes(1) && (
                      <line x1="50" y1="50" x2="100" y2="50" stroke={pipeColor} strokeWidth="14" strokeLinecap="round" />
                    )}
                    {ports.includes(2) && (
                      <line x1="50" y1="50" x2="50" y2="100" stroke={pipeColor} strokeWidth="14" strokeLinecap="round" />
                    )}
                    {ports.includes(3) && (
                      <line x1="50" y1="50" x2="0" y2="50" stroke={pipeColor} strokeWidth="14" strokeLinecap="round" />
                    )}
                    <circle
                      cx="50"
                      cy="50"
                      r={cell.kind === 'source' || cell.kind === 'receiver' ? 20 : 10}
                      fill={
                        cell.kind === 'source'
                          ? '#22D3EE'
                          : cell.kind === 'receiver'
                            ? isLit
                              ? '#34D399'
                              : '#F59E0B'
                            : pipeColor
                      }
                    />
                  </svg>
                </button>
              );
            })
          )}
        </div>

        {allReceiversLit && (
          <div className="mt-5 p-4 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-center space-y-2 w-full max-w-[360px]">
            <div className="inline-flex items-center gap-2 text-emerald-300 font-semibold text-sm">
              <Trophy className="w-4 h-4" />
              <span>Circuit Synchronized in {moves} Moves!</span>
            </div>
            <div>
              <button
                type="button"
                onClick={handleNextOrFinish}
                className="px-4 py-1.5 rounded-lg bg-[#22D3EE] text-[#050814] text-xs font-semibold cursor-pointer"
              >
                {level < LEVELS.length - 1 ? 'Next Logic Grid' : 'Play Again'}
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="text-[11px] text-[#8E99B8]">
        Click any conduit tile to rotate 90° and route power from the cyan Core (top-left) to every golden Crystal Receiver.
      </p>
    </div>
  );
}
