// solve.js — a fast, exact drop-in for makefun-diff 1.0.0 (line diff).
//
// Method: cut both texts into lines (a line ends after every "\n"; a final
// line without "\n" is a line too; "\r" stays part of its line), intern the
// lines to small integer ids so every later comparison is one integer
// compare, trim the common line prefix and then the common line suffix of
// what is left, run Myers' greedy O(ND) search over the middle with
// makefun-diff's tie-break (when a deletion and an insertion reach the same
// point, the deletion's path is kept), backtrack through the stored V
// arrays, and render makefun-diff's patch format byte for byte.
//
// No dependencies. The only export is run(input): input is { old, new },
// and the return value is the patch as one string.

export function run(input) {
  const src =
    input != null && typeof input.old === "string" ? input : input.input;
  const oldText = src.old;
  const newText = src.new;

  const oldLines = splitLines(oldText);
  const newLines = splitLines(newText);
  const nA = oldLines.length;
  const nB = newLines.length;

  // Intern every line to an id shared by both texts.
  const ids = new Map();
  const A = new Int32Array(nA);
  const B = new Int32Array(nB);
  for (let i = 0; i < nA; i++) {
    const s = oldLines[i];
    let id = ids.get(s);
    if (id === undefined) {
      id = ids.size;
      ids.set(s, id);
    }
    A[i] = id;
  }
  for (let i = 0; i < nB; i++) {
    const s = newLines[i];
    let id = ids.get(s);
    if (id === undefined) {
      id = ids.size;
      ids.set(s, id);
    }
    B[i] = id;
  }

  // Common line prefix, then common line suffix of the remainder.
  let p = 0;
  const pLim = nA < nB ? nA : nB;
  while (p < pLim && A[p] === B[p]) p++;
  let sA = nA;
  let sB = nB;
  while (sA > p && sB > p && A[sA - 1] === B[sB - 1]) {
    sA--;
    sB--;
  }

  // The middle region, where the edits live.
  const n = sA - p;
  const m = sB - p;

  // Middle edit ops: 0 keep, 1 delete an old line, 2 insert a new line.
  let mid;
  if (n === 0) {
    mid = new Array(m).fill(2);
  } else if (m === 0) {
    mid = new Array(n).fill(1);
  } else {
    mid = myers(A, B, p, n, m);
  }

  // Full op list: prefix keeps, middle ops, suffix keeps.
  const suf = nA - sA;
  const ops = new Array(p + mid.length + suf);
  ops.fill(0, 0, p);
  for (let i = 0; i < mid.length; i++) ops[p + i] = mid[i];
  ops.fill(0, p + mid.length);

  return render(oldLines, newLines, ops);
}

// Cut a text into lines. A line ends after every "\n" (the "\n" stays part
// of the line); a last line with no "\n" is a line too. "" has no lines.
function splitLines(s) {
  const out = [];
  let start = 0;
  for (;;) {
    const idx = s.indexOf("\n", start);
    if (idx === -1) break;
    out.push(s.slice(start, idx + 1));
    start = idx + 1;
  }
  if (start < s.length) out.push(s.slice(start));
  return out;
}

// Myers' greedy search over A[p .. p+n) against B[p .. p+m), returning the
// middle edit ops in order (0 keep, 1 delete, 2 insert). The search keeps,
// on each diagonal, the path reaching furthest into the old text; when a
// deletion and an insertion reach the same point the deletion's path wins
// (insertion only when it reaches strictly further). V arrays are stored
// per depth so the path can be walked back.
function myers(A, B, p, n, m) {
  const max = n + m;
  const off = max;
  const v = new Int32Array(2 * max + 1);
  v[1 + off] = 0;
  const trace = [];
  let D = -1;
  outer: for (let d = 0; d <= max; d++) {
    // k = -d: insertion only, from diagonal -(d-1).
    let ki = off - d;
    let x = v[ki + 1];
    let y = x + d;
    let ax = p + x;
    let by = p + y;
    // Follow the run of lines equal in both as far as it goes. The id
    // compare comes first: an out-of-range read is undefined, which never
    // equals a real id, so the bounds only matter once a run is underway.
    while (A[ax] === B[by] && x < n && y < m) {
      x++;
      y++;
      ax++;
      by++;
    }
    v[ki] = x;
    if (x >= n && y >= m) {
      D = d;
      break outer;
    }
    // Interior diagonals: insertion only when it reaches strictly further
    // than the deletion, so a tie keeps the deletion's path.
    for (let k = -d + 2; k < d; k += 2) {
      ki += 2;
      const down = v[ki - 1] + 1;
      const right = v[ki + 1];
      x = right > down ? right : down;
      y = x - k;
      ax = p + x;
      by = p + y;
      while (A[ax] === B[by] && x < n && y < m) {
        x++;
        y++;
        ax++;
        by++;
      }
      v[ki] = x;
      if (x >= n && y >= m) {
        D = d;
        break outer;
      }
    }
    // k = d: deletion only, from diagonal d-1. (For d = 0 this is the same
    // diagonal as k = -d, already done above.)
    if (d > 0) {
      ki += 2;
      x = v[ki - 1] + 1;
      y = x - d;
      ax = p + x;
      by = p + y;
      while (A[ax] === B[by] && x < n && y < m) {
        x++;
        y++;
        ax++;
        by++;
      }
      v[ki] = x;
      if (x >= n && y >= m) {
        D = d;
        break outer;
      }
    }
    trace.push(v.slice(off - d, off + d + 1));
  }

  // Walk the path back from (n, m), collecting ops in reverse.
  const ops = [];
  let x = n;
  let y = m;
  for (let d = D; d >= 1; d--) {
    const vd = trace[d - 1];
    const op = d - 1; // vd holds V_{d-1}; index of diagonal k is k + op
    const k = x - y;
    let ins;
    if (k === -d) ins = true;
    else if (k === d) ins = false;
    else ins = vd[k + 1 + op] > vd[k - 1 + op] + 1;
    if (ins) {
      const px = vd[k + 1 + op];
      const xs = px; // snake started here, right after the insertion
      while (x > xs) {
        ops.push(0);
        x--;
        y--;
      }
      ops.push(2);
      x = px;
      y = px - (k + 1);
    } else {
      const px = vd[k - 1 + op];
      const xs = px + 1; // snake started here, right after the deletion
      while (x > xs) {
        ops.push(0);
        x--;
        y--;
      }
      ops.push(1);
      x = px;
      y = px - (k - 1);
    }
  }
  while (x > 0) {
    ops.push(0);
    x--;
    y--;
  }
  ops.reverse();
  return ops;
}

