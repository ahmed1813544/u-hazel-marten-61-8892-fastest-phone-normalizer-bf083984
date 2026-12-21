// Fastest Phone Normalizer.
// Single-pass byte scanner: reads /input/<id>.in (or MAKEFUN_INPUT_DIR) and
// writes one E.164 line or INVALID per input line to /output/<id>.out
// (or MAKEFUN_OUTPUT_DIR). Follows the seven steps of the kit's RULES.txt.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

// Length-set helper: bit n set when a national number of n digits is allowed.
const M = (...ls) => { let m = 0; for (const l of ls) m |= 1 << l; return m; };

// [calling code, trunk prefix 0? (1/0), allowed-length mask, flags]
// flags: 0 = national number must not start with 0; 1 = Italy, may start
// with 0 and keeps it; 2 = North American plan, must start with 2-9.
const ROWS = [
  [1, 0, M(10), 2],
  [20, 1, M(8, 9, 10), 0],
  [27, 1, M(9), 0],
  [30, 0, M(10), 0],
  [31, 1, M(9), 0],
  [32, 1, M(8, 9), 0],
  [33, 1, M(9), 0],
  [34, 0, M(9), 0],
  [39, 0, M(6, 7, 8, 9, 10, 11), 1],
  [40, 1, M(9), 0],
  [41, 1, M(9), 0],
  [44, 1, M(9, 10), 0],
  [45, 0, M(8), 0],
  [46, 1, M(7, 8, 9), 0],
  [47, 0, M(8), 0],
  [48, 0, M(9), 0],
  [49, 1, M(6, 7, 8, 9, 10, 11), 0],
  [51, 1, M(8, 9), 0],
  [52, 0, M(10), 0],
  [55, 1, M(10, 11), 0],
  [56, 0, M(9), 0],
  [60, 1, M(8, 9, 10), 0],
  [61, 1, M(9), 0],
  [64, 1, M(8, 9, 10), 0],
  [65, 0, M(8), 0],
  [66, 1, M(8, 9), 0],
  [81, 1, M(9, 10), 0],
  [82, 1, M(8, 9, 10), 0],
  [84, 1, M(9, 10), 0],
  [86, 1, M(10, 11), 0],
  [90, 1, M(10), 0],
  [91, 1, M(10), 0],
  [92, 1, M(9, 10), 0],
  [94, 1, M(9), 0],
  [212, 1, M(9), 0],
  [234, 1, M(8, 10), 0],
  [254, 1, M(9), 0],
  [351, 0, M(9), 0],
  [353, 1, M(7, 8, 9), 0],
  [380, 1, M(9), 0],
  [420, 0, M(9), 0],
  [852, 0, M(8), 0],
  [886, 1, M(8, 9), 0],
  [966, 1, M(9), 0],
  [971, 1, M(8, 9), 0],
  [972, 1, M(8, 9), 0],
];

// No calling code is a prefix of another, so a two-digit code is decided by
// its first two digits and a three-digit code by its first three; code 1 is
// the only code starting with 1. by2/by3 map the code value to ROWS index + 1.
const by2 = new Int16Array(100);
const by3 = new Int16Array(1000);
const MASKS = new Int32Array(ROWS.length);
const TRUNK = new Uint8Array(ROWS.length);
const FLAGS = new Uint8Array(ROWS.length);
for (let i = 0; i < ROWS.length; i++) {
  const r = ROWS[i];
  MASKS[i] = r[2];
  TRUNK[i] = r[1];
  FLAGS[i] = r[3];
  if (r[0] >= 100) by3[r[0]] = i + 1;
  else if (r[0] >= 10) by2[r[0]] = i + 1;
}

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const inName = readdirSync(inDir).find((n) => n.endsWith(".in"));
const buf = readFileSync(inDir + "/" + inName);
const dig = Buffer.alloc(64); // scratch space for one line's digits
const INVALID = "INVALID";

