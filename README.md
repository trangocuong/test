# JWM Offline Mod (v4.6.0)

## Các file trong repo
1. `jsb-engine.js` — File mod đã nhúng sẵn `boot.js`. Dùng **MT Manager** mở APK, thay vào đường dẫn `assets/jsb-adapter/jsb-engine.js`.
2. `offline_mock/boot.js` — Mã nguồn hook & offline mock (game/lobby RPC, map, thành chính, quái ô, chiêu mộ, xuất quân).
3. `offline_mock/mock_server.py` — Server local `127.0.0.1:8080` để nhận log (`captured_logs.jsonl`) khi test trên emulator.
4. `offline_mock/deploy_loader.py` — Script tự động nhúng `boot.js` vào `jsb-engine.js` và đẩy lên emulator qua ADB.
