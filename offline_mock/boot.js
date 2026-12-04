(function () {
    if (window.__JWM_BOOT_HOOKED__) return;
    window.__JWM_BOOT_HOOKED__ = true;

    var SERVER_URL = 'http://127.0.0.1:8080';
    var USER_STORAGE_KEY = '__JWM_OFFLINE_USER_V1__';
    var mainCityIndex = 312 * 600 + 286;
    var ownedCellsCache = [];

    function sendLog(kind, msg, extra) {
        try {
            var xhr = new XMLHttpRequest();
            xhr.open('POST', SERVER_URL + '/log', true);
            xhr.setRequestHeader('Content-Type', 'application/json');
            xhr.send(JSON.stringify({ kind: kind, msg: msg, extra: extra || null }));
        } catch (e) { }
    }

    sendLog('BOOT', 'Thin client boot.js loaded -> ' + SERVER_URL);

    // 1. Intercept version/serverlist HTTP calls
    if (typeof XMLHttpRequest !== 'undefined') {
        var OrigXHR = XMLHttpRequest;
        var origOpen = OrigXHR.prototype.open;
        var origSend = OrigXHR.prototype.send;
        OrigXHR.prototype.open = function (method, url) {
            this.__jwmUrl = url || '';
            return origOpen.apply(this, arguments);
        };
        OrigXHR.prototype.send = function () {
            var u = String(this.__jwmUrl || '');
            if (u.indexOf('http://127.0.0.1') === -1 && (u.indexOf('http://') === 0 || u.indexOf('https://') === 0)) {
                sendLog('HTTP_INTERCEPT', u);
                if (u.indexOf('errorReport') !== -1) {
                    sendLog('ERROR_REPORT', String(arguments[0] || '').slice(0, 3000));
                }
                var self = this;
                setTimeout(function () {
                    var fakeResp = JSON.stringify({
                        ecode: 0,
                        err: '',
                        data: {
                            clientBigVersion: '4.6.0',
                            clientVersion: '4.6.0',
                            fullServerPers: 1500,
                            maintainTime: 0,
                            notEnterServerTime: 259200000
                        }
                    });
                    try {
                        Object.defineProperty(self, 'readyState', { value: 4, configurable: true });
                        Object.defineProperty(self, 'status', { value: 200, configurable: true });
                        Object.defineProperty(self, 'responseText', { value: fakeResp, configurable: true });
                        Object.defineProperty(self, 'response', { value: fakeResp, configurable: true });
                    } catch (e) { }
                    if (typeof self.onreadystatechange === 'function') self.onreadystatechange();
                    if (typeof self.onload === 'function') self.onload();
                }, 20);
                return;
            }
            return origSend.apply(this, arguments);
        };
    }

    function getGameHpr() {
        try {
            if (typeof window.__require === 'function') {
                var m = window.__require('GameHelper');
                return (m && (m.gameHpr || (m.default && m.default.gameHpr))) || null;
            }
        } catch (e) { }
        return window.gameHpr || null;
    }

    function defaultMockUserInfo() {
        return {
            uid: '100001',
            sessionId: 'offline_session_100001',
            sid: 0,
            playSid: 0,
            loginType: 'google',
            gold: 999999999,
            ingot: 999999999,
            voucher: 999999999,
            warToken: 999999999,
            nickname: 'OfflineTester',
            headIcon: 1,
            maxLandCount: 50,
            pawnSkinIds: [],
            skinItemList: [],
            citySkins: [],
            equipList: [],
            portrayalList: [],
            policySlots: [],
            rankRewardRecords: [],
            noviceCompleteState: 1,
            isNoviceComplete: true
        };
    }

    function loadMockUser() {
        var def = defaultMockUserInfo();
        try {
            var raw = localStorage.getItem(USER_STORAGE_KEY);
            if (raw) {
                var parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    for (var k in def) {
                        if (!(k in parsed) || parsed[k] === undefined || parsed[k] === null) parsed[k] = def[k];
                    }
                    return parsed;
                }
            }
        } catch (e) { }
        return def;
    }

    function saveMockUser(u) {
        try { localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(u)); } catch (e) { }
    }

    var mockUser = loadMockUser();

    function hardenUser(gh) {
        try {
            var u = gh && gh.user;
            if (!u) return;
            ['rankRewardRecords', 'pawnSkinIds', 'skinItemList', 'citySkins', 'equipList', 'portrayalList', 'policySlots'].forEach(function (k) {
                if (!Array.isArray(u[k])) u[k] = [];
            });
            ['checkRankRewardReddot', 'getMails', 'reqNewbieRewardInfo', 'reqDailyGiftPackByType', 'reqProductPurchaseRecord'].forEach(function (fn) {
                if (typeof u[fn] === 'function' && !u['__jwm_' + fn]) {
                    var orig = u[fn];
                    u['__jwm_' + fn] = true;
                    u[fn] = function () {
                        try { return orig.apply(this, arguments); } catch (e) { return Promise.resolve(null); }
                    };
                }
            });
            ['activity', 'imperialSealTask'].forEach(function (sub) {
                if (u[sub] && typeof u[sub].init === 'function' && !u[sub].__jwm_init) {
                    var origSub = u[sub].init;
                    u[sub].__jwm_init = true;
                    u[sub].init = function () {
                        try { return origSub.apply(this, arguments); } catch (e) { return Promise.resolve(null); }
                    };
                }
            });
        } catch (e) { }
    }

    function sanitizeProtoData(obj) {
        if (!obj || typeof obj !== 'object') return obj;
        if (Array.isArray(obj)) return obj.map(sanitizeProtoData);
        var out = {};
        for (var k in obj) {
            if (!Object.prototype.hasOwnProperty.call(obj, k)) continue;
            var v = obj[k];
            if (v === null) continue;
            if (typeof v === 'object' && v.low !== undefined && v.high !== undefined && v.unsigned !== undefined) {
                out[k] = v.low;
            } else if (Array.isArray(v)) {
                out[k] = v.map(sanitizeProtoData);
            } else if (typeof v === 'object') {
                out[k] = sanitizeProtoData(v);
            } else {
                out[k] = v;
            }
        }
        return out;
    }

    function applyClientSync(sync) {
        if (!sync || !sync.type) return;
        setTimeout(function () {
            try {
                var gh = getGameHpr();
                var ac = gh && gh.world && gh.world.areaCenter;
                var area = ac && ac.getArea(sync.index);
                if (sync.type === 'buildUp') {
                    if (area && typeof area.buildUp === 'function') area.buildUp(sync.uid, sync.lv);
                    if (gh && gh.world && gh.world.player && typeof gh.world.player.updateMainBuildInfo === 'function') {
                        gh.world.player.updateMainBuildInfo({ uid: sync.uid, id: sync.buildId, lv: sync.lv });
                    }
                } else if (sync.type === 'addBuild') {
                    if (area && typeof area.addBuild === 'function') area.addBuild(sync.build);
                    if (gh && gh.world && gh.world.player && typeof gh.world.player.updateMainBuildInfo === 'function' && sync.build) {
                        gh.world.player.updateMainBuildInfo({ uid: sync.build.uid, id: sync.build.id, lv: sync.build.lv });
                    }
                } else if (sync.type === 'updateArmy') {
                    if (area) {
                        if (typeof area.getArmyByUid === 'function' && area.getArmyByUid(sync.army.uid)) {
                            if (typeof area.updateArmy === 'function') area.updateArmy(sync.army);
                        } else if (typeof area.addArmy === 'function') {
                            area.addArmy(sync.army);
                        }
                    }
                    if (sync.armyDist && gh && gh.world && gh.world.player && typeof gh.world.player.setArmyDistMap === 'function') {
                        gh.world.player.setArmyDistMap(sync.armyDist);
                    }
                } else if (sync.type === 'occupyMarch' && gh && gh.world && typeof gh.world.OnUpdateWorldInfo === 'function') {
                    window.__JWM_MARCH_TIMERS__ = window.__JWM_MARCH_TIMERS__ || {};
                    if (ac && typeof ac.OnUpdateAreaInfo === 'function' && sync.march && sync.march.startIndex && sync.march.armyUid) {
                        ac.OnUpdateAreaInfo({ type: 90, index: sync.march.startIndex, data_90: sync.march.armyUid });
                    }
                    gh.world.OnUpdateWorldInfo({ list: [{ type: 13, data_13: sync.march }] });
                    var mUid = sync.march && sync.march.uid;
                    var timerId = setTimeout(function () {
                        if (mUid && window.__JWM_MARCH_TIMERS__) delete window.__JWM_MARCH_TIMERS__[mUid];
                        callServerRpc('game/HD_MarchArrive', { marchUid: mUid }).then(function (resp) {
                            if (resp && resp.clientSync) applyClientSync(resp.clientSync);
                        });
                    }, (sync.march && sync.march.needTime) || 58000);
                    if (mUid) window.__JWM_MARCH_TIMERS__[mUid] = timerId;
                } else if (sync.type === 'marchArrive' && gh && gh.world && typeof gh.world.OnUpdateWorldInfo === 'function') {
                    try {
                        var tgtIdx = sync.march && sync.march.targetIndex;
                        gh.world.OnUpdateWorldInfo({
                            list: [
                                { type: 14, data_14: sync.march },
                                { type: 17, data_17: { index: tgtIdx, uids: [sync.march && sync.march.armyUid] } }
                            ]
                        });
                        var startBattleInArea = function (arB, fromReq) {
                            if (!arB) return;
                            if (!fromReq && ac && typeof ac.OnUpdateAreaInfo === 'function') {
                                ac.OnUpdateAreaInfo({ type: 15, index: tgtIdx, data_15: sync.battleArea });
                            }
                        };
                        if (ac) {
                            var existing = ac.getArea(tgtIdx);
                            if (existing) startBattleInArea(existing, false);
                            else if (typeof ac.reqAreaInfo === 'function') {
                                ac.reqAreaInfo(tgtIdx).then(function (arB) { startBattleInArea(arB, true); });
                            }
                        }
                    } catch (eM) { sendLog('ERR', 'battle=' + String(eM)); }
                } else if (sync.type === 'cancelMarch' && gh && gh.world) {
                    if (sync.marchUid && window.__JWM_MARCH_TIMERS__ && window.__JWM_MARCH_TIMERS__[sync.marchUid]) {
                        clearTimeout(window.__JWM_MARCH_TIMERS__[sync.marchUid]);
                        delete window.__JWM_MARCH_TIMERS__[sync.marchUid];
                    }
                    if (typeof gh.world.OnUpdateWorldInfo === 'function') {
                        gh.world.OnUpdateWorldInfo({ list: [{ type: 14, data_14: { uid: sync.marchUid } }] });
                    }
                    if (ac && sync.startIndex && sync.army && typeof ac.OnUpdateAreaInfo === 'function') {
                        ac.OnUpdateAreaInfo({ type: 10, index: sync.startIndex, data_10: sync.army });
                    }
                } else if (sync.type === 'battleEnd' && gh && gh.world) {
                    var tgtEnd = sync.index;
                    if (typeof gh.world.OnUpdateWorldInfo === 'function') {
                        var wList = [{ type: 17, data_17: { index: tgtEnd, uids: [] } }];
                        if (sync.win) {
                            wList.push({ type: 3, data_3: { index: tgtEnd, owner: mockUser.uid, cityId: 0 } });
                        }
                        gh.world.OnUpdateWorldInfo({ list: wList });
                    }
                    if (ac) {
                        var arEnd = ac.getArea(tgtEnd);
                        if (arEnd && typeof arEnd.battleEnd === 'function') {
                            arEnd.battleEnd(sync.battleEndData);
                        }
                    }
                    if (sync.armyDist && gh.world.player && typeof gh.world.player.setArmyDistMap === 'function') {
                        gh.world.player.setArmyDistMap(sync.armyDist);
                    }
                }
            } catch (e) { }
        }, 30);
    }

    function callServerRpc(route, payload, meta) {
        return new Promise(function (resolve) {
            try {
                var xhr = new XMLHttpRequest();
                xhr.open('POST', SERVER_URL + '/rpc', true);
                xhr.setRequestHeader('Content-Type', 'application/json');
                xhr.onreadystatechange = function () {
                    if (xhr.readyState !== 4) return;
                    if (xhr.status >= 200 && xhr.status < 300) {
                        try {
                            var resp = JSON.parse(xhr.responseText);
                            resolve(resp);
                            return;
                        } catch (e) { sendLog('RPC_PARSE_ERR', route + ' ' + String(e)); }
                    } else {
                        sendLog('RPC_HTTP_ERR', route + ' status=' + xhr.status);
                    }
                    resolve({ ecode: 0, err: '', data: null });
                };
                xhr.onerror = function () {
                    sendLog('RPC_NET_ERR', route);
                    resolve({ ecode: 0, err: '', data: null });
                };
                xhr.send(JSON.stringify({ route: route, payload: payload || {}, meta: meta || null }));
            } catch (e) {
                resolve({ ecode: 0, err: '', data: null });
            }
        });
    }

    function hookProtoHelper() {
        try {
            if (typeof window.__require !== 'function') return;
            var phMod = window.__require('ProtoHelper');
            var ph = phMod && (phMod.protoHelper || (phMod.default && phMod.default.protoHelper) || phMod.default || phMod);
            if (ph && typeof ph.uncompressPlayerCellsBytes === 'function' && !ph.__jwmUncompress) {
                ph.__jwmUncompress = true;
                var origUnc = ph.uncompressPlayerCellsBytes;
                ph.uncompressPlayerCellsBytes = function (bytesInfo, cx, cy) {
                    var res = origUnc.apply(this, arguments);
                    var mx = mainCityIndex % 600;
                    var my = Math.floor(mainCityIndex / 600);
                    [0, 1, 600, 601].forEach(function (off) {
                        var cellIdx = mainCityIndex + off;
                        var ix = cellIdx % 600;
                        var iy = Math.floor(cellIdx / 600);
                        if (ix >= cx && ix < cx + 100 && iy >= cy && iy < cy + 100) {
                            if (res.playerCells.indexOf(cellIdx) === -1) res.playerCells.push(cellIdx);
                            if (off === 0) res.citiesMap[cellIdx] = 1;
                        }
                    });
                    ownedCellsCache.forEach(function (idx) {
                        var ix = idx % 600;
                        var iy = Math.floor(idx / 600);
                        if (ix >= cx && ix < cx + 100 && iy >= cy && iy < cy + 100) {
                            if (res.playerCells.indexOf(idx) === -1) res.playerCells.push(idx);
                        }
                    });
                    return res;
                };
            }
        } catch (e) { }
    }

    function hookApp() {
        var gh = getGameHpr();
        if (!gh || !gh.net || gh.net.__jwmHooked) return false;
        gh.net.__jwmHooked = true;
        sendLog('HOOK', 'GameHelper.net hooked -> forwarding RPCs to ' + SERVER_URL);

        try {
            if (typeof window.__require === 'function') {
                var jh = window.__require('JsbHelper');
                var jhObj = jh && (jh.jsbHelper || (jh.default && jh.default.jsbHelper) || jh.default);
                if (jhObj && typeof jhObj.getDeviceInfo === 'function') {
                    jhObj.getDeviceInfo = function () {
                        return Promise.resolve({ appsflyer_id: '', adid: '', userAgent: 'OfflineAndroid' });
                    };
                }
            }
        } catch (e) { }

        gh.net.isConnected = function () { return true; };
        gh.net.connect = function () { return Promise.resolve({ err: null }); };
        gh.net.disconnect = function () { };
        gh.net.send = function (route, payload) {
            sendLog('NET_SEND', route + ' payload=' + JSON.stringify(payload || {}));
        };

        gh.net.request = function (route, payload) {
            var r = String(route || '');
            sendLog('NET_REQ', r + ' payload=' + JSON.stringify(payload || {}));

            var meta = null;
            if (r === 'game/HD_GetAreaInfo' || r === 'game/HD_OccupyCell') {
                try {
                    var reqIdx = (payload && (payload.index || payload.target)) || mainCityIndex;
                    var cellN = gh.world && gh.world.getMapCellByIndex(reqIdx);
                    if (cellN) {
                        meta = {
                            landType: cellN.landType,
                            landAttr: typeof cellN.getLandAttr === 'function' ? cellN.getLandAttr() : null,
                            jsonHp: typeof cellN.getJsonHp === 'function' ? cellN.getJsonHp() : null
                        };
                    }
                } catch (eMeta) { }
            } else if (r === 'game/HD_AddAreaBuild' && payload && payload.id) {
                try {
                    var acB = gh.world && gh.world.areaCenter;
                    var arB = acB && acB.getArea(payload.index);
                    if (arB && typeof arB.getBuildCanPlacePos === 'function') {
                        var buildMod = window.__require && window.__require('BuildObj');
                        var BCls = buildMod && (buildMod.default || buildMod);
                        if (BCls) {
                            var tmpB = new BCls().init(payload.index, 'tmp', cc.v2(0, 0), payload.id, 1);
                            var posB = arB.getBuildCanPlacePos(tmpB);
                            if (posB) meta = { placePoint: { x: posB.x, y: posB.y } };
                        }
                    }
                } catch (eBM) { }
            }

            return callServerRpc(r, payload, meta).then(function (resp) {
                if (resp && resp.clientSync) applyClientSync(resp.clientSync);

                if (r === 'game/HD_GetMapChunk' && resp && resp.data && Array.isArray(resp.data.ownedCells)) {
                    resp.data.ownedCells.forEach(function (idx) {
                        if (ownedCellsCache.indexOf(idx) === -1) ownedCellsCache.push(idx);
                    });
                }

                if (r === 'game/HD_Entry' && resp && resp.data && resp.data.rst && resp.data.rst.player) {
                    mainCityIndex = resp.data.rst.player.mainCityIndex || mainCityIndex;
                    try {
                        if (window.proto && window.proto.PlayerInfo) {
                            resp.data.rst.player = window.proto.PlayerInfo.create(resp.data.rst.player);
                        }
                        if (window.proto && window.proto.WorldInfo) {
                            resp.data.rst.world = window.proto.WorldInfo.create(resp.data.rst.world);
                            resp.data.rst.world.gameOver = null;
                        }
                    } catch (ePr) { }
                }

                if (r === 'lobby/HD_BuyPawnSkin' && payload && payload.id) {
                    if (mockUser.pawnSkinIds.indexOf(payload.id) === -1) mockUser.pawnSkinIds.push(payload.id);
                    saveMockUser(mockUser);
                }

                if (resp && resp.data !== null && resp.data !== undefined) {
                    return { ecode: resp.ecode || 0, err: resp.err || '', data: resp.data };
                }

                var defaultData = {};
                try {
                    var msgKey = r.replace(/\//g, '_').toUpperCase() + '_S2C';
                    if (window.proto && window.proto[msgKey] && typeof window.proto[msgKey].create === 'function') {
                        defaultData = sanitizeProtoData(window.proto[msgKey].create({}));
                        if ('gold' in defaultData) defaultData.gold = mockUser.gold;
                        if ('ingot' in defaultData) defaultData.ingot = mockUser.ingot;
                        if ('voucher' in defaultData) defaultData.voucher = mockUser.voucher;
                        if ('warToken' in defaultData) defaultData.warToken = mockUser.warToken;
                    }
                } catch (eDef) { }
                return { ecode: 0, err: '', data: defaultData };
            });
        };

        hookProtoHelper();
        return true;
    }

    // 2. Poll until GameHelper is ready, then hook & watch Lobby/Main
    var hookTimer = setInterval(function () {
        if (hookApp()) {
            clearInterval(hookTimer);
            startSceneLoop();
        }
    }, 20);

    function startSceneLoop() {
        setInterval(function () {
            try {
                if (typeof cc === 'undefined' || !cc.director) return;
                var scene = cc.director.getScene();
                if (!scene) return;
                var canvas = scene.getChildByName('Canvas');
                if (!canvas) return;
                var wind = canvas.getChildByName('Wind');
                if (!wind) return;
                if (!window.__JWM_WIND_LOG__) {
                    window.__JWM_WIND_LOG__ = true;
                    sendLog('WIND_KIDS', wind.children.map(function (c) { return c.name + ':' + c.active; }).join(','));
                }

                // Safety wrap LobbyWindCtrl.updateModeInfo
                try {
                    var lm = window.__require && window.__require('LobbyWindCtrl');
                    var LCls = lm && (lm.default || lm);
                    if (LCls && LCls.prototype && typeof LCls.prototype.updateModeInfo === 'function' && !LCls.prototype.__jwmMode) {
                        LCls.prototype.__jwmMode = true;
                        var origMode = LCls.prototype.updateModeInfo;
                        LCls.prototype.updateModeInfo = function () {
                            try { return origMode.apply(this, arguments); } catch (e) { }
                        };
                    }
                } catch (eL) { }

                // Wrap SelectArmy prototype + dump createPawnToLv once ready
                if (!window.__JWM_SA_PROTO__) {
                    try {
                        var saMod = window.__require && window.__require('SelectArmy');
                        var saCls = saMod && (saMod.default || saMod);
                        if (saCls && saCls.prototype) {
                            window.__JWM_SA_PROTO__ = true;
                            ['onEnter', 'updateArmys'].forEach(function (fn) {
                                if (typeof saCls.prototype[fn] === 'function') {
                                    var origFn = saCls.prototype[fn];
                                    saCls.prototype[fn] = function () {
                                        try { return origFn.apply(this, arguments); }
                                        catch (err) { sendLog('SA_' + fn.toUpperCase() + '_ERR', String(err && err.stack ? err.stack : err)); throw err; }
                                    };
                                }
                            });
                            sendLog('SA_PROTO_WRAPPED', 'SelectArmy');
                        }
                    } catch (eSAP) { }
                }
                if (!window.__JWM_BATTLE_HOOK__) {
                    var ghP = getGameHpr();
                    if (ghP && ghP.isEnterWorld && ghP.world && ghP.world.areaCenter && typeof ghP.world.areaCenter.reqAreaInfo === 'function') {
                        window.__JWM_BATTLE_HOOK__ = true;
                        try {
                            var arObjMod = window.__require && window.__require('AreaObj');
                            var AClsP = arObjMod && (arObjMod.default || arObjMod) && (arObjMod.default || arObjMod).prototype;
                            if (AClsP && typeof AClsP.battleEndByLocal === 'function' && !AClsP.__jwmBEL) {
                                AClsP.__jwmBEL = true;
                                var origBEL = AClsP.battleEndByLocal;
                                AClsP.battleEndByLocal = function () {
                                    var idxB = this.index;
                                    var isOfflineRealBattle = idxB > 0 && !this.isForecast && this.fspModel && !this.fspModel.isLocal && this.fspModel.battleController && !this.battleEndData;
                                    var win = false;
                                    var pawnHps = {};
                                    if (isOfflineRealBattle) {
                                        try {
                                            var myUid = (ghP && typeof ghP.getUid === 'function' ? ghP.getUid() : mockUser.uid);
                                            var fighters = this.fspModel.battleController.getFighters() || [];
                                            var hasAlivePlayer = false;
                                            var hasAliveEnemy = false;
                                            fighters.forEach(function (f) {
                                                var ent = f.entity;
                                                if (!ent) return;
                                                var dead = typeof f.isDie === 'function' ? f.isDie() : (ent.curHp <= 0);
                                                if (ent.owner === myUid) {
                                                    if (!dead) hasAlivePlayer = true;
                                                    if (ent.uid) {
                                                        var curHp = typeof ent.curHp === 'number' ? ent.curHp : 1;
                                                        var maxHp = typeof ent.getMaxHp === 'function' ? ent.getMaxHp() : (ent.maxHp || 135);
                                                        pawnHps[ent.uid] = [dead ? 1 : Math.max(1, Math.ceil(curHp)), Math.max(1, Math.ceil(maxHp))];
                                                    }
                                                } else if (!dead) {
                                                    hasAliveEnemy = true;
                                                }
                                            });
                                            win = hasAlivePlayer && !hasAliveEnemy;
                                        } catch (eRes) { sendLog('BATTLE_RES_ERR', String(eRes)); }
                                    }
                                    var rBEL = origBEL.apply(this, arguments);
                                    if (isOfflineRealBattle) {
                                        sendLog('OFFLINE_BATTLE_END', 'idx=' + idxB + ' win=' + win + ' pawns=' + JSON.stringify(pawnHps));
                                        callServerRpc('game/HD_OfflineBattleEnd', {
                                            index: idxB,
                                            win: win,
                                            pawnHps: pawnHps
                                        }).then(function (resp) {
                                            if (resp && resp.clientSync) applyClientSync(resp.clientSync);
                                        });
                                    }
                                    return rBEL;
                                };
                                sendLog('BATTLE_HOOK_OK', 'AreaObj.battleEndByLocal wrapped');
                            }
                        } catch (eAM) { sendLog('BATTLE_HOOK_ERR', String(eAM)); }
                    }
                }
                if (typeof cc !== 'undefined' && cc.Node && cc.Node.prototype && !cc.Node.prototype.__jwmAddChild) {
                    cc.Node.prototype.__jwmAddChild = true;
                    var origAC = cc.Node.prototype.addChild;
                    cc.Node.prototype.addChild = function (child) {
                        try {
                            if (child && child.name && child.name.indexOf('SelectArmy') !== -1 && child._components) {
                                child._components.forEach(function (c0) {
                                    ['onEnter', 'updateArmys'].forEach(function (fn) {
                                        if (typeof c0[fn] === 'function' && !c0['__jwm_' + fn]) {
                                            c0['__jwm_' + fn] = true;
                                            if (fn === 'updateArmys') sendLog('SA_UA_TAIL', c0[fn].toString().slice(2000, 4500));
                                            var origFn = c0[fn];
                                            c0[fn] = function () {
                                                try { return origFn.apply(this, arguments); }
                                                catch (err) { sendLog('SA_' + fn.toUpperCase() + '_ERR', String(err && err.stack ? err.stack : err)); throw err; }
                                            };
                                        }
                                    });
                                });
                            }
                        } catch (eAC) { }
                        return origAC.apply(this, arguments);
                    };
                }

                // Wrap ctrlMgr.goto to hardenUser & hookProtoHelper
                var appCtrl = canvas._components && canvas._components[0];
                if (appCtrl && appCtrl.ctrlMgr && typeof appCtrl.ctrlMgr.goto === 'function' && !appCtrl.ctrlMgr.__jwmGoto) {
                    var origGoto = appCtrl.ctrlMgr.goto;
                    appCtrl.ctrlMgr.__jwmGoto = true;
                    appCtrl.ctrlMgr.goto = function () {
                        try { hookProtoHelper(); hardenUser(getGameHpr()); } catch (eH) { }
                        return origGoto.apply(this, arguments);
                    };
                }

                // Check if SelectArmyPnl is open and dump its updateArmys tail + onEnter
                var vnSA = canvas.getChildByName('View');
                if (vnSA && vnSA.children && !window.__JWM_SA_DUMPED__) {
                    vnSA.children.forEach(function (ch) {
                        if (ch.name.indexOf('SelectArmy') !== -1 && ch._components) {
                            window.__JWM_SA_DUMPED__ = true;
                            ch._components.forEach(function (c0) {
                                if (typeof c0.updateArmys === 'function') sendLog('SA_UA_TAIL', c0.updateArmys.toString().slice(2000, 4500));
                                if (typeof c0.onEnter === 'function') sendLog('SA_OE_FULL', c0.onEnter.toString().slice(0, 3500));
                            });
                        }
                    });
                }

                // Auto-login on LoginWind
                var loginNode = wind.getChildByName('LoginWind');
                if (loginNode && loginNode.active && !window.__JWM_AUTO_LOGIN__) {
                    var comps = loginNode._components || [];
                    for (var i = 0; i < comps.length; i++) {
                        if (typeof comps[i].login === 'function') {
                            window.__JWM_AUTO_LOGIN__ = true;
                            try { localStorage.setItem('account_token', 'offline_token_100001'); } catch (e) { }
                            setTimeout((function (c) {
                                return function () { try { c.login(); } catch (e) { } };
                            })(comps[i]), 500);
                            break;
                        }
                    }
                }

                // Auto-enter world from LobbyWind
                var lobbyNode = wind.getChildByName('LobbyWind');
                if (lobbyNode && !window.__JWM_AUTO_MAP__) {
                    var lComps = lobbyNode._components || [];
                    for (var j = 0; j < lComps.length; j++) {
                        if (typeof lComps[j].enterGame === 'function') {
                            window.__JWM_AUTO_MAP__ = true;
                            var lc = lComps[j];
                            setTimeout(function () {
                                try {
                                    var ghA = getGameHpr();
                                    if (ghA && ghA.isEnterWorld) return;
                                    if (lc && lc.model) {
                                        lc.model.allotPlaySid = 1;
                                        sendLog('AUTO_MAP', 'Calling LobbyWind.enterGame()');
                                        lc.enterGame();
                                        setTimeout(function () {
                                            try {
                                                var ghS = getGameHpr();
                                                var vn = canvas.getChildByName('View');
                                                var bits = vn ? vn.children.map(function (x) { return x.name + ':' + x.active; }).join(',') : 'none';
                                                sendLog('MAP_SNAP', 'isEnterWorld=' + (ghS && ghS.isEnterWorld) + ' view=' + bits);
                                                if (ghS && ghS.world) {
                                                    if (typeof ghS.world.updateMainCityRangeCell === 'function') sendLog('WM_RANGE_CELL', ghS.world.updateMainCityRangeCell.toString().slice(0, 2000));
                                                    var c287 = ghS.world.getMapCellByPoint({ x: 287, y: 312 });
                                                    if (c287) sendLog('CELL_287_312', JSON.stringify({ idx: c287.index, owner: c287.owner, cityId: c287.cityId, isOneAlli: c287.isOneAlliance() }));
                                                    if (ghS.world.areaCenter && typeof ghS.world.areaCenter.reqAreaInfo === 'function') {
                                                        sendLog('AC_REQAREAINFO', ghS.world.areaCenter.reqAreaInfo.toString().slice(0, 2500));
                                                    }
                                                }
                                            } catch (eS) { }
                                        }, 8000);
                                    }
                                } catch (eA) { }
                            }, 3500);
                            break;
                        }
                    }
                }
            } catch (e) { }
        }, 500);
    }
})();
