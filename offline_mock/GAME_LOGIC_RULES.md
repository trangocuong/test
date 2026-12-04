# Blueprint & Prompt Chuẩn Để Làm Lại Từ Đầu (Acres / JWM v4.6.0)

> **Mục tiêu:** Xây dựng lại Offline Server Python (`mock_server.py`) + Thin Hook (`boot.js`) **sạch, chuẩn 100% theo logic gốc** trong `decrypted_js/assets/app/index.js` và `decrypted_js/src/assets/app/proto/msg.js`.  
> **Nguyên tắc vàng:** **ĐỌC LOGIC GỐC TRƯỚC — THIẾT KẾ MODULE CHUẨN — VIẾT CODE SAU.** Tuyệt đối không chắp vá, không hardcode, không đoán mò.

---

## 1. Tài nguyên gốc đã có sẵn trên repo
- **Code game đã giải mã (7.25 MB):** `decrypted_js/assets/app/index.js`
- **Định nghĩa Protobuf & gói tin:** `decrypted_js/src/assets/app/proto/msg.js`
- **Script & XXTEA Key:** `offline_mock/decrypt_jsc.py` (`aea6674c-1c47-4d`)
- **Config JSON gốc của game** (trong APK giải nén `assets/assets/resources/import/`):
  - `buildBase`, `buildAttr` (nhà, điều kiện `prep_cond`, `up_cost`, `bt_time`, `effects`)
  - `pawnBase`, `pawnAttr` (lính, `march_speed`, `attack_speed`, `hp`, `drill_cost`, `need_build_lv`)
  - `equipBase`, `equipEffect` (trang bị, chỉ số `[0, 1/2, val, 0, 0]`, hiệu ứng `[2, id, ...]`)
  - `landAttr` (ô đất, `hp`, `armys_3/4/5`)

---

## 2. Nguồn tham chiếu chuẩn trong `decrypted_js/assets/app/index.js`
Trước khi code bất kỳ tính năng nào, **bắt buộc tìm và đọc đủ các class/hàm gốc sau** trong `index.js`:

| Hệ thống | Class / Hàm tham chiếu trong `index.js` | Ghi chú quan trọng |
|---|---|---|
| **Sảnh (Lobby)** | `LobbyWindCtrl`, `NetHelper` (`lobby/*`) | `HD_TryLogin`, `HD_GetAccountInfo`, `HD_EnterLobby`, `HD_GetWeeklyRecommendShop` (`nextSurplusTime`), `HD_GetTasks`, `HD_GetLuckyStarInfo` |
| **Vào thế giới** | `NetHelper.reqEntry` (`game/HD_Entry`), `WorldModel` | `isSettled: false`, `gameOver: null`, `landCount`, `mainBuilds`, `pawnSlots`, `equipSlots`, `policySlots`, `armyDistMap` |
| **Bản đồ & Ô đất** | `WorldModel.OnUpdateWorldInfo`, `MapCell.getJsonHp` | `NotifyType`: `ADD_CELL = 3` (`data_3`), `REMOVE_CELLS = 4`, `ADD_MARCH = 13`, `REMOVE_MARCH = 14`, `BATTLE_DIST = 17` (`uids: [...]`) |
| **Khu vực (Area)** | `AreaCenter.OnUpdateAreaInfo`, `AreaObj.init`, `AreaObj.setActive` | `NotifyType`: `BUILD_UP = 5`, `ADD_BUILD = 8`, `ADD_ARMY = 10`, `REMOVE_ARMY = 12`, `AREA_BATTLE_BEGIN = 15`, `AREA_BATTLE_END = 16`, `REMOVE_ARMY_BY_MARCH = 90` |
| **Xây & Nâng nhà** | `NoviceServer.HD_AddAreaBuild`, `NoviceServer.HD_UpAreaBuild` | Kiểm tra `btQueues`, `getBuildCanPlacePos`, `prep_cond`, `up_cost`, `bt_time`, cập nhật `player.updateMainBuildInfo` |
| **Chiêu mộ & Slot** | `NoviceServer.getPawnSlots`, `getEquipSlots`, `getPolicySlots`, `HD_StudySelect`, `HD_CeriResetSelect` | `PAWN_SLOT_CONF = [1,2,5,8,12]`, `EQUIP_SLOT_CONF`, `POLICY_SLOT_CONF`, phí roll lại `RESET_STUDY_SLOT_GOLD = 50` từ lần 2 |
| **Hành quân** | `ArtofwarServer.HD_OccupyCell`, `HD_CancelMarch`, `mapHelper.getDirByPoint` | `needTime = floor(3600000 * manhattanDist / minMarchSpeed)`, trên đường thì ô đích **chưa có quân công & chưa có battle** |
| **Vào trận & Đánh nhau** | `ArtofwarServer.battleBegin`, `setArmyPawnPosition`, `FspModel`, `BattleController` | Quân công đặt tại `passPoints[enterDir]`, `battle.fighters` phải đủ từng lính (`camp=1` NPC, `camp=2` Player, `attackIndex`, `enterIndex`) |
| **Kết thúc trận & Máu** | `AreaObj.battleEndByLocal`, `AreaObj.battleEnd`, `ArtofwarServer.triggerBattleEnd` | Bỏ qua `isForecast = true` (`SelectArmy` dự đoán). Máu sống đọc từ `fighter.entity.curHp` / `getMaxHp()`. Chỉ hồi đầy máu khi ở Thành Chính / Cứ Điểm |

