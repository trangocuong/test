# Prompt bàn giao dự án JWM Offline Mock

Copy toàn bộ nội dung bên dưới để dán vào phiên làm việc mới ở nhà:

```markdown
Tôi đang làm dự án Offline Mock Server + JS Hook cho game Android Cocos Creator 2.4.11 (`twgame.global.acers`, v4.6.0, đã giải nén ở `F:\workspace code\py\jwm.v4.6.0`) chạy trên emulator `emulator-5554` (Android 7.0 SDK 24, `720x1280`).

Đừng đi theo lối mock thêm RPC `game/HD_*` cho đến khi đọc xong mục 3. Lỗi `forEach` cũ không phải do field `list` của proto.

### 1. Hạ tầng
- Workspace: `F:\workspace code\py\acres`
- Hook: `F:\workspace code\py\acres\offline_mock\boot.js` (được nhúng thẳng vào `jsb-engine.js` lúc deploy, game không kéo `/boot.js` mỗi lần mở)
- Server log: `F:\workspace code\py\acres\offline_mock\mock_server.py` → `127.0.0.1:8080`, ghi `offline_mock\captured_logs.jsonl`. Start server sẽ xóa file log.
- Deploy: `F:\workspace code\py\acres\offline_mock\deploy_loader.py`
- ADB: `F:\workspace code\py\acres\JWM_Mod_Installer_extracted\adb\adb.exe`
- Schema proto (`msg.d.ts` trong JSON): `F:\workspace code\py\jwm.v4.6.0\assets\assets\app\import\c2\c2ae2d13-2c03-4779-af2c-5d5fa2db5a67.json`
- `adb root` lần đầu làm emulator rớt device vài giây. Chạy `adb root` trước, đợi `adb devices` thấy `emulator-5554`, rồi mới `deploy_loader.py`.
- `HotUpdateSearchPaths` phải trỏ `/data/data/twgame.global.acers/files/slg-hot-update/`.
- Chụp màn hình bằng Python/`cmd` ghi binary. PowerShell `>` làm hỏng PNG.

Thứ tự chạy:
1. `python "F:\workspace code\py\acres\offline_mock\mock_server.py"` (nền)
2. `python "F:\workspace code\py\acres\offline_mock\deploy_loader.py"`
3. Game tự login. Khoảng 3.5s sau khi thấy Lobby, `boot.js` tự gọi `LobbyWind.enterGame()` (`AUTO_MAP`). Không cần tap.
4. Đọc `MAP_SNAP` trong `captured_logs.jsonl`.

### 2. Đã vào được world
Luồng đúng của HUD không phải `MainWind.showMap`. `showMap` chỉ vẽ nền map.

Khi `ctrlMgr.goto("main")` chạy `show()`:
`eventCenter.emit(WIND_ENTER)` → `onWindEnter` → `initCommon` → `user.enter()` → `user.checkRankRewardReddot()`.

Stack thật của `Cannot read property 'forEach' of undefined` (14:09):
`checkRankRewardReddot` @ `index.jsc:246817` → `user.enter` @ `244778` → `initCommon` @ `96815` → `onWindEnter` @ `96737` → `emit` → `ctrlMgr.show` @ `254183` → `goto`.

`user.enter` là:
`getMails(true); checkRankRewardReddot(); openUIByDeepLink(); activity.init(); imperialSealTask.init(); reqNewbieRewardInfo(); reqDailyGiftPackByType(); reqProductPurchaseRecord(); checkReportRankScore();`

`checkRankRewardReddot` gọi `.forEach` trên dữ liệu không phải mảng (khả năng cao `rankRewardRecords`, field này không có trong proto). `init()` gán field từ payload login; user lưu local cũ thiếu field thì thành `undefined`.

Đã sửa trong `boot.js`:
- `defaultMockUserInfo` thêm `rankRewardRecords: []` và các mảng/object user hay thiếu. `loadMockUser` merge field thiếu từ default.
- `hardenUser()` ép các field đó thành `[]`/`{}` và bọc try/catch: `checkRankRewardReddot`, `getMails`, `reqNewbieRewardInfo`, `reqDailyGiftPackByType`, `reqProductPurchaseRecord`, `activity.init`, `imperialSealTask.init`.
- Gọi `hardenUser` trước `ctrlMgr.goto`.
- `goto` được wrap, log `GOTO_CALL` / `GOTO_REJ`.

Kết quả sau bản đó (`MAP_SNAP` 14:34:03 và 14:35:43):
`isEnterWorld=true`
`BottomPnl:true, UIPnl:true, TopPnl:true, UIMenuChildPnl:false, WorldMapPnl:false, PNL_MASK:true, GameOverPnl:true`

Tức là đã vào world và HUD chính đã bật. Màn đang bị `GameOverPnl` che, `WorldMapPnl` tắt.

Lobby vẫn nổ lúc `goto("lobby")`, không chặn được vào map vì `AUTO_MAP` gọi thẳng `enterGame()`:
`reinit` → `updateItemsByCentreMode` @ `index.jsc:133864` → `Cannot set property 'x' of null` @ `133866`.
Trước đó là `updateModeInfo` @ `135459`: `Cannot read property 'Child' of null` (`modeNode_` null). Đã bọc `LobbyWindCtrl.prototype.updateModeInfo`, lỗi kế tiếp nằm ở `updateItemsByCentreMode`. Bỏ qua lobby cho đến khi map chơi được.

`game/HD_Entry` trong `boot.js`: `mapId = 13` (APK chỉ có `maps_{0,13,14,15}`), thành ở index `300 * 600 + 300`, map `600x600`. Đã thử `winCond: [999999999]` và `worldObj.gameOver = null` sau `WorldInfo.create`. Deploy 14:35 vẫn ra `GameOverPnl:true`. Đừng thử lại hai giá trị đó như thể chưa làm.

### 3. Việc tiếp ở nhà
Mục tiêu: tắt `GameOverPnl`, bật `WorldMapPnl`, nhìn thấy map + HUD cùng lúc. Chưa cấp lính/đồ.

1. Trong `boot.js`, khi `MAP_SNAP` thấy `GameOverPnl`, dump component của node đó (`listProtoMethods` + `toString` của `onEnter`/`onCreate`/`init`/`show`). Tìm hàm nào `showPnl`/`open` ra `GameOver` hoặc `main/GameOver`. Log tên hàm và 2–3 dòng điều kiện (`gameOver`, `winCond`, `isSettled`, `season`).
2. Sửa đúng điều kiện đó trong payload `game/HD_Entry` hoặc gán lại trên model `world` trước `goto("main")`. Chỉ mock RPC mới nếu stack của panel game-over gọi một route cụ thể.
3. `WorldMapPnl.active` phải thành `true` sau khi panel game-over không còn mở. Chụp màn hình binary để xác nhận HUD + nền map.
4. Lobby `updateItemsByCentreMode` chỉ làm sau khi map đã đứng. Đó là node con null khi `reinit`, không phải proto.

`captured_logs.jsonl` hiện tại là session máy này (BOOT cuối 14:35:26). Server mới sẽ xóa file đó.
```
