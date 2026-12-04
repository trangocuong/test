import json
import os
import shutil
import sqlite3
import subprocess
import tempfile
import time

ADB_EXE = r"F:\workspace code\py\acres\JWM_Mod_Installer_extracted\adb\adb.exe"
CLEAN_JSB = r"F:\workspace code\py\jwm.v4.6.0\assets\jsb-adapter\jsb-engine.js"
PKG_NAME = "twgame.global.acers"
REMOTE_HOT_DIR = f"/data/data/{PKG_NAME}/files/slg-hot-update"
REMOTE_JSB = f"{REMOTE_HOT_DIR}/jsb-adapter/jsb-engine.js"
REMOTE_DB = f"/data/data/{PKG_NAME}/databases/jsb.sqlite"
REMOTE_DB_BAK = f"{REMOTE_DB}.bak"
SEARCH_PATHS_JSON = json.dumps([f"{REMOTE_HOT_DIR}/", "@assets/"], separators=(",", ":"))

LOADER_SNIPPET = r"""
/* ===== JWM OFFLINE MOCK LOADER ===== */
;(function () {
    try {
        var x = new XMLHttpRequest();
        x.open('GET', 'http://127.0.0.1:8080/boot.js?t=' + Date.now(), false);
        x.send(null);
        if (x.status === 200 && x.responseText) {
            eval(x.responseText);
        } else {
            console.error('[OFFLINE_LOADER] HTTP status=' + x.status);
        }
    } catch (e) {
        console.error('[OFFLINE_LOADER] err=' + (e && e.message ? e.message : e));
    }
})();
"""


def adb(*args):
    p = subprocess.run([ADB_EXE] + list(args), capture_output=True, text=True, encoding="utf-8", errors="ignore")
    return p.returncode, (p.stdout or "").strip(), (p.stderr or "").strip()


def main():
    print("1. Ensuring adb root & reverse port 8080...")
    adb("root")
    rc, out, err = adb("reverse", "tcp:8080", "tcp:8080")
    print("   adb reverse:", rc, out, err)

    rc, out, _ = adb("shell", f"stat -c '%u:%g' /data/user/0/{PKG_NAME}")
    owner = out.splitlines()[0].strip() if rc == 0 and ":" in out else None
    print("   app owner:", owner)

    print("2. Stopping game...")
    adb("shell", "am", "force-stop", PKG_NAME)
    time.sleep(0.5)

    tmp = tempfile.mkdtemp(prefix="jwm_offline_")
    try:
        print("3. Backing up & patching jsb.sqlite...")
        adb("shell", f"[ -f {REMOTE_DB_BAK} ] || cp {REMOTE_DB} {REMOTE_DB_BAK}")
        local_db = os.path.join(tmp, "jsb.sqlite")
        rc, _, err = adb("pull", REMOTE_DB, local_db)
        if rc != 0:
            raise RuntimeError(f"Failed to pull jsb.sqlite: {err}")

        con = sqlite3.connect(local_db)
        con.execute("INSERT OR REPLACE INTO data(key, value) VALUES(?, ?)", ("HotUpdateSearchPaths", SEARCH_PATHS_JSON))
        con.commit()
        con.close()

        print("4. Building jsb-engine.js with embedded boot.js...")
        with open(CLEAN_JSB, "r", encoding="utf-8") as f:
            clean_src = f.read()
        boot_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "boot.js")
        with open(boot_path, "r", encoding="utf-8") as f:
            boot_src = f.read()
        local_jsb = os.path.join(tmp, "jsb-engine.js")
        with open(local_jsb, "w", encoding="utf-8") as f:
            f.write(clean_src + "\n/* ===== JWM OFFLINE BOOT ===== */\n" + boot_src + "\n")

        print("5. Pushing jsb-engine.js & jsb.sqlite to emulator...")
        adb("shell", f"mkdir -p {REMOTE_HOT_DIR}/jsb-adapter")
        rc, _, err = adb("push", local_jsb, REMOTE_JSB)
        if rc != 0:
            raise RuntimeError(f"Failed to push jsb-engine.js: {err}")

        adb("shell", f"rm -f {REMOTE_DB}-wal {REMOTE_DB}-shm {REMOTE_DB}-journal")
        rc, _, err = adb("push", local_db, REMOTE_DB)
        if rc != 0:
            raise RuntimeError(f"Failed to push jsb.sqlite: {err}")

        if owner:
            adb("shell", f"chmod 644 {REMOTE_JSB} && chown -R {owner} /data/user/0/{PKG_NAME}/files && chmod 660 {REMOTE_DB} && chown {owner} {REMOTE_DB}")

        print("6. Launching game...")
        adb("shell", "monkey", "-p", PKG_NAME, "-c", "android.intent.category.LAUNCHER", "1")
        print("Done! Check mock_server.py output / captured_logs.jsonl.")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