---

## 3. Kiến trúc đề xuất khi viết lại từ đầu (Clean Architecture)

Thay vì viết mọi thứ vào một hàm `handle_rpc` dài hàng trăm dòng, nên tách server Python thành **các module rõ ràng, có unit test riêng**:

1. `configs.py` — Load toàn bộ JSON config (`buildBase`, `buildAttr`, `pawnBase`, `pawnAttr`, `equipBase`, `landAttr`, `policyBase`), cung cấp hàm tra cứu thuần túy (`get_build_attr`, `get_pawn_attr`, `parse_cost`, ...).
2. `models/player.py` — Quản lý tài nguyên (`gold`, `cereal`, `timber`, `stone`, `iron`, `upScroll`, `expBook`), trừ/cộng tài nguyên có kiểm tra đủ điều kiện, `builds`, `pawnSlots`, `equipSlots`, `policySlots`, `landCount`.
3. `models/world.py` — Quản lý bản đồ `600x600`, `owned_cells`, `areas`, `marchs` (hành quân có `arrive_at` timestamp thật trên server!), `active_battles`.
4. `services/battle_service.py` — Tính `enterDir`, `passPoints`, `fighters`, xử lý `HD_MarchArrive`, `HD_CancelMarch`, `HD_OfflineBattleEnd` (cập nhật `owned_cells`, chuyển `army.index`, giữ máu sống).
5. `services/build_service.py` — Xử lý `HD_AddAreaBuild`, `HD_UpAreaBuild`, `HD_StudySelect`, `HD_CeriResetSelect` theo đúng `buildAttr` & `NoviceServer`.
6. `boot.js` (Thin Client Hook) — **Chỉ làm 3 việc**:
   - Chuyển `gh.net.request` sang `/rpc`.
   - Áp `clientSync` đúng theo `NotifyType` & method chuẩn của `WorldModel` / `AreaCenter` / `Player`.
   - Hook `AreaObj.battleEndByLocal` (chỉ khi `!this.isForecast && !this.fspModel.isLocal`) để gửi kết quả trận thật về server.

---

## 4. Checklist kiểm tra trước khi chạy trên emulator
- [ ] Không có hàm nào hardcode tọa độ, thời gian, hay kết quả thắng/thua.
- [ ] Mọi `NotifyType` số (`1..100`) và tên field `data_<type>` khớp 100% với `WorldModel.updateWorldInfoOne` và `AreaCenter.OnUpdateAreaInfo` trong `index.js`.
- [ ] Mọi RPC chính (`HD_Entry`, `HD_AddAreaBuild`, `HD_UpAreaBuild`, `HD_DrillPawn`, `HD_OccupyCell`, `HD_CancelMarch`, `HD_MarchArrive`, `HD_OfflineBattleEnd`, `HD_StudySelect`, `HD_CeriResetSelect`) đều có test Python chạy pass trước khi deploy lên emulator.

---

## 5. Chiến lược làm lại từ đầu (1:1 với `NoviceServer` + `ArtofwarServer`)

1. **Không tự nghĩ luồng mới — đối chiếu 1:1 với 2 server JS có sẵn trong `index.js`**:
   - `NoviceServer`: dùng để đối chiếu toàn bộ luồng Thành Chính (`HD_AddAreaBuild`, `HD_UpAreaBuild`, `HD_DrillPawn`, `HD_StudySelect`, `HD_CeriResetSelect`, quản lý tài nguyên, `btQueues`, `pawnSlots`, `equipSlots`, `policySlots`).
   - `ArtofwarServer`: dùng để đối chiếu toàn bộ luồng Thế Giới & Chiến Đấu (`HD_OccupyCell`, `HD_CancelMarch`, `addAreaArmy`, `setArmyPawnPosition`, `battleBegin`, `triggerBattleEnd`, `adjustmentPawnPos`, `addBattleDist` / `removeBattleDist`).
2. **Bảng `NotifyType` chuẩn (trích từ `index.js`)**:
   - `1 = OUTPUT`, `2 = ARMY_DIST`, `3 = ADD_CELL` (`data_3`), `4 = REMOVE_CELLS`
   - `5 = BUILD_UP`, `6 = BT_QUEUE`, `8 = ADD_BUILD`, `10 = ADD_ARMY`, `12 = REMOVE_ARMY`
   - `13 = ADD_MARCH`, `14 = REMOVE_MARCH`, `15 = AREA_BATTLE_BEGIN`, `16 = AREA_BATTLE_END`
   - `17 = BATTLE_DIST` (`data_17: { index, uids }`), `19 = UPDATE_ARMY`, `90 = REMOVE_ARMY_BY_MARCH` (`data_90: armyUid`)
3. **Cách bắt đầu nhanh ở máy mới**:
   - `git pull` -> mở file `offline_mock/GAME_LOGIC_RULES.md` này làm prompt đầu tiên, yêu cầu đọc đối chiếu từng hàm trong `decrypted_js/assets/app/index.js` và dựng lại từng module + unit test trước khi chạy trên emulator.

