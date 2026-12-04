import gzip
import os
import struct
import sys

XXTEA_KEY = b"aea6674c-1c47-4d"


def xxtea_decrypt(data: bytes, key: bytes = XXTEA_KEY) -> bytes:
    if not data:
        return data
    m = (len(data) + 3) // 4
    v = list(struct.unpack(f"{m}I", data.ljust(m * 4, b"\x00")))
    k = list(struct.unpack("4I", key.ljust(16, b"\x00")[:16]))
    n = len(v) - 1
    if n < 1:
        return data
    z, y = v[n], v[0]
    delta = 0x9E3779B9
    q = 6 + 52 // (n + 1)
    sum_val = (q * delta) & 0xFFFFFFFF
    while sum_val != 0:
        e = (sum_val >> 2) & 3
        for p in range(n, 0, -1):
            z = v[p - 1]
            y = v[p] = (
                v[p]
                - (((z >> 5 ^ y << 2) + (y >> 3 ^ z << 4)) ^ ((sum_val ^ y) + (k[(p & 3) ^ e] ^ z)))
            ) & 0xFFFFFFFF
        z = v[n]
        y = v[0] = (
            v[0]
            - (((z >> 5 ^ y << 2) + (y >> 3 ^ z << 4)) ^ ((sum_val ^ y) + (k[(0 & 3) ^ e] ^ z)))
        ) & 0xFFFFFFFF
        sum_val = (sum_val - delta) & 0xFFFFFFFF
    out_len = v[-1]
    raw = struct.pack(f"{len(v)}I", *v)
    return raw[:out_len] if 0 <= out_len <= (len(v) - 1) * 4 else raw


def decrypt_dir(src_root: str, out_root: str) -> int:
    count = 0
    for dp, _, files in os.walk(src_root):
        for fn in files:
            if not fn.endswith(".jsc"):
                continue
            src = os.path.join(dp, fn)
            rel = os.path.relpath(src, src_root)[:-4] + ".js"
            dst = os.path.join(out_root, rel)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            with open(src, "rb") as f:
                enc = f.read()
            dec = xxtea_decrypt(enc, XXTEA_KEY)
            if dec[:2] == b"\x1f\x8b":
                dec = gzip.decompress(dec)
            with open(dst, "wb") as f:
                f.write(dec)
            count += 1
            print(f"{len(dec):>8d}  {dst}")
    return count


if __name__ == "__main__":
    src_dir = sys.argv[1] if len(sys.argv) > 1 else r"F:\workspace code\py\jwm.v4.6.0\assets"
    out_dir = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.dirname(__file__)), "decrypted_js")
    total = decrypt_dir(src_dir, out_dir)
    print(f"Decrypted {total} files with XXTEA key {XXTEA_KEY.decode()}")
