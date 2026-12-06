// main.ts — driver for the two-phase Rubik's Cube solver in solver.ts.
//
// Reads /input/<id>/cube.txt for every instance id (i001..i010), solves each
// cube, verifies the solution on the scrambled cube, and writes
// /output/<id>/solution.txt. INPUT_DIR / OUTPUT_DIR (and the kit's
// MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR) override the default directories
// for local runs. Deterministic: the solver budgets fixed search-node counts,
// never the wall clock, so two runs write identical bytes.

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MOVE_NAMES, TABLES, applyMoves, cloneCubies, faceletsToCubies, isSolved, solveCube } from './solver.ts';

const I = process.env.MAKEFUN_INPUT_DIR ?? process.env.INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? process.env.OUTPUT_DIR ?? '/output';

const ids = readdirSync(I).sort().filter((d) => /^i\d{3}$/.test(d));
for (const id of ids) {
  const text = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = faceletsToCubies(text);
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const found = solveCube(cube);
  const outDir = join(O, id);
  mkdirSync(outDir, { recursive: true });
  const outFile = join(outDir, 'solution.txt');
  if (existsSync(outFile)) rmSync(outFile);
  if (found === null) {
    // No solution inside the node budget: write an empty answer rather than
    // leaving the instance unanswered.
    writeFileSync(outFile, '\n');
    continue;
  }
  // Verify the solution solves this cube before writing it out.
  const check = cloneCubies(cube);
  applyMoves(check, found.moves, TABLES.turns);
  if (!isSolved(check)) throw new Error(`solution for ${id} does not solve the cube`);
  const text = found.moves.map((m) => MOVE_NAMES[m]).join(' ') + '\n';
  writeFileSync(outFile, text);
  // Read the written file back and confirm it still holds a solving move
  // string, so a short write or a stale file can never pass silently.
  const back = readFileSync(outFile, 'utf8');
  if (back !== text) throw new Error(`solution for ${id} failed its read-back`);
  const movesBack = back.trim() === '' ? [] : back.trim().split(/\s+/).map((tok) => MOVE_NAMES.indexOf(tok));
  if (movesBack.some((m) => m < 0)) throw new Error(`solution for ${id} failed its read-back`);
  const recheck = cloneCubies(cube);
  applyMoves(recheck, movesBack, TABLES.turns);
  if (!isSolved(recheck)) throw new Error(`solution for ${id} failed its read-back`);
}