// Render makefun-diff's patch for the op list (0 keep, 1 delete, 2 insert)
// over oldLines / newLines.
function render(oldLines, newLines, ops) {
  // Change runs: maximal stretches of deletes/inserts, with positions.
  const runs = [];
  let totalDel = 0;
  let totalIns = 0;
  let ia = 0;
  let ib = 0;
  let i = 0;
  const L = ops.length;
  while (i < L) {
    if (ops[i] === 0) {
      ia++;
      ib++;
      i++;
      continue;
    }
    const sOp = i;
    const sIA = ia;
    const sIB = ib;
    let d = 0;
    let ins = 0;
    while (i < L && ops[i] !== 0) {
      if (ops[i] === 1) {
        d++;
        ia++;
      } else {
        ins++;
        ib++;
      }
      i++;
    }
    totalDel += d;
    totalIns += ins;
    runs.push({ sOp, eOp: i, sIA, sIB, eIA: ia, eIB: ib });
  }

  // Hunks: runs at most 6 kept lines apart share a hunk.
  const hunks = [];
  for (const r of runs) {
    const h = hunks[hunks.length - 1];
    if (h && r.sOp - h.last.eOp <= 6) h.last = r;
    else hunks.push({ first: r, last: r });
  }

  const out = [];
  out.push(
    "makefun-diff/1 old=" +
      oldLines.length +
      " new=" +
      newLines.length +
      " hunks=" +
      hunks.length +
      " deleted=" +
      totalDel +
      " inserted=" +
      totalIns +
      "\n",
  );

  let opIdx = 0;
  let ca = 0;
  let cb = 0;
  let prevEndOp = 0;
  for (let hi = 0; hi < hunks.length; hi++) {
    const h = hunks[hi];
    const nextStartOp =
      hi + 1 < hunks.length ? hunks[hi + 1].first.sOp : L;
    const ctxBefore = Math.min(3, h.first.sOp - prevEndOp);
    const ctxAfter = Math.min(3, nextStartOp - h.last.eOp);
    const sIA = h.first.sIA - ctxBefore;
    const sIB = h.first.sIB - ctxBefore;
    const eIA = h.last.eIA + ctxAfter;
    const eIB = h.last.eIB + ctxAfter;
    const startOp = h.first.sOp - ctxBefore;
    const endOp = h.last.eOp + ctxAfter;
    // Skip the kept lines before this hunk.
    while (opIdx < startOp) {
      ca++;
      cb++;
      opIdx++;
    }
    out.push(
      "@ " +
        (sIA + 1) +
        " " +
        (eIA - sIA) +
        " " +
        (sIB + 1) +
        " " +
        (eIB - sIB) +
        "\n",
    );
    while (opIdx < endOp) {
      const o = ops[opIdx];
      if (o === 0) {
        emitLine(out, "=", oldLines[ca]);
        ca++;
        cb++;
        opIdx++;
        continue;
      }
      // A change run: list its deletions first, then its insertions,
      // whatever order the edit script found them in.
      const dels = [];
      const inss = [];
      while (opIdx < endOp && ops[opIdx] !== 0) {
        if (ops[opIdx] === 1) {
          dels.push(oldLines[ca]);
          ca++;
        } else {
          inss.push(newLines[cb]);
          cb++;
        }
        opIdx++;
      }
      for (const ln of dels) emitLine(out, "-", ln);
      for (const ln of inss) emitLine(out, "+", ln);
    }
    prevEndOp = endOp;
  }
  return out.join("");
}

// One patch line: the tag plus the line itself. A line that ends its text
// with no newline is written with one and followed by a "%" line.
function emitLine(out, tag, line) {
  if (line.charCodeAt(line.length - 1) === 10) out.push(tag + line);
  else out.push(tag + line + "\n%\n");
}
