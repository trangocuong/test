import json
import os
import random

ASSETS_IMPORT_DIR = r"F:\workspace code\py\jwm.v4.6.0\assets\assets\resources\import"

_CONFIG_FILES = {
    "equipBase": os.path.join(ASSETS_IMPORT_DIR, "8d", "8dd9e463-3302-4c9f-ae47-8629eb5c37ed.json"),
    "landAttr": os.path.join(ASSETS_IMPORT_DIR, "11", "11874ed4-5500-49f4-aa65-8f7757275cb2.json"),
    "buildBase": os.path.join(ASSETS_IMPORT_DIR, "f6", "f63b8949-ec08-47cb-8b52-c3d6e51e335e.json"),
    "buildAttr": os.path.join(ASSETS_IMPORT_DIR, "fb", "fbb07fa4-8cec-4733-b230-9f214d32a557.json"),
    "pawnBase": os.path.join(ASSETS_IMPORT_DIR, "96", "96f23cac-a3b4-4faa-a511-5ad085735cc0.json"),
    "pawnAttr": os.path.join(ASSETS_IMPORT_DIR, "1d", "1d61cff8-a9d1-4e11-a5aa-a763545ef491.json"),
}


def _load_json_asset(path):
    if not os.path.exists(path):
        return []
    with open(path, "r", encoding="utf-8") as f:
        raw = json.load(f)
    # Cocos Creator JsonAsset format: [1,0,0,[["cc.JsonAsset",...]],[[0,0,1,3]],[[0, name, data_list]]]
    try:
        return raw[5][0][2]
    except Exception:
        return []


class GameConfigs:
    def __init__(self):
        self.equip_base = _load_json_asset(_CONFIG_FILES["equipBase"])
        self.land_attr = _load_json_asset(_CONFIG_FILES["landAttr"])
        self.build_base = _load_json_asset(_CONFIG_FILES["buildBase"])
        self.build_attr = {it["id"]: it for it in _load_json_asset(_CONFIG_FILES["buildAttr"]) if "id" in it}
        self.pawn_base = _load_json_asset(_CONFIG_FILES["pawnBase"])
        self.pawn_base_map = {it["id"]: it for it in self.pawn_base if "id" in it}
        self.pawn_attr = {it["id"]: it for it in _load_json_asset(_CONFIG_FILES["pawnAttr"]) if "id" in it}

    def get_pawn_max_hp(self, pawn_id, lv=1):
        key = int(pawn_id) * 1000 + int(lv or 1)
        item = self.pawn_attr.get(key)
        if item and item.get("hp"):
            return int(item["hp"])
        return 135

    def get_pawn_attack_speed(self, pawn_id):
        item = self.pawn_base_map.get(int(pawn_id))
        if item and item.get("attack_speed"):
            return int(item["attack_speed"])
        return 6

    def get_pawn_march_speed(self, pawn_id):
        item = self.pawn_base_map.get(int(pawn_id))
        if item and item.get("march_speed"):
            return int(item["march_speed"])
        return 62

    def get_build_attr(self, build_id, lv):
        return self.build_attr.get(int(build_id) * 1000 + int(lv)) or {}

    def get_pawn_candidates_for_slot_lv(self, slot_lv, exclude_ids=None, count=3):
        excluded = set(exclude_ids or [])
        target_str = str(slot_lv)
        cands = []
        for item in self.pawn_base:
            pid = item.get("id")
            if not pid or pid in excluded or pid == 3405:
                continue
            if (item.get("type") or 0) >= 10:  # skip machines
                continue
            lvs = [x.strip() for x in str(item.get("need_build_lv") or "").split(",") if x.strip()]
            if target_str in lvs:
                cands.append(pid)
        if not cands:
            cands = [
                it["id"] for it in self.pawn_base
                if it.get("id") and it["id"] not in excluded and (it.get("type") or 0) < 10 and it["id"] != 3405
            ]
        random.shuffle(cands)
        return cands[:count]

    def get_equip_candidates_for_slot_lv(self, slot_lv, exclude_ids=None, count=3):
        excluded = set(exclude_ids or [])
        target_str = str(slot_lv)
        cands = []
        for item in self.equip_base:
            eid = item.get("id")
            if not eid or eid in excluded or not item.get("random"):
                continue
            lvs = [x.strip() for x in str(item.get("need_build_lv") or "").split(",") if x.strip()]
            if target_str in lvs:
                cands.append(eid)
        if not cands:
            cands = [it["id"] for it in self.equip_base if it.get("id") and it["id"] not in excluded and it.get("random")]
        random.shuffle(cands)
        return cands[:count]

    def parse_cost_str(self, cost_str):
        """Parse '1,0,113|2,0,50' into list of (res_type, sub_id, amount)."""
        out = []
        if not cost_str:
            return out
        for tok in str(cost_str).split("|"):
            ps = [x.strip() for x in tok.split(",")]
            if len(ps) >= 3 and ps[0].isdigit() and ps[2].isdigit():
                out.append((int(ps[0]), int(ps[1]) if ps[1].isdigit() else 0, int(ps[2])))
        return out

    def get_pawn_drill_cost(self, pawn_id):
        item = self.pawn_base_map.get(int(pawn_id))
        return self.parse_cost_str(item.get("drill_cost") if item else "")

    def get_initial_builds(self, city_index):
        """Return default city buildings that have no prerequisite conditions."""
        builds = []
        for item in self.build_base:
            if item.get("type") != 1:
                continue
            if item.get("prep_cond"):
                continue
            bid = item.get("id")
            if bid in (2002, 2003):  # Granaries are player-built
                continue
            pos_str = item.get("pos") or "0,0"
            parts = pos_str.split(",")
            px = int(parts[0]) if len(parts) >= 2 and parts[0].isdigit() else 0
            py = int(parts[1]) if len(parts) >= 2 and parts[1].isdigit() else 0
            builds.append({
                "index": city_index,
                "uid": f"b_{bid}",
                "point": {"x": px, "y": py},
                "id": bid,
                "lv": 1,
            })
        return builds

    def get_boss_random_equip(self, boss_pawn_id, req_index):
        boss_str = str(boss_pawn_id)
        cands = [
            e for e in self.equip_base
            if e.get("monster") and boss_str in str(e["monster"]).split("|")
        ]
        if not cands:
            cands = [e for e in self.equip_base if (e.get("smelt_type") or 0) > 0]
        if not cands:
            return None
        picked = random.choice(cands)
        attrs = []
        atk_str = str(picked.get("attack") or "").strip()
        if atk_str and "," in atk_str:
            parts = atk_str.split(",")
            lo, hi = int(parts[0]), int(parts[1])
            attrs.append({"attr": [0, 2, random.randint(min(lo, hi), max(lo, hi)), 0, 0]})
        hp_str = str(picked.get("hp") or "").strip()
        if hp_str and "," in hp_str:
            parts = hp_str.split(",")
            lo, hi = int(parts[0]), int(parts[1])
            attrs.append({"attr": [0, 1, random.randint(min(lo, hi), max(lo, hi)), 0, 0]})
        if not attrs:
            attrs.append({"attr": [0, 2, 5, 0, 0]})
        return {
            "uid": f"eq_boss_{req_index}_{picked['id']}",
            "id": picked["id"],
            "attrs": attrs,
        }
