import json
import os
import random

ASSETS_IMPORT_DIR = r"F:\workspace code\py\jwm.v4.6.0\assets\assets\resources\import"

_CONFIG_FILES = {
    "equipBase": os.path.join(ASSETS_IMPORT_DIR, "8d", "8dd9e463-3302-4c9f-ae47-8629eb5c37ed.json"),
    "landAttr": os.path.join(ASSETS_IMPORT_DIR, "11", "11874ed4-5500-49f4-aa65-8f7757275cb2.json"),
    "buildBase": os.path.join(ASSETS_IMPORT_DIR, "f6", "f63b8949-ec08-47cb-8b52-c3d6e51e335e.json"),
    "pawnBase": os.path.join(ASSETS_IMPORT_DIR, "96", "96f23cac-a3b4-4faa-a511-5ad085735cc0.json"),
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
        self.pawn_base = _load_json_asset(_CONFIG_FILES["pawnBase"])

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
        return {
            "uid": f"eq_boss_{req_index}_{picked['id']}",
            "id": picked["id"],
            "attrs": [{"attr": [1, 5]}],
        }
