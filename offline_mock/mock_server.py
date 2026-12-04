import http.server
import json
import os
import threading
import time
from datetime import datetime

from game_configs import GameConfigs

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
BOOT_JS_PATH = os.path.join(BASE_DIR, "boot.js")
LOG_FILE_PATH = os.path.join(BASE_DIR, "captured_logs.jsonl")
HOST = "127.0.0.1"
PORT = 8080

MAIN_CITY_INDEX = 312 * 600 + 286  # (286, 312): clean 2x2 flat grass


class GameServerState:
    def __init__(self):
        self.lock = threading.Lock()
        self.cfg = GameConfigs()
        self.uid = "100001"
        self.user = {
            "uid": self.uid,
            "sessionId": "offline_session_100001",
            "sid": 0,
            "playSid": 0,
            "loginType": "google",
            "gold": 999999999,
            "ingot": 999999999,
            "voucher": 999999999,
            "warToken": 999999999,
            "nickname": "OfflineTester",
            "headIcon": 1,
            "maxLandCount": 50,
            "pawnSkinIds": [],
            "skinItemList": [],
            "citySkins": [],
            "equipList": [],
            "portrayalList": [],
            "policySlots": [],
            "rankRewardRecords": [],
            "noviceCompleteState": 1,
            "isNoviceComplete": True,
        }
        self.builds = self.cfg.get_initial_builds(MAIN_CITY_INDEX)
        self.unlock_pawn_ids = [3101]
        self.armys = [
            {
                "index": MAIN_CITY_INDEX,
                "uid": "army_1",
                "name": "Đội 1",
                "pawns": [
                    {
                        "index": MAIN_CITY_INDEX,
                        "uid": "p_1",
                        "point": {"x": 3, "y": 3},
                        "id": 3101,
                        "lv": 1,
                        "skinId": 0,
                        "curAnger": 0,
                        "treasures": [],
                    }
                ],
                "drillPawns": [],
                "curingPawns": [],
                "state": 0,
                "enterDir": 0,
                "owner": self.uid,
            }
        ]
        self._seq = 100

    def _next_id(self):
        self._seq += 1
        return self._seq

    def handle_rpc(self, route, payload, meta):
        payload = payload or {}
        meta = meta or {}
        with self.lock:
            if route == "lobby/HD_TryLogin":
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {
                        "accountToken": "offline_token_100001",
                        "uid": self.uid,
                        "sessionId": self.user["sessionId"],
                        "user": self.user,
                    },
                }

            if route == "lobby/HD_GetAccountInfo":
                return {"ecode": 0, "err": "", "data": {"user": self.user}}

            if route == "lobby/HD_EnterLobby":
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {"uid": self.uid, "sid": payload.get("sid") or 1},
                }

            if route == "lobby/HD_BuyPawnSkin":
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {
                        "skinItemList": self.user["skinItemList"],
                        "gold": self.user["gold"],
                        "ingot": self.user["ingot"],
                    },
                }

            if route == "lobby/HD_GetGameRecordOne":
                return {"ecode": 0, "err": "", "data": {"data": None}}

            if route == "lobby/HD_GetWeeklyRecommendShop":
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {
                        "pawnSkinIds": [],
                        "buildSkinIds": [],
                        "citySkinIds": [],
                        "headIconIds": [],
                        "chatEmojiIds": [],
                        "nextSurplusTime": 86400000,
                    },
                }

            if route == "game/HD_Entry":
                sid_val = payload.get("sid") or 1
                player_obj = {
                    "uid": self.uid,
                    "expBook": 999999,
                    "iron": 999999,
                    "upScroll": 9999,
                    "fixator": 9999,
                    "granaryCap": 9999999,
                    "warehouseCap": 9999999,
                    "cereal": {"value": 999999, "opHour": 1000},
                    "timber": {"value": 999999, "opHour": 1000},
                    "stone": {"value": 999999, "opHour": 1000},
                    "cerealConsume": 0,
                    "mainCityIndex": MAIN_CITY_INDEX,
                    "stamina": 200,
                    "isSettled": False,
                    "landCount": 1,
                    "builds": self.builds,
                    "unlockPawnIds": self.unlock_pawn_ids,
                    "unlockEquipIds": [],
                }
                world_obj = {
                    "mapId": 13,
                    "runTime": 1000,
                    "winCond": [1, 30000, -1, 3],
                    "captureNum": 0,
                    "gameOver": None,
                    "season": {"type": 1, "nextSeasonSurplusTime": 86400000, "policys": {}},
                    "players": [
                        {
                            "uid": self.uid,
                            "nickname": self.user["nickname"],
                            "headIcon": self.user["headIcon"],
                            "mainCityIndex": MAIN_CITY_INDEX,
                            "isSettled": False,
                            "maxLandCount": 50,
                        }
                    ],
                }
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {
                        "rst": {
                            "sid": sid_val,
                            "mapSize": {"x": 600, "y": 600},
                            "player": player_obj,
                            "world": world_obj,
                            "canBattleTime": [0, 0],
                            "guestCanCreateAlli": True,
                            "alliPolicySlotConf": {},
                        },
                        "canCreateAreaCount": [0],
                        "clientVersion": "4.6.0",
                        "clientBigVersion": "4.6.0",
                    },
                }

            if route == "game/HD_GetMapChunk":
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {
                        "cells": {
                            self.uid: {"indexs1": [], "indexs2": [], "cities": []}
                        }
                    },
                }

            if route == "game/HD_GetAreaInfo":
                req_idx = payload.get("index") or MAIN_CITY_INDEX
                is_main = req_idx == MAIN_CITY_INDEX
                if is_main:
                    return {
                        "ecode": 0,
                        "err": "",
                        "data": {
                            "data": {
                                "index": req_idx,
                                "owner": self.uid,
                                "cityId": 1001,
                                "hp": [100, 100],
                                "builds": self.builds,
                                "armys": self.armys,
                                "battle": None,
                                "isBattleEndTime": False,
                                "useBuildSkinMap": {},
                            }
                        },
                    }

                attr = meta.get("landAttr") or {}
                j_hp = meta.get("jsonHp") or []
                land_type = meta.get("landType") or 3
                is_boss = attr.get("hp") == -1
                if is_boss:
                    area_hp = [-1, -1]
                elif len(j_hp) >= 2:
                    area_hp = [j_hp[0] or 1, j_hp[1] or 1]
                else:
                    hp_val = attr.get("hp") or 1
                    area_hp = [hp_val, hp_val]

                armys_str = (
                    attr.get(f"armys_{land_type}")
                    or attr.get("armys_3")
                    or attr.get("armys_4")
                    or attr.get("armys_5")
                    or ""
                )
                pawns = []
                if armys_str:
                    for pidx, tok in enumerate(armys_str.split("|")):
                        ps = tok.split(",")
                        if len(ps) >= 3:
                            xy = ps[1].split("_")
                            pawns.append({
                                "index": req_idx,
                                "uid": f"npc_p_{req_idx}_{pidx}",
                                "point": {"x": int(xy[0]), "y": int(xy[1])},
                                "id": int(ps[0]),
                                "lv": int(ps[2]),
                                "skinId": 0,
                                "curAnger": 0,
                                "treasures": [],
                            })
                if is_boss and pawns:
                    eq = self.cfg.get_boss_random_equip(pawns[0]["id"], req_idx)
                    if eq:
                        pawns[0]["equip"] = eq

                area_armys = []
                if pawns:
                    area_armys.append({
                        "index": req_idx,
                        "uid": f"npc_army_{req_idx}",
                        "name": "NPC",
                        "pawns": pawns,
                        "drillPawns": [],
                        "curingPawns": [],
                        "state": 0,
                        "enterDir": 0,
                        "owner": "",
                    })
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {
                        "data": {
                            "index": req_idx,
                            "owner": "",
                            "cityId": 0,
                            "hp": area_hp,
                            "builds": [],
                            "armys": area_armys,
                            "battle": None,
                            "isBattleEndTime": False,
                            "useBuildSkinMap": {},
                        }
                    },
                }

            if route == "game/HD_GetPlayerArmys":
                return {"ecode": 0, "err": "", "data": {"list": self.armys}}

            if route == "game/HD_GetSelectArmys":
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {"list": self.armys, "canGotoCount": 2},
                }

            if route == "game/HD_UpAreaBuild":
                uid = payload.get("uid")
                up_idx = payload.get("index") or MAIN_CITY_INDEX
                new_lv = 2
                for b in self.builds:
                    if b["uid"] == uid:
                        b["lv"] = (b.get("lv") or 1) + 1
                        new_lv = b["lv"]
                        break
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {"output": None, "queues": []},
                    "clientSync": {"type": "buildUp", "index": up_idx, "uid": uid, "lv": new_lv},
                }

            if route == "game/HD_AddAreaBuild":
                add_idx = payload.get("index") or MAIN_CITY_INDEX
                bid = payload.get("id")
                nb = {
                    "index": add_idx,
                    "uid": f"b_{bid}_{self._next_id()}",
                    "point": {"x": 1, "y": 2},
                    "id": bid,
                    "lv": 1,
                }
                self.builds.append(nb)
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {"build": nb, "output": None, "queues": []},
                    "clientSync": {"type": "addBuild", "index": add_idx, "build": nb},
                }

            if route == "game/HD_DrillPawn":
                d_idx = payload.get("index") or MAIN_CITY_INDEX
                army_uid = payload.get("armyUid")
                tgt = None
                if army_uid:
                    for a in self.armys:
                        if a["uid"] == army_uid:
                            tgt = a
                            break
                if tgt is None:
                    tgt = {
                        "index": d_idx,
                        "uid": army_uid or f"army_{len(self.armys) + 1}",
                        "name": payload.get("armyName") or f"Đội {len(self.armys) + 1}",
                        "pawns": [],
                        "drillPawns": [],
                        "curingPawns": [],
                        "state": 0,
                        "enterDir": 0,
                        "owner": self.uid,
                    }
                    self.armys.append(tgt)
                n_p = len(tgt["pawns"])
                np = {
                    "index": d_idx,
                    "uid": f"p_{self._next_id()}",
                    "point": {"x": 1 + (n_p % 5), "y": 1 + (n_p // 5)},
                    "id": payload.get("id"),
                    "lv": 1,
                    "skinId": 0,
                    "curAnger": 0,
                    "treasures": [],
                }
                tgt["pawns"].append(np)
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {
                        "output": None,
                        "queues": {},
                        "army": tgt,
                        "upRecruitPawnCount": 0,
                    },
                    "clientSync": {"type": "updateArmy", "index": d_idx, "army": tgt},
                }

            if route in ("game/HD_CheckArmyName", "game/HD_OccupyCell", "game/HD_MoveCellArmy"):
                return {"ecode": 0, "err": "", "data": {}}

            # Unhandled route: let client fill default proto S2C
            return {"ecode": 0, "err": "", "data": None}


STATE = GameServerState()


class MockHandler(http.server.BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def _send_bytes(self, code, content_type, data: bytes):
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(data)

    def _send_json(self, obj):
        self._send_bytes(200, "application/json; charset=utf-8", json.dumps(obj, ensure_ascii=False).encode("utf-8"))

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/boot.js":
            try:
                with open(BOOT_JS_PATH, "rb") as f:
                    data = f.read()
                self._send_bytes(200, "application/javascript; charset=utf-8", data)
            except Exception as e:
                self._send_bytes(500, "text/plain", str(e).encode("utf-8"))
            return

        if path == "/ping":
            self._send_json({"ok": True})
            return

        self._send_bytes(404, "text/plain", b"Not Found")

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        length = int(self.headers.get("Content-Length", "0") or "0")
        raw = self.rfile.read(length) if length > 0 else b""

        if path == "/log":
            text = raw.decode("utf-8", errors="replace")
            try:
                obj = json.loads(text)
            except Exception:
                obj = {"raw": text}
            obj["ts"] = datetime.now().strftime("%H:%M:%S.%f")[:-3]
            with open(LOG_FILE_PATH, "a", encoding="utf-8") as lf:
                lf.write(json.dumps(obj, ensure_ascii=False) + "\n")
            kind = obj.get("kind", "LOG")
            msg = obj.get("msg", text)
            print(f"[{obj['ts']}] [{kind}] {msg}", flush=True)
            self._send_json({"ok": True})
            return

        if path == "/rpc":
            try:
                req = json.loads(raw.decode("utf-8", errors="replace"))
            except Exception:
                req = {}
            route = req.get("route", "")
            payload = req.get("payload") or {}
            meta = req.get("meta") or {}
            resp = STATE.handle_rpc(route, payload, meta)
            self._send_json(resp)
            return

        self._send_bytes(404, "text/plain", b"Not Found")


def main():
    with open(LOG_FILE_PATH, "w", encoding="utf-8") as lf:
        lf.write("")
    server = http.server.ThreadingHTTPServer((HOST, PORT), MockHandler)
    print(f"Offline Game Server listening on http://{HOST}:{PORT}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping server...", flush=True)
        server.server_close()


if __name__ == "__main__":
    main()
