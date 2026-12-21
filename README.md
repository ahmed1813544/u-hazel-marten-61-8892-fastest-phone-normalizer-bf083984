# Fastest Phone Normalizer

[![bounty](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/ahmed1813544/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/ahmed1813544/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)

Entry for the [Fastest Phone Normalizer](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984) bounty on [make.fun](https://make.fun).

A single-pass, byte-level Node.js 22 program that normalizes messy
international phone numbers to E.164 form (or `INVALID`), following the
seven steps and the 46-country calling-code table in the kit's `RULES.txt`:
extensions in every marker form are dropped, `+` / `00` / `011` prefixes
are read, trunk zeros are handled per country (Italy keeps its `0`), and
bare ten-digit numbers are read as North American numbers.

## Layout

- `main.ts` — the entrypoint (imports the program below).
- `norm.mjs` — the normalizer. It reads the test's lines from
  `/input/<id>.in` (or `$MAKEFUN_INPUT_DIR`) and writes one answer line
  per input line to `/output/<id>.out` (or `$MAKEFUN_OUTPUT_DIR`).

## Run

```sh
node main.ts
```

No dependencies, no network, no generated code — just Node.js 22.