// Normalize one line, buf[s..e) with any trailing CR already stripped.
// Returns the E.164 answer or "INVALID".
function normLine(s, e) {
  // Step 1: the extension. The tail starts at the first letter or '#'.
  let tail = -1;
  for (let i = s; i < e; i++) {
    const c = buf[i];
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 35) { tail = i; break; }
  }
  let numEnd = e;
  if (tail !== -1) {
    numEnd = tail;
    let j = tail;
    const c0 = buf[j];
    if (c0 === 35) { j++; } // '#' marker
    else if ((c0 | 32) === 120) { j++; } // 'x' marker
    else if ((c0 | 32) === 101) { // 'ext', 'ext.' or 'extension'
      if (e - j >= 9 &&
        (buf[j + 1] | 32) === 120 && (buf[j + 2] | 32) === 116 &&
        (buf[j + 3] | 32) === 101 && (buf[j + 4] | 32) === 110 &&
        (buf[j + 5] | 32) === 115 && (buf[j + 6] | 32) === 105 &&
        (buf[j + 7] | 32) === 111 && (buf[j + 8] | 32) === 110) j += 9;
      else if (e - j >= 4 && (buf[j + 1] | 32) === 120 &&
        (buf[j + 2] | 32) === 116 && buf[j + 3] === 46) j += 4;
      else if (e - j >= 3 && (buf[j + 1] | 32) === 120 &&
        (buf[j + 2] | 32) === 116) j += 3;
      else return INVALID;
    } else return INVALID;
    while (j < e && (buf[j] === 32 || buf[j] === 9)) j++; // blanks
    const d0 = j;
    while (j < e && buf[j] >= 48 && buf[j] <= 57) j++; // 1-6 digits
    const dc = j - d0;
    if (dc < 1 || dc > 6) return INVALID;
    while (j < e && (buf[j] === 32 || buf[j] === 9)) j++; // blanks
    if (j !== e) return INVALID; // anything else after the digits
  }

  // Step 2: characters. Digits, one '+' with no digit before it, and noise
  // (space, tab, '-', '.', '/', '(' , ')'); anything else is INVALID.
  let nd = 0;
  let plus = false;
  let seenDigit = false;
  for (let i = s; i < numEnd; i++) {
    const c = buf[i];
    if (c >= 48 && c <= 57) { dig[nd++] = c; seenDigit = true; }
    else if (c === 43) {
      if (plus || seenDigit) return INVALID;
      plus = true;
    } else if (c === 32 || c === 9 || c === 45 || c === 46 ||
      c === 47 || c === 40 || c === 41) { /* noise */ }
    else return INVALID;
  }
  if (nd === 0) return INVALID;

  // Step 3: the international prefix. Only one prefix is taken.
  let a = 0; // index into dig where the calling code starts
  if (plus) { /* digits are a calling code + national part */ }
  else if (nd >= 2 && dig[0] === 48 && dig[1] === 48) a = 2; // 00
  else if (nd >= 3 && dig[0] === 48 && dig[1] === 49 && dig[2] === 49) a = 3; // 011
  else if (dig[0] === 48) return INVALID; // trunk 0, no country named
  else if (nd === 10 && dig[0] >= 50 && dig[0] <= 57) {
    return "+1" + dig.toString("ascii", 0, 10); // North American, done
  }

  // Step 4: the calling code.
  const rem = nd - a;
  if (rem < 1) return INVALID;
  let row;
  let ccLen;
  if (dig[a] === 49) { row = 0; ccLen = 1; } // the only code starting with 1
  else if (rem >= 2) {
    const v2 = (dig[a] - 48) * 10 + (dig[a + 1] - 48);
    const r2 = by2[v2];
    if (r2) { row = r2 - 1; ccLen = 2; }
    else if (rem >= 3) {
      const r3 = by3[v2 * 10 + (dig[a + 2] - 48)];
      if (r3) { row = r3 - 1; ccLen = 3; }
      else return INVALID;
    } else return INVALID;
  } else return INVALID;

  // Step 5: the trunk prefix — drop one 0 where the table gives one.
  let b = a + ccLen;
  if (TRUNK[row] && b < nd && dig[b] === 48) b++;

  // Step 6: the national number — one of the table's lengths, and no
  // leading 0 except under +39; under +1 it must start with 2-9.
  const nlen = nd - b;
  if (nlen < 6 || nlen > 11) return INVALID;
  if ((MASKS[row] & (1 << nlen)) === 0) return INVALID;
  const f0 = dig[b];
  if (FLAGS[row] === 2) {
    if (f0 < 50 || f0 > 57) return INVALID;
  } else if (FLAGS[row] !== 1 && f0 === 48) return INVALID;

  // Step 7: the answer.
  if (b === a + ccLen) return "+" + dig.toString("ascii", a, nd);
  return "+" + dig.toString("ascii", a, a + ccLen) + dig.toString("ascii", b, nd);
}

// One pass over the input: split on LF, strip a trailing CR, normalize.
const out = [];
const n = buf.length;
let s = 0;
while (s < n) {
  let e = buf.indexOf(10, s);
  if (e < 0) e = n;
  let le = e;
  if (le > s && buf[le - 1] === 13) le--;
  out.push(normLine(s, le));
  s = e + 1;
}

writeFileSync(
  outDir + "/" + inName.slice(0, -3) + ".out",
  out.length ? out.join("\n") + "\n" : "",
);
