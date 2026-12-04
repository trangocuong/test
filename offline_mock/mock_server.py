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
SAVE_FILE_PATH = os.path.join(BASE_DIR, "save_state.json")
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
        self.pawn_slots = self._init_default_pawn_slots()
        self.equip_slots = self._init_default_equip_slots()
        self.policy_slots = self._init_default_policy_slots()
        self.armys = []
        self.owned_cells = [MAIN_CITY_INDEX]
        self.active_battles = {}
        self._seq = 100
        self._load_state()
        self._heal_main_city_armys()

    def _init_default_pawn_slots(self):
        slots = {
            "1": {"lv": 1, "id": 3101, "selectIds": [], "resetCount": 0},
        }
        excluded = [3101]
        for lv in (2, 5, 8, 12):
            cands = self.cfg.get_pawn_candidates_for_slot_lv(lv, exclude_ids=excluded, count=3)
            slots[str(lv)] = {"lv": lv, "id": 0, "selectIds": cands, "resetCount": 0}
        return slots

    def _init_default_equip_slots(self):
        slots = {}
        for lv in (1, 3, 5, 7, 10, 12, 14, 16, 18, 20):
            cands = self.cfg.get_equip_candidates_for_slot_lv(lv, count=3)
            slots[str(lv)] = {"lv": lv, "id": 0, "selectIds": cands, "resetCount": 0}
        return slots

    def _init_default_policy_slots(self):
        return {
            str(lv): {"lv": lv, "id": 0, "selectIds": [], "resetCount": 0}
            for lv in (3, 5, 10, 15, 20)
        }

    def _heal_main_city_armys(self):
        for a in self.armys:
            if a.get("index") == MAIN_CITY_INDEX:
                for p in a.get("pawns", []):
                    mhp = self.cfg.get_pawn_max_hp(p["id"], p.get("lv", 1))
                    p["hp"] = [mhp, mhp]

    def _build_army_dist(self):
        dist = {}
        for a in self.armys:
            idx = str(a.get("index", MAIN_CITY_INDEX))
            dist.setdefault(idx, []).append(a["uid"])
        return {idx: {"list": uids} for idx, uids in dist.items()}

    def _load_state(self):
        if not os.path.exists(SAVE_FILE_PATH):
            return
        try:
            with open(SAVE_FILE_PATH, "r", encoding="utf-8") as f:
                st = json.load(f)
            if isinstance(st.get("builds"), list):
                self.builds = st["builds"]
            if isinstance(st.get("unlock_pawn_ids"), list):
                self.unlock_pawn_ids = st["unlock_pawn_ids"]
            if isinstance(st.get("pawn_slots"), dict):
                self.pawn_slots = st["pawn_slots"]
            if isinstance(st.get("equip_slots"), dict):
                self.equip_slots = st["equip_slots"]
            if isinstance(st.get("policy_slots"), dict):
                self.policy_slots = st["policy_slots"]
            if isinstance(st.get("gold"), int):
                self.user["gold"] = st["gold"]
            if isinstance(st.get("armys"), list):
                self.armys = st["armys"]
            if isinstance(st.get("owned_cells"), list):
                self.owned_cells = st["owned_cells"]
            if isinstance(st.get("seq"), int):
                self._seq = st["seq"]
        except Exception:
            pass

    def _save_state(self):
        try:
            with open(SAVE_FILE_PATH, "w", encoding="utf-8") as f:
                json.dump(
                    {
                        "builds": self.builds,
                        "unlock_pawn_ids": self.unlock_pawn_ids,
                        "pawn_slots": self.pawn_slots,
                        "equip_slots": self.equip_slots,
                        "policy_slots": self.policy_slots,
                        "gold": self.user["gold"],
                        "armys": self.armys,
                        "owned_cells": self.owned_cells,
                        "seq": self._seq,
                    },
                    f,
                    ensure_ascii=False,
                    indent=2,
                )
        except Exception:
            pass

    def _resolve_area_hp(self, meta):
        attr = meta.get("landAttr") or {}
        j_hp = meta.get("jsonHp")
        if attr.get("hp") == -1:
            return [-1, -1]
        if isinstance(j_hp, (int, float)) and j_hp > 0:
            v = int(j_hp)
            return [v, v]
        if isinstance(j_hp, list) and len(j_hp) >= 2:
            return [j_hp[0] or 1, j_hp[1] or 1]
        hp_val = attr.get("hp") or 1
        return [hp_val, hp_val]

    def _calc_enter_dir(self, start_idx, target_idx):
        sx, sy = int(start_idx) % 600, int(start_idx) // 600
        tx, ty = int(target_idx) % 600, int(target_idx) // 600
        dx, dy = tx - sx, ty - sy
        if dy != 0 and abs(dy) >= abs(dx):
            return 2 if dy >= 0 else 0
        return 3 if dx >= 0 else 1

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
                    "landCount": len(self.owned_cells),
                    "builds": self.builds,
                    "unlockPawnIds": self.unlock_pawn_ids,
                    "unlockEquipIds": [],
                    "pawnSlots": self.pawn_slots,
                    "equipSlots": self.equip_slots,
                    "policySlots": self.policy_slots,
                    "armyDistMap": self._build_army_dist(),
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
                        },
                        "ownedCells": self.owned_cells,
                    },
                }

            if route == "game/HD_GetAreaInfo":
                req_idx = payload.get("index") or MAIN_CITY_INDEX
                is_main = req_idx == MAIN_CITY_INDEX
                is_owned = req_idx in self.owned_cells
                if req_idx in self.active_battles:
                    return {"ecode": 0, "err": "", "data": {"data": self.active_battles[req_idx]}}
                if is_main or is_owned:
                    # Only heal armies actually stationed at main city
                    if is_main:
                        for a in self.armys:
                            if a.get("index") == MAIN_CITY_INDEX:
                                for p in a.get("pawns", []):
                                    mhp = self.cfg.get_pawn_max_hp(p["id"], p.get("lv", 1))
                                    p["hp"] = [mhp, mhp]
                    stationed = [a for a in self.armys if a.get("index") == req_idx]
                    return {
                        "ecode": 0,
                        "err": "",
                        "data": {
                            "data": {
                                "index": req_idx,
                                "owner": self.uid,
                                "cityId": 1001 if is_main else 0,
                                "hp": [100, 100] if is_main else [1, 1],
                                "builds": self.builds if is_main else [],
                                "armys": stationed,
                                "battle": None,
                                "isBattleEndTime": False,
                                "useBuildSkinMap": {},
                            }
                        },
                    }

                attr = meta.get("landAttr") or {}
                land_type = meta.get("landType") or 3
                is_boss = attr.get("hp") == -1
                area_hp = self._resolve_area_hp(meta)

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
                self._heal_main_city_armys()
                return {"ecode": 0, "err": "", "data": {"list": self.armys}}

            if route == "game/HD_GetSelectArmys":
                self._heal_main_city_armys()
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {"list": self.armys, "canGotoCount": 2},
                }

            if route == "game/HD_UpAreaBuild":
                uid = payload.get("uid")
                up_idx = payload.get("index") or MAIN_CITY_INDEX
                target_b = next((b for b in self.builds if b["uid"] == uid), None)
                if not target_b:
                    return {"ecode": 1, "err": "ecode.500009", "data": None}
                cur_lv = target_b.get("lv") or 1
                bid = target_b.get("id")
                if bid != 2000:
                    main_b = next((b for b in self.builds if b.get("id") == 2000), None)
                    main_lv = main_b.get("lv", 1) if main_b else 1
                    if cur_lv >= main_lv:
                        return {"ecode": 1, "err": "ecode.500072", "data": None}
                b_attr = self.cfg.get_build_attr(bid, cur_lv)
                prep = str(b_attr.get("prep_cond") or "").strip()
                if prep:
                    for cond_tok in prep.split("|"):
                        ps = [x.strip() for x in cond_tok.split(",")]
                        if len(ps) >= 3 and ps[0] == "4":
                            req_bid, req_lv = int(ps[1]), int(ps[2])
                            req_b = next((b for b in self.builds if b.get("id") == req_bid), None)
                            if not req_b or (req_b.get("lv") or 0) < req_lv:
                                return {"ecode": 1, "err": "ecode.500072", "data": None}
                target_b["lv"] = cur_lv + 1
                new_lv = target_b["lv"]
                self._save_state()
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {"output": None, "queues": []},
                    "clientSync": {"type": "buildUp", "index": up_idx, "uid": uid, "buildId": bid, "lv": new_lv},
                }

            if route == "game/HD_AddAreaBuild":
                add_idx = payload.get("index") or MAIN_CITY_INDEX
                bid = payload.get("id")
                pt = meta.get("placePoint")
                if not (isinstance(pt, dict) and "x" in pt and "y" in pt):
                    used = {(b["point"]["x"], b["point"]["y"]) for b in self.builds if b.get("point")}
                    pt = {"x": 1, "y": 2}
                    for cy in range(1, 6):
                        found = False
                        for cx in range(1, 6):
                            if (cx, cy) not in used:
                                pt = {"x": cx, "y": cy}
                                found = True
                                break
                        if found:
                            break
                nb = {
                    "index": add_idx,
                    "uid": f"b_{bid}_{self._next_id()}",
                    "point": {"x": int(pt["x"]), "y": int(pt["y"])},
                    "id": bid,
                    "lv": 1,
                }
                self.builds.append(nb)
                self._save_state()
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
                    used_names = {a.get("name") for a in self.armys}
                    req_name = payload.get("armyName")
                    if not req_name or req_name in used_names:
                        n_i = 1
                        while f"Đội {n_i}" in used_names:
                            n_i += 1
                        req_name = f"Đội {n_i}"
                    tgt = {
                        "index": d_idx,
                        "uid": army_uid or f"army_{self._next_id()}",
                        "name": req_name,
                        "pawns": [],
                        "drillPawns": [],
                        "curingPawns": [],
                        "state": 0,
                        "enterDir": 0,
                        "owner": self.uid,
                    }
                    self.armys.append(tgt)
                n_p = len(tgt["pawns"])
                p_id = payload.get("id")
                max_hp = self.cfg.get_pawn_max_hp(p_id, 1)
                np = {
                    "index": d_idx,
                    "uid": f"p_{self._next_id()}",
                    "point": {"x": 1 + (n_p % 5), "y": 1 + (n_p // 5)},
                    "id": p_id,
                    "lv": 1,
                    "skinId": 0,
                    "curAnger": 0,
                    "hp": [max_hp, max_hp],
                    "treasures": [],
                }
                tgt["pawns"].append(np)
                self._save_state()
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {
                        "output": None,
                        "queues": {},
                        "army": tgt,
                        "upRecruitPawnCount": 0,
                    },
                    "clientSync": {
                        "type": "updateArmy",
                        "index": d_idx,
                        "army": tgt,
                        "armyDist": self._build_army_dist(),
                    },
                }

            if route == "game/HD_MoveAreaPawns":
                army_uid = payload.get("armyUid")
                moved = payload.get("pawns") or []
                for a in self.armys:
                    if a["uid"] == army_uid:
                        for mp in moved:
                            for p in a["pawns"]:
                                if p["uid"] == mp.get("uid") and mp.get("point"):
                                    p["point"] = mp["point"]
                        break
                self._save_state()
                return {"ecode": 0, "err": "", "data": {}}

            if route == "game/HD_UseUpScrollUpPawnLv":
                army_uid = payload.get("armyUid")
                p_uid = payload.get("uid")
                for a in self.armys:
                    if a["uid"] == army_uid:
                        for p in a["pawns"]:
                            if p["uid"] == p_uid:
                                new_lv = (p.get("lv") or 1) + 1
                                p["lv"] = new_lv
                                max_hp = self.cfg.get_pawn_max_hp(p["id"], new_lv)
                                p["hp"] = [max_hp, max_hp]
                                break
                        break
                self._save_state()
                return {"ecode": 0, "err": "", "data": {}}

            if route == "game/HD_OccupyCell":
                target = payload.get("target")
                uids = payload.get("uids") or []
                indexs = payload.get("indexs") or []
                army_uid = uids[0] if uids else ""
                start_idx = indexs[0] if indexs else MAIN_CITY_INDEX
                army_name = "Đội 1"
                role_id = 3101
                enter_dir = self._calc_enter_dir(start_idx, target)
                pass_points = {
                    0: {"x": 5, "y": 10},
                    1: {"x": 10, "y": 5},
                    2: {"x": 5, "y": 0},
                    3: {"x": 0, "y": 5},
                }
                gate_pt = pass_points.get(enter_dir, {"x": 5, "y": 0})

                atk_army = None
                for a in self.armys:
                    if a["uid"] == army_uid:
                        army_name = a.get("name") or army_name
                        if a.get("pawns"):
                            role_id = a["pawns"][0].get("id") or 3101
                        atk_army = json.loads(json.dumps(a))
                        atk_army["index"] = target
                        atk_army["enterDir"] = enter_dir
                        atk_army["state"] = 2
                        for p in atk_army.get("pawns", []):
                            p["index"] = target
                            p["point"] = dict(gate_pt)
                        break

                # Build defender NPC army from meta
                attr = meta.get("landAttr") or {}
                land_type = meta.get("landType") or 3
                is_boss = attr.get("hp") == -1
                area_hp = self._resolve_area_hp(meta)
                armys_str = (
                    attr.get(f"armys_{land_type}")
                    or attr.get("armys_3")
                    or attr.get("armys_4")
                    or attr.get("armys_5")
                    or "4101,5_4,1"
                )
                npc_pawns = []
                for pidx, tok in enumerate(armys_str.split("|")):
                    ps = tok.split(",")
                    if len(ps) >= 3:
                        xy = ps[1].split("_")
                        npc_pawns.append({
                            "index": target,
                            "uid": f"npc_p_{target}_{pidx}",
                            "point": {"x": int(xy[0]), "y": int(xy[1])},
                            "id": int(ps[0]),
                            "lv": int(ps[2]),
                            "skinId": 0,
                            "curAnger": 0,
                            "treasures": [],
                        })
                if is_boss and npc_pawns:
                    eq = self.cfg.get_boss_random_equip(npc_pawns[0]["id"], target)
                    if eq:
                        npc_pawns[0]["equip"] = eq
                battle_armys = [{
                    "index": target,
                    "uid": f"npc_army_{target}",
                    "name": "NPC",
                    "pawns": npc_pawns,
                    "drillPawns": [],
                    "curingPawns": [],
                    "state": 2,
                    "enterDir": 0,
                    "owner": "",
                }]
                if atk_army:
                    battle_armys.append(atk_army)

                # Build fighters list matching ArtofwarServer.battleBegin
                fighters = []
                for p in npc_pawns:
                    atk_spd = self.cfg.get_pawn_attack_speed(p["id"])
                    pt = p.get("point") or {"x": 5, "y": 4}
                    dist = abs(pt["x"] - 0) + abs(pt["y"] - 4)
                    fighters.append({
                        "uid": p["uid"],
                        "camp": 1,
                        "score": 100 * atk_spd + max(0, 99 - dist),
                    })
                if atk_army:
                    for p in atk_army.get("pawns", []):
                        atk_spd = self.cfg.get_pawn_attack_speed(p["id"])
                        fighters.append({
                            "uid": p["uid"],
                            "camp": 2,
                            "score": atk_spd + 100000,
                        })
                fighters.sort(key=lambda x: x["score"], reverse=True)
                for idx_f, f in enumerate(fighters, start=1):
                    f.pop("score", None)
                    f["attackIndex"] = idx_f
                    f["enterIndex"] = idx_f

                battle_area = {
                    "index": target,
                    "owner": "",
                    "cityId": 0,
                    "hp": area_hp,
                    "builds": [],
                    "armys": battle_armys,
                    "battle": {
                        "fps": 15,
                        "checkFrameCount": 0,
                        "currentFrameIndex": 0,
                        "mul": 1,
                        "upSpeedFrame": 0,
                        "battleTime": 0,
                        "camp": 1,
                        "randSeed": 12345 + target,
                        "fighters": fighters,
                        "attackerArmyAcc": 1,
                        "defenderArmyAcc": 1,
                        "accAttackIndex": len(fighters),
                    },
                    "isBattleEndTime": False,
                    "useBuildSkinMap": {},
                }
                sx, sy = int(start_idx) % 600, int(start_idx) // 600
                tx, ty = int(target) % 600, int(target) // 600
                dist = abs(tx - sx) + abs(ty - sy)
                march_speed = 62
                if atk_army and atk_army.get("pawns"):
                    march_speed = min(self.cfg.get_pawn_march_speed(p["id"]) for p in atk_army["pawns"])
                need_time = max(1000, (3600000 * dist) // max(1, march_speed))

                march_uid = f"march_{self._next_id()}"
                march_obj = {
                    "uid": march_uid,
                    "owner": self.uid,
                    "armyUid": army_uid,
                    "armyName": army_name,
                    "roleId": role_id,
                    "armyIndex": start_idx,
                    "startIndex": start_idx,
                    "targetIndex": target,
                    "needTime": need_time,
                    "surplusTime": need_time,
                }
                if not hasattr(self, "active_marches"):
                    self.active_marches = {}
                self.active_marches[march_uid] = {
                    "uid": march_uid,
                    "target": target,
                    "startIndex": start_idx,
                    "armyUid": army_uid,
                    "march": march_obj,
                    "battle_area": battle_area,
                }
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {},
                    "clientSync": {
                        "type": "occupyMarch",
                        "march": march_obj,
                    },
                }

            if route == "game/HD_MarchArrive":
                m_uid = payload.get("marchUid")
                m_info = getattr(self, "active_marches", {}).pop(m_uid, None)
                if not m_info:
                    return {"ecode": 0, "err": "", "data": {}}
                tgt_idx = m_info["target"]
                battle_area = m_info["battle_area"]
                self.active_battles[tgt_idx] = battle_area
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {},
                    "clientSync": {
                        "type": "marchArrive",
                        "march": m_info["march"],
                        "battleArea": battle_area,
                    },
                }

            if route == "game/HD_CancelMarch":
                m_uid = payload.get("uid")
                m_info = getattr(self, "active_marches", {}).pop(m_uid, None)
                if m_info:
                    self.active_battles.pop(m_info["target"], None)
                    army_obj = next((a for a in self.armys if a["uid"] == m_info["armyUid"]), None)
                    return {
                        "ecode": 0,
                        "err": "",
                        "data": {},
                        "clientSync": {
                            "type": "cancelMarch",
                            "marchUid": m_uid,
                            "startIndex": m_info["startIndex"],
                            "army": army_obj,
                        },
                    }
                return {"ecode": 0, "err": "", "data": {}}

            if route == "game/HD_OfflineBattleEnd":
                target = payload.get("index")
                win = bool(payload.get("win"))
                pawn_hps = payload.get("pawnHps") or {}  # {uid: [cur, max]}
                if target not in self.active_battles:
                    return {"ecode": 0, "err": "", "data": {}}
                battle_area = self.active_battles.pop(target, None)
                if win and target is not None and target not in self.owned_cells:
                    self.owned_cells.append(target)

                # Update attacking army position and surviving HP
                for a in self.armys:
                    updated_for_army = False
                    for p in a.get("pawns", []):
                        if p["uid"] in pawn_hps:
                            hp_pair = pawn_hps[p["uid"]]
                            if isinstance(hp_pair, list) and len(hp_pair) >= 2:
                                p["hp"] = [max(1, int(hp_pair[0])), int(hp_pair[1])]
                            updated_for_army = True
                    if updated_for_army and win and target is not None:
                        a["index"] = target
                        for p in a.get("pawns", []):
                            p["index"] = target
                        a["state"] = 0

                self._save_state()
                if win:
                    stationed = [a for a in self.armys if a.get("index") == target]
                    area_data = {
                        "index": target,
                        "owner": self.uid,
                        "cityId": 0,
                        "hp": [1, 1],
                        "builds": [],
                        "armys": stationed,
                        "battle": None,
                        "isBattleEndTime": False,
                        "useBuildSkinMap": {},
                    }
                else:
                    area_data = battle_area or {
                        "index": target,
                        "owner": "",
                        "cityId": 0,
                        "hp": [1, 1],
                        "builds": [],
                        "armys": [],
                        "battle": None,
                        "isBattleEndTime": False,
                        "useBuildSkinMap": {},
                    }
                    area_data["battle"] = None
                    area_data["armys"] = [a for a in area_data.get("armys", []) if a.get("owner") == ""]
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {},
                    "clientSync": {
                        "type": "battleEnd",
                        "index": target,
                        "win": win,
                        "armyDist": self._build_army_dist(),
                        "battleEndData": {
                            "attacker": self.uid,
                            "data": area_data,
                            "treasures": [],
                            "noTreasureByNotStamina": False,
                            "fullLostCount": 0,
                        },
                    },
                }

            if route == "game/HD_StudySelect":
                lv = payload.get("lv")
                pid = payload.get("id")
                tp = payload.get("tp", 2)
                key = str(lv)
                slots = self.pawn_slots if tp == 2 else (self.equip_slots if tp == 3 else self.policy_slots)
                if key in slots and pid:
                    slots[key]["id"] = int(pid)
                    slots[key]["selectIds"] = []
                    if tp == 2 and int(pid) not in self.unlock_pawn_ids:
                        self.unlock_pawn_ids.append(int(pid))
                    self._save_state()
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {"slots": slots},
                }

            if route == "game/HD_CeriResetSelect":
                lv = payload.get("lv")
                tp = payload.get("tp", 2)
                key = str(lv)
                slots = self.pawn_slots if tp == 2 else (self.equip_slots if tp == 3 else self.policy_slots)
                slot = slots.get(key)
                if slot:
                    rc = int(slot.get("resetCount") or 0)
                    if rc > 0:
                        if self.user["gold"] < 50:
                            return {"ecode": 1, "err": "ecode.gold_not_enough", "data": {}}
                        self.user["gold"] -= 50
                    slot["resetCount"] = rc + 1
                    excluded = [s["id"] for s in slots.values() if s.get("id")]
                    if tp == 2:
                        cands = self.cfg.get_pawn_candidates_for_slot_lv(lv, exclude_ids=excluded, count=3)
                    elif tp == 3:
                        cands = self.cfg.get_equip_candidates_for_slot_lv(lv, exclude_ids=excluded, count=3)
                    else:
                        cands = []
                    slot["selectIds"] = cands
                    self._save_state()
                else:
                    cands = []
                return {
                    "ecode": 0,
                    "err": "",
                    "data": {"selectIds": cands, "gold": self.user["gold"]},
                }

            if route in ("game/HD_CheckArmyName", "game/HD_MoveCellArmy"):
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
