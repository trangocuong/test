(function () {
    if (window.__JWM_BOOT_HOOKED__) return;
    window.__JWM_BOOT_HOOKED__ = true;

    var SERVER_URL = 'http://127.0.0.1:8080';
    var USER_STORAGE_KEY = '__JWM_OFFLINE_USER_V1__';
    var mainCityIndex = 312 * 600 + 286;

    function sendLog(kind, msg, extra) {
        try {
            var xhr = new XMLHttpRequest();
            xhr.open('POST', SERVER_URL + '/log', true);
            xhr.setRequestHeader('Content-Type', 'application/json');
            xhr.send(JSON.stringify({ kind: kind, msg: msg, extra: extra || null }));
        } catch (e) {}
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
                    } catch (e) {}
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
        } catch (e) {}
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
        } catch (e) {}
        return def;
    }

    function saveMockUser(u) {
        try { localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(u)); } catch (e) {}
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
        } catch (e) {}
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
                    if (gh && gh.player && Array.isArray(gh.player.builds)) {
                        gh.player.builds.forEach(function (pb) { if (pb.uid === sync.uid) pb.lv = sync.lv; });
                    }
                } else if (sync.type === 'addBuild') {
                    if (area && typeof area.addBuild === 'function') area.addBuild(sync.build);
                } else if (sync.type === 'updateArmy') {
                    if (area) {
                        if (typeof area.getArmyByUid === 'function' && area.getArmyByUid(sync.army.uid)) {
                            if (typeof area.updateArmy === 'function') area.updateArmy(sync.army);
                        } else if (typeof area.addArmy === 'function') {
                            area.addArmy(sync.army);
                        }
                    }
                }
            } catch (e) {}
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
                            sendLog('RPC_OK', route + ' hasData=' + !!(resp && resp.data !== null));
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
                    if (mx >= cx && mx < cx + 100 && my >= cy && my < cy + 100) {
                        if (res.playerCells.indexOf(mainCityIndex) === -1) res.playerCells.push(mainCityIndex);
                        res.citiesMap[mainCityIndex] = 1;
                    }
                    return res;
                };
            }
        } catch (e) {}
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
        } catch (e) {}

        gh.net.isConnected = function () { return true; };
        gh.net.connect = function () { return Promise.resolve({ err: null }); };
        gh.net.disconnect = function () {};
        gh.net.send = function (route, payload) {
            sendLog('NET_SEND', route + ' payload=' + JSON.stringify(payload || {}));
        };

        gh.net.request = function (route, payload) {
            var r = String(route || '');
            sendLog('NET_REQ', r + ' payload=' + JSON.stringify(payload || {}));

            var meta = null;
            if (r === 'game/HD_GetAreaInfo') {
                try {
                    var reqIdx = (payload && payload.index) || mainCityIndex;
                    var cellN = gh.world && gh.world.getMapCellByIndex(reqIdx);
                    if (cellN) {
                        meta = {
                            landType: cellN.landType,
                            landAttr: typeof cellN.getLandAttr === 'function' ? cellN.getLandAttr() : null,
                            jsonHp: typeof cellN.getJsonHp === 'function' ? cellN.getJsonHp() : null
                        };
                    }
                } catch (eMeta) {}
            }

            return callServerRpc(r, payload, meta).then(function (resp) {
                if (resp && resp.clientSync) applyClientSync(resp.clientSync);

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
                    } catch (ePr) {}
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
                } catch (eDef) {}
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
                            try { return origMode.apply(this, arguments); } catch (e) {}
                        };
                    }
                } catch (eL) {}

                // Wrap ctrlMgr.goto to hardenUser & hookProtoHelper
                var appCtrl = canvas._components && canvas._components[0];
                if (appCtrl && appCtrl.ctrlMgr && typeof appCtrl.ctrlMgr.goto === 'function' && !appCtrl.ctrlMgr.__jwmGoto) {
                    var origGoto = appCtrl.ctrlMgr.goto;
                    appCtrl.ctrlMgr.__jwmGoto = true;
                    appCtrl.ctrlMgr.goto = function () {
                        try { hookProtoHelper(); hardenUser(getGameHpr()); } catch (eH) {}
                        return origGoto.apply(this, arguments);
                    };
                }

                // Auto-login on LoginWind
                var loginNode = wind.getChildByName('LoginWind');
                if (loginNode && loginNode.active && !window.__JWM_AUTO_LOGIN__) {
                    var comps = loginNode._components || [];
                    for (var i = 0; i < comps.length; i++) {
                        if (typeof comps[i].login === 'function') {
                            window.__JWM_AUTO_LOGIN__ = true;
                            try { localStorage.setItem('account_token', 'offline_token_100001'); } catch (e) {}
                            setTimeout((function (c) {
                                return function () { try { c.login(); } catch (e) {} };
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
                                            } catch (eS) {}
                                        }, 8000);
                                    }
                                } catch (eA) {}
                            }, 3500);
                            break;
                        }
                    }
                }
            } catch (e) {}
        }, 500);
    }
})();
