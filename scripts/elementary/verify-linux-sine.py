"""Replay a recorded Linux elementary-function observation with MPFR and GNU R.

Run after pnpm build with NATIVR_RSCRIPT and libmpfr.so.6 available. This
advisory probe does not modify package observations or compatibility tiers.
"""

import ctypes as c
import hashlib
import json
import os
import platform
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[2]


class MpfrNumber(c.Structure):
    # Public mpfr_t layout on the Linux x86-64 target.
    _fields_ = [("precision", c.c_long), ("sign", c.c_int),
                ("exponent", c.c_long), ("digits", c.POINTER(c.c_ulong))]


def reference_sine(x, precision):
    lib = c.CDLL("libmpfr.so.6")
    ptr = c.POINTER(MpfrNumber)
    lib.mpfr_init2.argtypes = [ptr, c.c_long]
    lib.mpfr_clear.argtypes = [ptr]
    lib.mpfr_set_d.argtypes = [ptr, c.c_double, c.c_int]
    lib.mpfr_sin.argtypes = [ptr, ptr, c.c_int]
    lib.mpfr_get_d.argtypes = [ptr, c.c_int]
    lib.mpfr_get_d.restype = c.c_double
    source, target = MpfrNumber(), MpfrNumber()
    lib.mpfr_init2(source, precision)
    lib.mpfr_init2(target, precision)
    try:
        nearest = 0
        lib.mpfr_set_d(source, x, nearest)
        lib.mpfr_sin(target, source, nearest)
        return lib.mpfr_get_d(target, nearest)
    finally:
        lib.mpfr_clear(target)
        lib.mpfr_clear(source)


def main():
    evidence = ROOT / "compatibility/package-check-evidence/numDeriv-linux-0.544.0.json"
    record = json.loads(evidence.read_text())
    if platform.system() != "Linux" or platform.machine() != "x86_64":
        raise SystemExit("This probe requires x86-64 Linux")
    if os.confstr("CS_GNU_LIBC_VERSION") != "glibc " + record["glibc"]:
        raise SystemExit("The glibc version differs from the recorded platform")
    case = record["sine"]
    asset = ROOT / "packages/nativr/dist/assets/elementary.wasm"
    if hashlib.sha256(asset.read_bytes()).hexdigest() != case["moduleSha256"]:
        raise SystemExit("Unexpected elementary module digest")
    x = float.fromhex(case["input"])
    wasm = subprocess.check_output([
        "node", "--input-type=module", "-e",
        """import {readFileSync} from "node:fs";
        const {instance} = await WebAssembly.instantiate(readFileSync(process.argv[1]));
        console.log(instance.exports.sin(Number(process.argv[2])));""",
        str(asset), repr(x),
    ], text=True)
    oracle = subprocess.check_output([
        os.environ["NATIVR_RSCRIPT"], "--vanilla", "-e",
        'stopifnot(getRversion() == "4.6.1");cat(sprintf("%a",sin(' + x.hex() + ')))',
    ], text=True, env=dict(os.environ, LC_ALL="C", LANG="C"))
    results = {"nativr": float(wasm).hex(), "oracle": float.fromhex(oracle).hex()}
    for precision in (53, 256, 512):
        results[f"mpfr{precision}"] = reference_sine(x, precision).hex()
    print(json.dumps(results))
    if any(results[key] != case[key] for key in ("nativr", "oracle")):
        raise SystemExit("The recorded binary64 values did not reproduce")
    if any(results[f"mpfr{p}"] != case["mpfr"] for p in (53, 256, 512)):
        raise SystemExit("The independent reference did not reproduce")
    if results["nativr"] != case["mpfr"] or results["oracle"] == case["mpfr"]:
        raise SystemExit("This observation is not an oracle libm deviation")


if __name__ == "__main__":
    main()
