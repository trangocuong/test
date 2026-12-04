(function () {
    'use strict';
    if (window.__JWM_OFFLINE_BOOT_LOADED__) return;
    window.__JWM_OFFLINE_BOOT_LOADED__ = true;

    var SERVER_BASE = 'http://127.0.0.1:8080';
    var OrigXHR = window.XMLHttpRequest;

    function sendLog(kind, msg, extra) {
        try {
            console.log('[MOCK_' + kind + '] ' + msg);
            if (!OrigXHR) return;
            var x = new OrigXHR();
            x.open('POST', SERVER_BASE + '/log', true);
            x.setRequestHeader('Content-Type', 'application/json');
            x.send(JSON.stringify({ kind: kind, msg: msg, extra: extra || null }));
        } catch (e) {}
    }

    function listProtoMethods(obj) {
        var res = [];
        try {
            var cur = obj;
            for (var depth = 0; depth < 3 && cur && cur !== Object.prototype; depth++) {
                Object.getOwnPropertyNames(cur).forEach(function (k) {
                    if (res.indexOf(k) === -1) res.push(k);
                });
                cur = Object.getPrototypeOf(cur);
            }
        } catch (e) {}
        return res;
    }

    sendLog('BOOT', 'boot.js loaded');

    try {
        if (typeof window.addEventListener === 'function') {
            window.addEventListener('unhandledrejection', function (ev) {
                var r = ev && ev.reason;
                sendLog('UNHANDLED', String(r && r.stack ? r.stack : r));
            });
        }
    } catch (e) {}

    // Mock getHotUpdateInfo so game works 100% offline (without touching other XHRs)
    if (OrigXHR && OrigXHR.prototype) {
        var origOpen = OrigXHR.prototype.open;
        var origSend = OrigXHR.prototype.send;
        OrigXHR.prototype.open = function (method, url) {
            this.__mockUrl = String(url || '');
            return origOpen.apply(this, arguments);
        };
        OrigXHR.prototype.send = function () {
            var self = this;
            var url = self.__mockUrl || '';
            if (url.indexOf('/getHotUpdateInfo') !== -1) {
                sendLog('XHR_MOCK', 'Mocking offline response for ' + url);
                setTimeout(function () {
                    var fakeResp = JSON.stringify({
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

    function hookViewHelper() {
        try {
            if (typeof window.__require !== 'function') return;
            var vm = window.__require('ViewHelper');
            var vh = vm && (vm.viewHelper || (vm.default && vm.default.viewHelper) || vm.default || vm);
            if (vh && typeof vh.showPnl === 'function' && !vh.__jwmShowPnl) {
                vh.__jwmShowPnl = true;
                var origShowPnl = vh.showPnl;
                vh.showPnl = function () {
                    var key = arguments[0];
                    if (typeof key === 'string') {
                        var st = '';
                        try { st = new Error('SHOWPNL').stack || ''; } catch (eS) {}
                        sendLog('SHOWPNL_CALL', key + ' | stack=' + st.slice(0, 1200));
                        if (key.indexOf('GameOver') !== -1) {
                            try {
                                var gh0 = getGameHpr();
                                var targets = [
                                    ['gh', gh0],
                                    ['world', gh0 && gh0.world],
                                    ['player', gh0 && gh0.player],
                                    ['user', gh0 && gh0.user]
                                ];
                                targets.forEach(function (pair) {
                                    var tname = pair[0], obj = pair[1];
                                    if (!obj) return;
                                    listProtoMethods(obj).forEach(function (m) {
                                        try {
                                            if (typeof obj[m] === 'function') {
                                                var src = obj[m].toString();
                                                if (src.indexOf('GameOver') !== -1) {
                                                    sendLog('FOUND_GO_FN', tname + '.' + m + '=' + src.slice(0, 3500));
                                                }
                                            }
                                        } catch (eM) {}
                                    });
                                });
                            } catch (eScan) {}
                        }
                    }
                    var retPnl = origShowPnl.apply(this, arguments);
                    if (key === 'main/SelectArmy') {
                        setTimeout(function () {
                            try {
                                var vn = cc.find('Canvas/View');
                                if (vn && vn.children) {
                                    vn.children.forEach(function (ch) {
                                        if (ch.name.indexOf('SelectArmy') !== -1 && ch._components) {
                                            ch._components.forEach(function (c0) {
                                                listProtoMethods(c0).forEach(function (m) {
                                                    if (typeof c0[m] === 'function' && /enter|init|item|army|update|show/i.test(m)) {
                                                        sendLog('SA_FN_' + m, c0[m].toString().slice(0, 2500));
                                                    }
                                                });
                                            });
                                        }
                                    });
                                }
                            } catch (eSA2) {}
                        }, 600);
                    }
                    if (key === 'area/AreaUI') {
                        setTimeout(function () {
                            try {
                                var ghAr = getGameHpr();
                                var acAr = ghAr && ghAr.world && ghAr.world.areaCenter;
                                var ar = acAr && typeof acAr.getLookArea === 'function' ? acAr.getLookArea() : null;
                                if (ar && !window.__JWM_AREA_DUMPED__) {
                                    window.__JWM_AREA_DUMPED__ = true;
                                    listProtoMethods(ar).forEach(function (am) {
                                        if (typeof ar[am] === 'function' && /boss|flag|init/i.test(am)) {
                                            sendLog('AREA_FN_' + am, ar[am].toString().slice(0, 2500));
                                        }
                                    });
                                }
                            } catch (eAr2) {}
                        }, 400);
                    }
                    return retPnl;
                };
                sendLog('VH_HOOKED', 'showPnl wrapped');
                if (typeof vh.showGameOver === 'function') {
                    sendLog('VH_SHOWGAMEOVER_SRC', vh.showGameOver.toString().slice(0, 2000));
                    var origShowGO = vh.showGameOver;
                    vh.showGameOver = function () {
                        var st = '';
                        try { st = new Error('SHOWGO').stack || ''; } catch (eS) {}
                        sendLog('SHOWGO_CALL', st.slice(0, 1200));
                        return origShowGO.apply(this, arguments);
                    };
                }
                ['showAlert', 'showMessageBox'].forEach(function (afn) {
                    if (typeof vh[afn] === 'function') {
                        var origA = vh[afn];
                        vh[afn] = function () {
                            var st = '';
                            try { st = new Error(afn).stack || ''; } catch (eS) {}
                            sendLog('VH_' + afn.toUpperCase(), String(arguments[0]) + ' | stack=' + st.slice(0, 600));
                            return origA.apply(this, arguments);
                        };
                    }
                });
            }
            var phMod = window.__require('ProtoHelper');
            var ph = phMod && (phMod.protoHelper || (phMod.default && phMod.default.protoHelper) || phMod.default || phMod);
            if (ph && typeof ph.uncompressPlayerCellsBytes === 'function' && !ph.__jwmUncompress) {
                ph.__jwmUncompress = true;
                var origUnc = ph.uncompressPlayerCellsBytes;
                ph.uncompressPlayerCellsBytes = function (bytesInfo, cx, cy) {
                    var res = origUnc.apply(this, arguments);
                    var mx = MOCK_MAIN_CITY_IDX % 600;
                    var my = Math.floor(MOCK_MAIN_CITY_IDX / 600);
                    if (mx >= cx && mx < cx + 100 && my >= cy && my < cy + 100) {
                        if (res.playerCells.indexOf(MOCK_MAIN_CITY_IDX) === -1) res.playerCells.push(MOCK_MAIN_CITY_IDX);
                        res.citiesMap[MOCK_MAIN_CITY_IDX] = 1;
                    }
                    return res;
                };
                sendLog('PH_HOOKED', 'uncompressPlayerCellsBytes wrapped');
            }
        } catch (e) {}
    }

    var USER_STORAGE_KEY = '__JWM_OFFLINE_USER_V1__';
    var MOCK_MAIN_CITY_IDX = 312 * 600 + 286; // (286, 312): clean 2x2 flat grass (lt=3, icon='')
    var mockCityBuilds = [
        { index: MOCK_MAIN_CITY_IDX, uid: 'b_2000', point: { x: 0, y: 0 }, id: 2000, lv: 1 },
        { index: MOCK_MAIN_CITY_IDX, uid: 'b_2001', point: { x: 2, y: 5 }, id: 2001, lv: 1 },
        { index: MOCK_MAIN_CITY_IDX, uid: 'b_2004', point: { x: 3, y: 1 }, id: 2004, lv: 1 },
        { index: MOCK_MAIN_CITY_IDX, uid: 'b_2016', point: { x: 2, y: 1 }, id: 2016, lv: 1 },
        { index: MOCK_MAIN_CITY_IDX, uid: 'b_2005', point: { x: 3, y: 4 }, id: 2005, lv: 1 }
    ];
    var mockPlayerArmys = [
        {
            index: MOCK_MAIN_CITY_IDX,
            uid: 'army_1',
            name: 'Đội 1',
            pawns: [
                { index: MOCK_MAIN_CITY_IDX, uid: 'p_1', point: { x: 3, y: 3 }, id: 3101, lv: 1, skinId: 0, curAnger: 0, treasures: [] }
            ],
            drillPawns: [],
            curingPawns: [],
            state: 0,
            enterDir: 0,
            owner: '100001'
        }
    ];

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
            totalGameCount: [0, 0],
            loginDayCount: 1,
            cloginDayCount: 1,
            nickname: 'OfflineTester',
            headIcon: '1',
            modifyNameCount: 0,
            unlockHeadIcons: ['1'],
            unlockChatEmojiIds: [],
            skinItemList: [],
            citySkinItems: [],
            buildSkinItems: [],
            portrayals: [],
            titles: [],
            inviteFriends: [],
            guides: [],
            wheelCurrCount: 0,
            wheelRecords: [],
            wheelRandomAwards: [],
            wheelRandomAwardRecords: [],
            rankRewardRecords: [],
            activityRecord: {},
            rechargeCountRecord: {},
            totalRankCount: [0, 0],
            totalNewbieCount: [0, 0],
            accPointsetsCount: 0,
            rankSeason: 0,
            rankScore: 0,
            newbieGiftPacks: [],
            newbie2GiftPacks: [],
            dailyGiftPacks: [],
            dailyIngotGiftPacks: [],
            artofwarClaimedTasks: [],
            artofwarCompletedTasks: [],
            unlockHeadFrames: [],
            unlockBotanys: [],
            notFinishOrders: [],
            subDatas: [],
            thirdAccounts: [],
            newUser: false
        };
    }

    function hardenUser(gh) {
        var u = gh && (gh._user || gh.user);
        if (!u) return;
        var arrays = ['rankRewardRecords', 'portrayals', 'titles', 'skinItemList', 'unlockHeadIcons', 'unlockHeadFrames', 'unlockChatEmojiIds', 'citySkinItems', 'buildSkinItems', 'inviteFriends', 'guides', 'wheelRecords', 'wheelRandomAwards', 'wheelRandomAwardRecords', 'newbieGiftPacks', 'newbie2GiftPacks', 'dailyGiftPacks', 'dailyIngotGiftPacks', 'artofwarClaimedTasks', 'artofwarCompletedTasks', 'thirdAccounts', 'unlockBotanys', 'notFinishOrders', 'tempMailList', 'subDatas'];
        for (var i = 0; i < arrays.length; i++) {
            if (!Array.isArray(u[arrays[i]])) u[arrays[i]] = [];
        }
        if (!u.activityRecord || typeof u.activityRecord !== 'object') u.activityRecord = {};
        if (!u.rechargeCountRecord || typeof u.rechargeCountRecord !== 'object') u.rechargeCountRecord = {};
        function guard(obj, name) {
            if (!obj || typeof obj[name] !== 'function' || obj['__jwmG_' + name]) return;
            var orig = obj[name];
            obj['__jwmG_' + name] = true;
            obj[name] = function () {
                try { return orig.apply(this, arguments); }
                catch (err) { sendLog('GUARD_' + name, String(err && err.stack ? err.stack : err).slice(0, 1200)); }
            };
        }
        guard(u, 'checkRankRewardReddot');
        guard(u, 'getMails');
        guard(u, 'reqNewbieRewardInfo');
        guard(u, 'reqDailyGiftPackByType');
        guard(u, 'reqProductPurchaseRecord');
        guard(gh.activity, 'init');
        guard(gh.imperialSealTask, 'init');
    }

    function loadMockUser() {
        try {
            if (typeof cc !== 'undefined' && cc.sys && cc.sys.localStorage) {
                var raw = cc.sys.localStorage.getItem(USER_STORAGE_KEY);
                if (raw) {
                    var parsed = JSON.parse(raw);
                    if (parsed && parsed.uid) {
                        var base = defaultMockUserInfo();
                        Object.keys(base).forEach(function (k) {
                            if (parsed[k] === undefined || parsed[k] === null) parsed[k] = base[k];
                        });
                        parsed.loginType = 'google';
                        return parsed;
                    }
                }
            }
        } catch (e) {}
        return defaultMockUserInfo();
    }

    function saveMockUser(u) {
        try {
            if (typeof cc !== 'undefined' && cc.sys && cc.sys.localStorage) {
                cc.sys.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(u));
            }
        } catch (e) {}
    }

    var mockUser = loadMockUser();

    // Hook NetModel prototype
    var protoHooked = false;
    var pollTimer = setInterval(function () {
        try {
            var gh = getGameHpr();
            if (gh && gh.net && !protoHooked) {
                protoHooked = true;
                clearInterval(pollTimer);

                if (gh._user) {
                    sendLog('USER_METHODS', JSON.stringify(listProtoMethods(gh._user)));
                    if (typeof gh._user.enter === 'function') {
                        sendLog('USER_ENTER_SRC', gh._user.enter.toString().slice(0, 1200));
                    }
                    if (typeof gh._user.init === 'function') {
                        sendLog('USER_INIT_SRC', gh._user.init.toString().slice(0, 800));
                    }
                }

                var netProto = Object.getPrototypeOf(gh.net);
                sendLog('NET_HOOK', 'Hooking NetModel prototype');

                netProto.doconnect = function (e, t) {
                    var self = this;
                    sendLog('NET_CONNECT', 'Mocking doconnect host=' + (e && e.host) + ':' + (e && e.port));
                    self.__mockConnected = true;
                    self.client = {
                        isConnected: function () { return !!self.__mockConnected; },
                        send: function () {},
                        disconnect: function () { self.__mockConnected = false; }
                    };
                    if (typeof self.reset === 'function') self.reset();
                    return Promise.resolve(true);
                };

                netProto.isConnected = function () {
                    return !!(this.__mockConnected || (this.client && this.client.isConnected && this.client.isConnected()));
                };

                var origClose = netProto.close;
                netProto.close = function () {
                    this.__mockConnected = false;
                    return origClose ? origClose.apply(this, arguments) : undefined;
                };

                netProto.send = function (route, payload, cb, wait) {
                    var pStr = '';
                    try { pStr = JSON.stringify(payload || {}).slice(0, 300); } catch (e) {}
                    sendLog('NET_SEND', String(route) + ' hasCb=' + (typeof cb === 'function') + ' payload=' + pStr);
                    if (typeof cb === 'function') {
                        setTimeout(function () {
                            cb({ ecode: 0, err: '', data: {} });
                        }, 10);
                    }
                };

                netProto.request = function (route, payload, wait, opts) {
                    if (typeof payload === 'boolean') {
                        opts = wait;
                        wait = payload;
                        payload = {};
                    }
                    var r = String(route || '');
                    var pStr = '';
                    try { pStr = JSON.stringify(payload || {}).slice(0, 300); } catch (e) {}
                    sendLog('NET_REQ', r + ' payload=' + pStr);

                    if (r === 'login/HD_GuestLogin') {
                        return Promise.resolve({
                            ecode: 0,
                            err: '',
                            data: { accountToken: 'offline_token_100001', guestId: 'offline_guest_100001' }
                        });
                    }
                    if (r === 'lobby/HD_TryLogin') {
                        mockUser = loadMockUser();
                        window.__JWM_LOGGED_IN__ = true;
                        return Promise.resolve({
                            ecode: 0,
                            err: '',
                            data: {
                                user: mockUser,
                                accountToken: 'offline_token_100001',
                                banAccountType: 0,
                                banAccountSurplusTime: 0,
                                monthRechargeMoney: 0,
                                newUser: false
                            }
                        });
                    }
                    if (r === 'lobby/HD_GetUserSubInfo') {
                        return Promise.resolve({ ecode: 0, err: '', data: { list: [] } });
                    }
                    if (r === 'chat/HD_GetLikeJwmCount') {
                        return Promise.resolve({ ecode: 0, err: '', data: { sumLikeJwmCount: 0 } });
                    }
                    if (r === 'lobby/HD_GetRoomStateInfos') {
                        return Promise.resolve({
                            ecode: 0,
                            err: '',
                            data: {
                                playSid: 0,
                                allotPlaySid: 0,
                                states: [
                                    { roomType: 1, state: 2, time: 0 },
                                    { roomType: 2, state: 2, time: 0 },
                                    { roomType: 3, state: 2, time: 0 }
                                ],
                                canPlayRoomTypes: [1, 2, 3]
                            }
                        });
                    }
                    if (r === 'lobby/HD_GetWeeklyRecommendShop') {
                        return Promise.resolve({
                            ecode: 0,
                            err: '',
                            data: {
                                pawnSkinIds: [],
                                buildSkinIds: [],
                                citySkinIds: [],
                                headIconIds: [],
                                chatEmojiIds: [],
                                nextSurplusTime: 86400000
                            }
                        });
                    }
                    if (r === 'lobby/HD_SelectGameServer') {
                        return Promise.resolve({
                            ecode: 0,
                            err: '',
                            data: { uid: mockUser.uid, sid: (payload && payload.sid) || 1 }
                        });
                    }
                    if (r === 'game/HD_Entry') {
                        var sidVal = (payload && payload.sid) || 1;
                        var centerIdx = MOCK_MAIN_CITY_IDX;
                        var playerObj = {
                            uid: mockUser.uid,
                            expBook: 999999,
                            iron: 999999,
                            upScroll: 9999,
                            fixator: 9999,
                            granaryCap: 9999999,
                            warehouseCap: 9999999,
                            cereal: { value: 999999, opHour: 1000 },
                            timber: { value: 999999, opHour: 1000 },
                            stone: { value: 999999, opHour: 1000 },
                            cerealConsume: 0,
                            mainCityIndex: centerIdx,
                            stamina: 200,
                            isSettled: false,
                            landCount: 1,
                            builds: mockCityBuilds,
                            unlockPawnIds: [3101],
                            unlockEquipIds: []
                        };
                        var worldObj = {
                            mapId: 13,
                            runTime: 1000,
                            winCond: [1, 30000, -1, 3],
                            captureNum: 0,
                            gameOver: null,
                            season: { type: 1, nextSeasonSurplusTime: 86400000, policys: {} },
                            players: [
                                {
                                    uid: mockUser.uid,
                                    nickname: mockUser.nickname,
                                    headIcon: mockUser.headIcon,
                                    mainCityIndex: centerIdx,
                                    isSettled: false,
                                    maxLandCount: 50
                                }
                            ]
                        };
                        try {
                            if (window.proto && window.proto.PlayerInfo) playerObj = window.proto.PlayerInfo.create(playerObj);
                            if (window.proto && window.proto.WorldInfo) {
                                worldObj = window.proto.WorldInfo.create(worldObj);
                                worldObj.gameOver = null;
                            }
                        } catch (e) {}
                        return Promise.resolve({
                            ecode: 0,
                            err: '',
                            data: {
                                rst: {
                                    sid: sidVal,
                                    mapSize: { x: 600, y: 600 },
                                    player: playerObj,
                                    world: worldObj,
                                    canBattleTime: [0, 0],
                                    guestCanCreateAlli: true,
                                    alliPolicySlotConf: {}
                                },
                                canCreateAreaCount: [0],
                                clientVersion: '4.6.0',
                                clientBigVersion: '4.6.0'
                            }
                        });
                    }
                    if (r === 'game/HD_GetMapChunk') {
                        var cellsMap = {};
                        cellsMap[mockUser.uid] = {
                            indexs1: new Uint8Array(0),
                            indexs2: new Uint8Array(0),
                            cities: new Uint8Array(0)
                        };
                        return Promise.resolve({ ecode: 0, err: '', data: { cells: cellsMap } });
                    }
                    if (r === 'game/HD_GetAreaInfo') {
                        var reqIdx = (payload && payload.index) || MOCK_MAIN_CITY_IDX;
                        var centerIdx2 = MOCK_MAIN_CITY_IDX;
                        var isMain = (reqIdx === centerIdx2);
                        var areaHp = [100, 100];
                        var areaArmys = [];
                        if (!isMain) {
                            try {
                                var ghN = getGameHpr();
                                var cellN = ghN && ghN.world && ghN.world.getMapCellByIndex(reqIdx);
                                if (cellN) {
                                    var attr = typeof cellN.getLandAttr === 'function' ? cellN.getLandAttr() : null;
                                    var jHp = typeof cellN.getJsonHp === 'function' ? cellN.getJsonHp() : null;
                                    if (attr && attr.hp === -1) areaHp = [-1, -1];
                                    else if (jHp && jHp.length >= 2) areaHp = [jHp[0] || 1, jHp[1] || 1];
                                    else if (attr) areaHp = [attr.hp > 0 ? attr.hp : 10, attr.hp > 0 ? attr.hp : 10];
                                    if (attr) {
                                        var aStr = attr['armys_' + cellN.landType] || attr.armys_3 || attr.armys_4 || attr.armys_5 || '';
                                        if (aStr) {
                                            var pawns = [];
                                            aStr.split('|').forEach(function (tok, pidx) {
                                                var ps = tok.split(',');
                                                if (ps.length >= 3) {
                                                    var xy = ps[1].split('_');
                                                    pawns.push({
                                                        index: reqIdx,
                                                        uid: 'npc_p_' + reqIdx + '_' + pidx,
                                                        point: { x: Number(xy[0]) || 5, y: Number(xy[1]) || 5 },
                                                        id: Number(ps[0]) || 4101,
                                                        lv: Number(ps[2]) || 1,
                                                        skinId: 0,
                                                        curAnger: 0
                                                    });
                                                }
                                            });
                                            if (pawns.length > 0) {
                                                if (attr.hp === -1) {
                                                    try {
                                                        var eqJson = window.assetsMgr && window.assetsMgr.getJson && window.assetsMgr.getJson('equipBase');
                                                        var eqList = eqJson && eqJson.datas;
                                                        if (eqList && eqList.length > 0) {
                                                            var bossIdStr = String(pawns[0].id);
                                                            var eqCands = [];
                                                            for (var ei = 0; ei < eqList.length; ei++) {
                                                                var eqIt = eqList[ei];
                                                                if (eqIt.monster && String(eqIt.monster).split('|').indexOf(bossIdStr) !== -1) {
                                                                    eqCands.push(eqIt);
                                                                }
                                                            }
                                                            if (eqCands.length === 0) {
                                                                for (var ei2 = 0; ei2 < eqList.length; ei2++) {
                                                                    if (eqList[ei2].smelt_type > 0) eqCands.push(eqList[ei2]);
                                                                }
                                                            }
                                                            if (eqCands.length > 0) {
                                                                var pickedEq = eqCands[Math.floor(Math.random() * eqCands.length)];
                                                                pawns[0].equip = { uid: 'eq_boss_' + reqIdx, id: pickedEq.id, attrs: [{ attr: [1, 5] }] };
                                                            }
                                                        }
                                                    } catch (eEq) {}
                                                }
                                                areaArmys.push({
                                                    index: reqIdx,
                                                    uid: 'npc_army_' + reqIdx,
                                                    name: 'NPC',
                                                    pawns: pawns,
                                                    drillPawns: [],
                                                    state: 0,
                                                    enterDir: 0,
                                                    owner: ''
                                                });
                                            }
                                        }
                                    }
                                }
                            } catch (eMob) { sendLog('ERR', 'mob=' + String(eMob)); }
                        }
                        var areaObj = {
                            index: reqIdx,
                            owner: isMain ? mockUser.uid : '',
                            cityId: isMain ? 1001 : 0,
                            hp: areaHp,
                            builds: isMain ? mockCityBuilds : [],
                            armys: isMain ? mockPlayerArmys : areaArmys,
                            battle: null,
                            isBattleEndTime: false,
                            useBuildSkinMap: {}
                        };
                        try {
                            if (window.proto && window.proto.AreaInfo) areaObj = window.proto.AreaInfo.create(areaObj);
                        } catch (eA) {}
                        return Promise.resolve({ ecode: 0, err: '', data: { data: areaObj } });
                    }
                    if (r === 'game/HD_GetPlayerArmys') {
                        return Promise.resolve({ ecode: 0, err: '', data: { list: mockPlayerArmys } });
                    }
                    if (r === 'game/HD_GetSelectArmys') {
                        mockPlayerArmys.forEach(function (a0) {
                            if (!Array.isArray(a0.pawns)) a0.pawns = [];
                            if (!Array.isArray(a0.drillPawns)) a0.drillPawns = [];
                            if (!Array.isArray(a0.curingPawns)) a0.curingPawns = [];
                            a0.pawns.forEach(function (p0) {
                                if (!Array.isArray(p0.treasures)) p0.treasures = [];
                            });
                        });
                        var saData = { list: mockPlayerArmys, canGotoCount: 2 };
                        return Promise.resolve({ ecode: 0, err: '', data: saData });
                    }
                    if (r === 'game/HD_OccupyCell' || r === 'game/HD_MoveCellArmy') {
                        return Promise.resolve({ ecode: 0, err: '', data: {} });
                    }
                    if (r === 'game/HD_UpAreaBuild' && payload && payload.uid) {
                        var upIdx = payload.index || MOCK_MAIN_CITY_IDX;
                        var newLv = 2;
                        for (var bi = 0; bi < mockCityBuilds.length; bi++) {
                            if (mockCityBuilds[bi].uid === payload.uid) {
                                mockCityBuilds[bi].lv = (mockCityBuilds[bi].lv || 1) + 1;
                                newLv = mockCityBuilds[bi].lv;
                                break;
                            }
                        }
                        setTimeout(function () {
                            try {
                                var ghU = getGameHpr();
                                var areaU = ghU && ghU.world && ghU.world.areaCenter && ghU.world.areaCenter.getArea(upIdx);
                                if (areaU && typeof areaU.buildUp === 'function') areaU.buildUp(payload.uid, newLv);
                                if (ghU && ghU.player && Array.isArray(ghU.player.builds)) {
                                    ghU.player.builds.forEach(function (pb) { if (pb.uid === payload.uid) pb.lv = newLv; });
                                }
                            } catch (eU) {}
                        }, 50);
                        return Promise.resolve({ ecode: 0, err: '', data: { output: null, queues: [] } });
                    }
                    if (r === 'game/HD_AddAreaBuild' && payload && payload.id) {
                        var addIdx = payload.index || MOCK_MAIN_CITY_IDX;
                        var nb = {
                            index: addIdx,
                            uid: 'b_' + payload.id + '_' + Date.now(),
                            point: { x: 1, y: 2 },
                            id: payload.id,
                            lv: 1
                        };
                        mockCityBuilds.push(nb);
                        setTimeout(function () {
                            try {
                                var ghA2 = getGameHpr();
                                var areaA = ghA2 && ghA2.world && ghA2.world.areaCenter && ghA2.world.areaCenter.getArea(addIdx);
                                if (areaA && typeof areaA.addBuild === 'function') areaA.addBuild(nb);
                            } catch (eA2) {}
                        }, 50);
                        return Promise.resolve({ ecode: 0, err: '', data: { build: nb, output: null, queues: [] } });
                    }
                    if (r === 'game/HD_DrillPawn' && payload && payload.id) {
                        var dIdx = payload.index || MOCK_MAIN_CITY_IDX;
                        var tgtArmy = null;
                        if (payload.armyUid) {
                            for (var ai = 0; ai < mockPlayerArmys.length; ai++) {
                                if (mockPlayerArmys[ai].uid === payload.armyUid) { tgtArmy = mockPlayerArmys[ai]; break; }
                            }
                        }
                        if (!tgtArmy) {
                            if (payload.armyUid || mockPlayerArmys.length === 0) {
                                tgtArmy = {
                                    index: dIdx,
                                    uid: payload.armyUid || ('army_' + (mockPlayerArmys.length + 1)),
                                    name: payload.armyName || ('Đội ' + (mockPlayerArmys.length + 1)),
                                    pawns: [],
                                    drillPawns: [],
                                    curingPawns: [],
                                    state: 0,
                                    enterDir: 0,
                                    owner: mockUser.uid
                                };
                                mockPlayerArmys.push(tgtArmy);
                            } else {
                                tgtArmy = mockPlayerArmys[0];
                            }
                        }
                        var np = {
                            index: dIdx,
                            uid: 'p_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
                            point: { x: 1 + (tgtArmy.pawns.length % 5), y: 1 + Math.floor(tgtArmy.pawns.length / 5) },
                            id: payload.id,
                            lv: 1,
                            skinId: 0,
                            curAnger: 0,
                            treasures: []
                        };
                        tgtArmy.pawns.push(np);
                        setTimeout(function () {
                            try {
                                var ghD = getGameHpr();
                                var areaD = ghD && ghD.world && ghD.world.areaCenter && ghD.world.areaCenter.getArea(dIdx);
                                if (areaD) {
                                    if (typeof areaD.getArmyByUid === 'function' && areaD.getArmyByUid(tgtArmy.uid)) {
                                        if (typeof areaD.updateArmy === 'function') areaD.updateArmy(tgtArmy);
                                    } else if (typeof areaD.addArmy === 'function') {
                                        areaD.addArmy(tgtArmy);
                                    }
                                }
                            } catch (eD) {}
                        }, 50);
                        return Promise.resolve({ ecode: 0, err: '', data: { output: null, queues: {}, army: tgtArmy, upRecruitPawnCount: 0 } });
                    }
                    if (r === 'lobby/HD_BuyPawnSkin' && payload && payload.id) {
                        return Promise.resolve({
                            ecode: 0,
                            err: '',
                            data: { skinItemList: mockUser.skinItemList, gold: mockUser.gold, ingot: mockUser.ingot }
                        });
                    }

                    // Auto-populate default proto S2C fields, preserving mockUser currency
                    var defaultData = {};
                    try {
                        var msgKey = r.replace(/\//g, '_').toUpperCase() + '_S2C';
                        if (window.proto && window.proto[msgKey] && typeof window.proto[msgKey].create === 'function') {
                            defaultData = window.proto[msgKey].create({});
                            defaultData = sanitizeProtoData(defaultData);
                            if ('gold' in defaultData) defaultData.gold = mockUser.gold;
                            if ('ingot' in defaultData) defaultData.ingot = mockUser.ingot;
                            if ('voucher' in defaultData) defaultData.voucher = mockUser.voucher;
                            if ('warToken' in defaultData) defaultData.warToken = mockUser.warToken;
                        }
                    } catch (e) {}
                    return Promise.resolve({ ecode: 0, err: '', data: defaultData });
                };

                // Start UI button injection once scene is ready
                startOfflineButtonLoop();
            }
        } catch (e) {
            sendLog('ERR', String(e && e.stack ? e.stack : e));
        }
    }, 20);

    function findLoginComponent(node) {
        if (!node) return null;
        var comps = node._components || [];
        for (var i = 0; i < comps.length; i++) {
            var c = comps[i];
            var keys = listProtoMethods(c);
            for (var j = 0; j < keys.length; j++) {
                if (/login|guest|facebook|google/i.test(keys[j])) {
                    return { comp: c, keys: keys };
                }
            }
        }
        var children = node.children || [];
        for (var k = 0; k < children.length; k++) {
            var found = findLoginComponent(children[k]);
            if (found) return found;
        }
        return null;
    }

    var offlineLoginBusy = false;
    function triggerOfflineLogin() {
        if (offlineLoginBusy) return;
        offlineLoginBusy = true;
        var scene = cc.director && cc.director.getScene ? cc.director.getScene() : null;
        var info = findLoginComponent(scene);
        sendLog('OFFLINE_BTN_CLICK', 'scene=' + (scene && scene.name));

        try {
            if (typeof cc !== 'undefined' && cc.sys && cc.sys.localStorage) {
                cc.sys.localStorage.setItem('account_token', 'offline_token_100001');
            }
            if (typeof window.__require === 'function') {
                var jh = window.__require('JsbHelper');
                var helper = jh && (jh.jsbHelper || (jh.default && jh.default.jsbHelper) || jh);
                if (helper && typeof helper.getDeviceInfo === 'function') {
                    sendLog('MOCK_DEVINFO', 'Mocking jsbHelper.getDeviceInfo');
                    helper.getDeviceInfo = function () {
                        return Promise.resolve({ appsflyer_id: 'offline', adid: 'offline', userAgent: 'Android' });
                    };
                }
            }
        } catch (e) {}

        if (info && info.comp && typeof info.comp.login === 'function') {
            var c = info.comp;
            sendLog('LOGIN_INVOKE', 'Calling c.connect() then c.login()');
            Promise.resolve(typeof c.connect === 'function' ? c.connect() : true).then(function () {
                return c.login();
            }).then(function () {
                window.__JWM_LOGGED_IN__ = true;
                try {
                    var sc = cc.director.getScene();
                    var cv = sc && sc.getComponentInChildren(cc.Canvas);
                    var b = cv && cv.node && cv.node.getChildByName('JWM_OFFLINE_BTN');
                    if (b) b.destroy();
                } catch (e) {}
            }).catch(function (err) {
                offlineLoginBusy = false;
                sendLog('ERR', 'login err=' + String(err && err.stack ? err.stack : err));
            });
            return;
        }
        sendLog('USER_FALLBACK', 'No login component found');
    }

    function findCompByMethodRegex(node, regex) {
        if (!node) return null;
        var comps = node._components || [];
        for (var i = 0; i < comps.length; i++) {
            var c = comps[i];
            var keys = listProtoMethods(c);
            for (var j = 0; j < keys.length; j++) {
                if (regex.test(keys[j])) {
                    return { comp: c, keys: keys, nodeName: node.name };
                }
            }
        }
        var children = node.children || [];
        for (var k = 0; k < children.length; k++) {
            var found = findCompByMethodRegex(children[k], regex);
            if (found) return found;
        }
        return null;
    }

    function sanitizeProtoData(obj, depth) {
        if (!obj || typeof obj !== 'object' || depth > 4) return obj;
        try {
            var keys = Object.keys(obj);
            for (var i = 0; i < keys.length; i++) {
                var k = keys[i];
                if (k.charAt(0) === '_') continue;
                var v = obj[k];
                if (v === undefined || v === null) continue;
                if (typeof v === 'object' && !Array.isArray(v) && v.constructor && v.constructor !== Object && typeof v.constructor.create !== 'function') {
                    continue;
                }
                if (typeof v === 'object' && !Array.isArray(v)) sanitizeProtoData(v, (depth || 0) + 1);
            }
        } catch (e) {}
        return obj;
    }

    function hookWindGotoOnce(cNode) {
        if (window.__JWM_GOTO_HOOKED__ || !cNode) return;
        var windN = cNode.getChildByName('Wind');
        if (!windN || !windN._components) return;
        windN._components.forEach(function (cp) {
            var ms = listProtoMethods(cp);
            if (ms.indexOf('onGotoWind') < 0) return;
            window.__JWM_GOTO_HOOKED__ = true;
            try {
                var LobbyCls = cc.js && cc.js.getClassByName && cc.js.getClassByName('LobbyWindCtrl');
                if (LobbyCls && LobbyCls.prototype && typeof LobbyCls.prototype.updateModeInfo === 'function' && !LobbyCls.prototype.__jwmMode) {
                    LobbyCls.prototype.__jwmMode = true;
                    var origMode = LobbyCls.prototype.updateModeInfo;
                    LobbyCls.prototype.updateModeInfo = function () {
                        try { return origMode.apply(this, arguments); }
                        catch (err) { sendLog('MODEINFO_ERR', String(err && err.message ? err.message : err)); }
                    };
                }
            } catch (eL) {}
            sendLog('WIND_KEYS', JSON.stringify(ms));
            ['onGotoWind', 'goto', 'show', 'ready', 'load', 'preloadWind', 'showPnl', 'showWind'].forEach(function (fn) {
                if (typeof cp[fn] === 'function') sendLog('WIND_FN_' + fn, cp[fn].toString().slice(0, 3500));
            });
            try {
                var mwMs = listProtoMethods(cp);
                sendLog('MW_KEYS', JSON.stringify(mwMs));
                mwMs.forEach(function (m) {
                    if (typeof cp[m] === 'function' && /occupy|select|march|attack|army|cell/i.test(m)) {
                        sendLog('MW_FN_' + m, cp[m].toString().slice(0, 2500));
                    }
                });
            } catch (eMW) {}
            try {
                var saMod = window.__require && window.__require('SelectArmyPnl');
                var saCls = saMod && (saMod.default || saMod);
                if (saCls && saCls.prototype) sendLog('SA_METHODS', JSON.stringify(listProtoMethods(saCls.prototype)));
            } catch (eSA) {}
            try {
                var gh0 = getGameHpr();
                if (gh0) {
                    listProtoMethods(gh0).forEach(function (gm) {
                        if (typeof gh0[gm] === 'function' && gh0[gm].toString().indexOf('HD_GetSelectArmys') !== -1) {
                            sendLog('GH_SELECTARMY', gm + '=' + gh0[gm].toString().slice(0, 2500));
                        }
                    });
                }
            } catch (eGS) {}
            if (cp.ctrlMgr) {
                sendLog('CTRL_KEYS', JSON.stringify(listProtoMethods(cp.ctrlMgr)));
                ['goto', 'show', 'ready', 'load', 'putWind', 'preload', 'showPnl'].forEach(function (fn) {
                    if (typeof cp.ctrlMgr[fn] === 'function') sendLog('CTRL_FN_' + fn, cp.ctrlMgr[fn].toString().slice(0, 4000));
                });
                if (typeof cp.ctrlMgr.goto === 'function' && !cp.ctrlMgr.__jwmGotoWrapped) {
                    var origGoto = cp.ctrlMgr.goto;
                    cp.ctrlMgr.__jwmGotoWrapped = true;
                    cp.ctrlMgr.goto = function () {
                        var args = [];
                        for (var i = 0; i < arguments.length; i++) {
                            var a = arguments[i];
                            try {
                                args.push(typeof a === 'object' ? (a && (a.key || a.name || (a.constructor && a.constructor.name))) : String(a));
                            } catch (e2) { args.push('?'); }
                        }
                        sendLog('GOTO_CALL', args.join('|'));
                        try { hookViewHelper(); } catch (eVH) {}
                        try { hardenUser(getGameHpr()); } catch (eH) {}
                        try {
                            var ret = origGoto.apply(this, arguments);
                            if (ret && typeof ret.then === 'function') {
                                return ret.catch(function (err) {
                                    sendLog('GOTO_REJ', String(err && err.stack ? err.stack : err));
                                    throw err;
                                });
                            }
                            return ret;
                        } catch (err) {
                            sendLog('GOTO_ERR', String(err && err.stack ? err.stack : err));
                            throw err;
                        }
                    };
                }
            }
            if (typeof cp.onGotoWind === 'function' && !cp.__jwmOGW) {
                var origOGW = cp.onGotoWind;
                cp.__jwmOGW = true;
                cp.onGotoWind = function () {
                    var a0 = arguments[0];
                    sendLog('OGW_CALL', 'n=' + arguments.length + ' a0=' + (a0 && (a0.key || a0.name || typeof a0)));
                    try {
                        var ret = origOGW.apply(this, arguments);
                        if (ret && typeof ret.then === 'function') {
                            return ret.catch(function (err) {
                                sendLog('OGW_REJ', String(err && err.stack ? err.stack : err));
                                throw err;
                            });
                        }
                        return ret;
                    } catch (err) {
                        sendLog('OGW_ERR', String(err && err.stack ? err.stack : err));
                        throw err;
                    }
                };
            }
        });
    }

    function hookEnterWorldFlag() {
        var gh = getGameHpr();
        if (!gh || window.__JWM_IEW_HOOKED__) return;
        window.__JWM_IEW_HOOKED__ = true;
        sendLog('GH_WORLD_KEYS', listProtoMethods(gh).filter(function (k) {
            return /enter|world|wind|map|pnl|goto|curr/i.test(k);
        }).join(','));
        try {
            var protoGh = Object.getPrototypeOf(gh);
            var d = Object.getOwnPropertyDescriptor(gh, 'isEnterWorld') || Object.getOwnPropertyDescriptor(protoGh, 'isEnterWorld');
            sendLog('IEW_DESC', 'val=' + gh.isEnterWorld + ' desc=' + !!(d) + ' get=' + !!(d && d.get) + ' set=' + !!(d && d.set));
            if (d && d.get) sendLog('IEW_GET', d.get.toString().slice(0, 2000));
        } catch (e) {}
    }

    function dumpMainWindOnce(cNode) {
        if (window.__JWM_MW_DUMPED__ || !cNode) return;
        var windN = cNode.getChildByName('Wind');
        var mw = windN && windN.getChildByName('MainWind');
        if (!mw) return;
        var mwc = mw.getComponent('MainWindCtrl');
        if (!mwc) return;
        window.__JWM_MW_DUMPED__ = true;
        ['onCreate', 'onReady', 'onEnter', 'showMap', 'preloadWorldMap', 'updateMap'].forEach(function (fn) {
            if (typeof mwc[fn] === 'function') sendLog('MW_' + fn.toUpperCase(), mwc[fn].toString().slice(0, 4000));
        });
    }

    function startOfflineButtonLoop() {
        setInterval(function () {
            try {
                if (typeof cc === 'undefined' || !cc.director) return;
                var scene = cc.director.getScene();
                if (!scene) return;
                var canvas = scene.getComponentInChildren(cc.Canvas);
                if (!canvas || !canvas.node) return;
                var cNode = canvas.node;
                hookWindGotoOnce(cNode);
                hookEnterWorldFlag();
                dumpMainWindOnce(cNode);
                try { hardenUser(getGameHpr()); } catch (eH) {}

                if (window.__JWM_LOGGED_IN__) {
                    var old = cNode.getChildByName('JWM_OFFLINE_BTN');
                    if (old) old.destroy();

                    if (!window.__JWM_LOBBY_INSPECTED__) {
                        var lc = findCompByMethodRegex(cNode, /refreshRoom|updateRoom|onClickEnter|enterBattle|selectRoom/i);
                        if (lc && lc.comp) {
                            window.__JWM_LOBBY_INSPECTED__ = true;
                            window.__JWM_LOBBY_COMP__ = lc.comp;
                            sendLog('LOBBY_COMP', 'node=' + lc.nodeName + ' keys=' + JSON.stringify(lc.keys));
                            lc.keys.forEach(function (fn) {
                                if (/room|battle|enter|state/i.test(fn) && typeof lc.comp[fn] === 'function') {
                                    sendLog('LOBBY_SRC', fn + '=' + lc.comp[fn].toString().slice(0, 1200));
                                }
                            });
                            if (lc.comp.model && typeof lc.comp.model.enterGame === 'function') {
                                sendLog('LOBBY_MODEL_ENTERGAME', lc.comp.model.enterGame.toString().slice(0, 4000));
                            }
                            if (lc.comp.model && typeof lc.comp.model.loadGame === 'function') {
                                sendLog('LOBBY_MODEL_LOADGAME', lc.comp.model.loadGame.toString().slice(0, 4000));
                            }
                            if (!window.__JWM_AUTO_MAP__) {
                                window.__JWM_AUTO_MAP__ = true;
                                setTimeout(function () {
                                    try {
                                        var c = window.__JWM_LOBBY_COMP__;
                                        var ghA = getGameHpr();
                                        if (ghA && ghA.isEnterWorld) return;
                                        if (c && c.model && typeof c.enterGame === 'function') {
                                            c.model.allotPlaySid = 1;
                                            sendLog('AUTO_MAP', 'Calling LobbyWind.enterGame()');
                                            c.enterGame();
                                            setTimeout(function () {
                                                try {
                                                    var ghS = getGameHpr();
                                                    var sc = cc.director.getScene();
                                                    var cv = sc && sc.getChildByName('Canvas');
                                                    var viewN = cv && cv.getChildByName('View');
                                                    var bits = viewN ? viewN.children.map(function (x) { return x.name + ':' + x.active; }).join(',') : 'none';
                                                    sendLog('MAP_SNAP', 'isEnterWorld=' + (ghS && ghS.isEnterWorld) + ' view=' + bits);
                                                    try {
                                                        var wS = ghS && ghS.world;
                                                        if (wS) sendLog('WORLD_STATE', JSON.stringify({
                                                            isGameOver: typeof wS.isGameOver === 'function' ? wS.isGameOver() : 'no_fn',
                                                            gameOverInfo: wS.gameOverInfo,
                                                            winCondType: wS.winCondType,
                                                            winCondValue: wS.winCondValue,
                                                            winCondMaxDay: wS.winCondMaxDay,
                                                            winCondCloseDay: wS.winCondCloseDay,
                                                            showGameOverByCaptureState: wS.showGameOverByCaptureState,
                                                            runTime: wS.runTime
                                                        }));
                                                        if (wS && typeof wS.processChunkData === 'function') {
                                                            sendLog('WORLD_PROCESS_CHUNK', wS.processChunkData.toString().slice(0, 3500));
                                                        }
                                                        try {
                                                            var phMod = window.__require && window.__require('ProtoHelper');
                                                            var ph = phMod && (phMod.protoHelper || (phMod.default && phMod.default.protoHelper) || phMod.default || phMod);
                                                            if (ph && typeof ph.uncompressPlayerCellsBytes === 'function') {
                                                                sendLog('PROTO_UNCOMPRESS', ph.uncompressPlayerCellsBytes.toString().slice(0, 3500));
                                                            }
                                                            if (window.assetsMgr && typeof window.assetsMgr.getJson === 'function') {
                                                                var cj = window.assetsMgr.getJson('city');
                                                                if (cj && cj.datas) sendLog('CITY_JSON', JSON.stringify(cj.datas.slice(0, 15)));
                                                                var bj = window.assetsMgr.getJson('build');
                                                                if (bj && bj.datas) {
                                                                    for (var bi = 0; bi < bj.datas.length; bi += 12) {
                                                                        sendLog('BUILD_JSON_' + bi, JSON.stringify(bj.datas.slice(bi, bi + 12)));
                                                                    }
                                                                }
                                                            }
                                                            if (wS && typeof wS.getMapCellByPoint === 'function') {
                                                                var ltCounts = {};
                                                                var flat2x2 = null;
                                                                for (var sx = 285; sx <= 315; sx++) {
                                                                    for (var sy = 285; sy <= 315; sy++) {
                                                                        var sc0 = wS.getMapCellByPoint({ x: sx, y: sy });
                                                                        if (sc0) ltCounts[sc0.landType] = (ltCounts[sc0.landType] || 0) + 1;
                                                                        if (!flat2x2 && sc0 && (sc0.landType === 3 || sc0.landType === 4) && !sc0.icon && sc0.cityId === 0) {
                                                                            var c1 = wS.getMapCellByPoint({ x: sx + 1, y: sy });
                                                                            var c2 = wS.getMapCellByPoint({ x: sx, y: sy + 1 });
                                                                            var c3 = wS.getMapCellByPoint({ x: sx + 1, y: sy + 1 });
                                                                            if (c1 && (c1.landType === 3 || c1.landType === 4) && !c1.icon && c1.cityId === 0 &&
                                                                                c2 && (c2.landType === 3 || c2.landType === 4) && !c2.icon && c2.cityId === 0 &&
                                                                                c3 && (c3.landType === 3 || c3.landType === 4) && !c3.icon && c3.cityId === 0) {
                                                                                flat2x2 = { x: sx, y: sy, idx: sc0.index, lt: sc0.landType };
                                                                            }
                                                                        }
                                                                    }
                                                                }
                                                                sendLog('LAND_SCAN', JSON.stringify({ ltCounts: ltCounts, flat2x2: flat2x2 }));
                                                            }
                                                        } catch (ePH) {}
                                                        var ciN = cc.find('Canvas/Wind/MainWind/root/cell_info');
                                                        if (ghS && ghS.player) {
                                                            if (typeof ghS.player.getAreaEnemyConf === 'function') sendLog('PL_ENEMY_CONF', ghS.player.getAreaEnemyConf.toString().slice(0, 2500));
                                                            if (typeof ghS.player.getSelectArmys === 'function') sendLog('PL_SELECT_ARMYS', ghS.player.getSelectArmys.toString().slice(0, 2500));
                                                        }
                                                        try {
                                                            var eb1 = window.assetsMgr && window.assetsMgr.getJson('equipBase');
                                                            var eb2 = window.assetsMgr && window.assetsMgr.getJson('equip');
                                                            sendLog('EQ_TEST', 'equipBase=' + !!(eb1 && eb1.datas) + ' equip=' + !!(eb2 && eb2.datas));
                                                            if (ghS && ghS.world && ghS.world.areaCenter && typeof ghS.world.areaCenter.reqAreaInfo === 'function') {
                                                                ghS.world.areaCenter.reqAreaInfo(MOCK_MAIN_CITY_IDX);
                                                            }
                                                        } catch (eEQ) {}
                                                        try {
                                                            var ac0 = ghS && ghS.world && ghS.world.areaCenter;
                                                            if (ac0 && typeof ac0.addArea === 'function' && !ac0.__jwmAddArea) {
                                                                ac0.__jwmAddArea = true;
                                                                var origAA = ac0.addArea;
                                                                ac0.addArea = function () {
                                                                    var ar = origAA.apply(this, arguments);
                                                                    try {
                                                                        if (ar && !window.__JWM_AREA_DUMPED__) {
                                                                            window.__JWM_AREA_DUMPED__ = true;
                                                                            listProtoMethods(ar).forEach(function (am) {
                                                                                if (typeof ar[am] === 'function' && /boss|flag|init/i.test(am)) {
                                                                                    sendLog('AREA_FN_' + am, ar[am].toString().slice(0, 2500));
                                                                                }
                                                                            });
                                                                        }
                                                                    } catch (eAD) {}
                                                                    return ar;
                                                                };
                                                            }
                                                        } catch (eAB) {}
                                                        if (wS && wS.chunkModel) {
                                                            var cms = listProtoMethods(wS.chunkModel);
                                                            sendLog('CHUNK_METHODS', JSON.stringify(cms));
                                                            cms.forEach(function (m) {
                                                                if (typeof wS.chunkModel[m] === 'function' && /init|parse|load|chunk|update|cell/i.test(m)) {
                                                                    sendLog('CHUNK_FN_' + m, wS.chunkModel[m].toString().slice(0, 2500));
                                                                }
                                                            });
                                                        }
                                                        try {
                                                            var mcCfg = window.__require && window.__require('MainConfig');
                                                            if (mcCfg) sendLog('CITY_MAIN_NID', String(mcCfg.CITY_MAIN_NID));
                                                        } catch (eMC) {}
                                                    } catch (eWS) {}
                                                    var goNode = viewN && viewN.getChildByName('GameOverPnl');
                                                    if (goNode && goNode.active && goNode._components) {
                                                        goNode._components.forEach(function (comp, idx) {
                                                            var cname = (comp && comp.constructor && comp.constructor.name) || ('comp_' + idx);
                                                            if (cname.indexOf('cc.') === 0 || cname === 'Widget' || cname === 'BlockInputEvents') return;
                                                            var ms = listProtoMethods(comp);
                                                            sendLog('GO_COMP', cname + ' methods=' + JSON.stringify(ms));
                                                            ['onCreate', 'onEnter', 'init', 'show', 'onReady', 'onEnable', 'updateView', 'refresh', 'initData'].forEach(function (fn) {
                                                                if (typeof comp[fn] === 'function') sendLog('GO_FN_' + fn, comp[fn].toString().slice(0, 3500));
                                                            });
                                                            try {
                                                                if (comp.data !== undefined) sendLog('GO_DATA', JSON.stringify(comp.data));
                                                            } catch (eD) {}
                                                        });
                                                    }
                                                } catch (eS) {}
                                            }, 8000);
                                        }
                                    } catch (eA) {
                                        sendLog('ERR', 'autoMap=' + String(eA && eA.stack ? eA.stack : eA));
                                    }
                                }, 3500);
                            }
                            var ghM = getGameHpr();
                            if (ghM && typeof ghM.initServerConfig === 'function') {
                                sendLog('GH_INIT_CFG', ghM.initServerConfig.toString().slice(0, 1400));
                            }
                            try {
                                var wm = lc.comp.model.getModel('world');
                                if (wm && typeof wm.doInit === 'function') {
                                    var wStr = wm.doInit.toString();
                                    sendLog('WORLD_DOINIT_0', wStr.slice(0, 1400));
                                    sendLog('WORLD_DOINIT_1', wStr.slice(1400, 3000));
                                    sendLog('WORLD_DOINIT_2', wStr.slice(3000, 4600));
                                    sendLog('WORLD_DOINIT_3', wStr.slice(4600, 7000));
                                    sendLog('WORLD_DOINIT_4', wStr.slice(7000, 10000));
                                }
                                if (wm) {
                                    if (typeof wm.initGameInfo === 'function') {
                                        sendLog('WORLD_INITGAMEINFO', wm.initGameInfo.toString().slice(0, 3500));
                                    }
                                    var wms = listProtoMethods(wm).filter(function (m) {
                                        return /over|win|season|end|check|status/i.test(m);
                                    });
                                    sendLog('WORLD_OVER_METHODS', JSON.stringify(wms));
                                    wms.forEach(function (m) {
                                        if (typeof wm[m] === 'function') sendLog('WORLD_FN_' + m, wm[m].toString().slice(0, 2000));
                                    });
                                }
                                if (ghM && ghM.player) {
                                    listProtoMethods(ghM.player).forEach(function (pm) {
                                        if (typeof ghM.player[pm] === 'function') {
                                            var ps = ghM.player[pm].toString();
                                            if (ps.indexOf('HD_UpAreaBuild') !== -1 || ps.indexOf('HD_DrillPawn') !== -1 || ps.indexOf('HD_AddAreaBuild') !== -1) {
                                                sendLog('PLAYER_RPC_' + pm, ps.slice(0, 3000));
                                            }
                                        }
                                    });
                                }
                                if (wm && wm.areaCenter) {
                                    if (typeof wm.areaCenter.addArea === 'function' && !wm.areaCenter.__jwmAddArea) {
                                        wm.areaCenter.__jwmAddArea = true;
                                        var origAA = wm.areaCenter.addArea;
                                        wm.areaCenter.addArea = function () {
                                            var ar = origAA.apply(this, arguments);
                                            try {
                                                if (ar && !window.__JWM_AREA_DUMPED__) {
                                                    window.__JWM_AREA_DUMPED__ = true;
                                                    listProtoMethods(ar).forEach(function (am) {
                                                        if (typeof ar[am] === 'function' && /boss|flag|init/i.test(am)) {
                                                            sendLog('AREA_FN_' + am, ar[am].toString().slice(0, 2500));
                                                        }
                                                    });
                                                }
                                            } catch (eAD) {}
                                            return ar;
                                        };
                                    }
                                    if (typeof wm.areaCenter.drillPawnToServer === 'function') {
                                        sendLog('AC_DRILL_SRC', wm.areaCenter.drillPawnToServer.toString().slice(0, 2500));
                                    }
                                    try {
                                        var bbMod = window.__require && window.__require('BuildBarracks');
                                        var bbCls = bbMod && (bbMod.default || bbMod);
                                        if (bbCls && bbCls.prototype) {
                                            listProtoMethods(bbCls.prototype).forEach(function (bm) {
                                                if (/pawn|unlock|add|roll|click/i.test(bm) && typeof bbCls.prototype[bm] === 'function') {
                                                    sendLog('BB_FN_' + bm, bbCls.prototype[bm].toString().slice(0, 2000));
                                                }
                                            });
                                        }
                                    } catch (eBB) {}
                                    listProtoMethods(wm.areaCenter).forEach(function (am) {
                                        if (typeof wm.areaCenter[am] === 'function') {
                                            var as = wm.areaCenter[am].toString();
                                            if (/HD_UpAreaBuild|HD_DrillPawn|HD_AddAreaBuild|OnUpdate/i.test(as)) {
                                                sendLog('AC_FN_' + am, as.slice(0, 3000));
                                            }
                                        }
                                    });
                                }
                            } catch (e) {}
                        }
                    }

                    // Show "Vào Map" button while in Lobby (and hide once in world)
                    var ghNow = getGameHpr();
                    if (ghNow && ghNow.isEnterWorld) {
                        var oldMapBtn = cNode.getChildByName('JWM_ENTER_MAP_BTN');
                        if (oldMapBtn) oldMapBtn.destroy();
                        return;
                    }
                    if (window.__JWM_LOBBY_COMP__ && !cNode.getChildByName('JWM_ENTER_MAP_BTN')) {
                        var mapGroup = 'ui';
                        try {
                            if (cNode.children && cNode.children.length > 0) {
                                mapGroup = cNode.children[cNode.children.length - 1].group;
                            }
                        } catch (e) {}
                        var mBtn = new cc.Node('JWM_ENTER_MAP_BTN');
                        mBtn.width = 280;
                        mBtn.height = 64;
                        mBtn.x = 0;
                        mBtn.y = -380;
                        mBtn.zIndex = 32767;
                        mBtn.group = mapGroup;
                        mBtn.parent = cNode;
                        mBtn.setSiblingIndex(cNode.childrenCount - 1);

                        var mg = mBtn.addComponent(cc.Graphics);
                        var drawMapBtn = function () {
                            if (!cc.isValid(mBtn) || !cc.isValid(mg)) return;
                            mg.clear();
                            mg.fillColor = cc.color(234, 88, 12, 255);
                            mg.strokeColor = cc.color(253, 186, 116, 255);
                            mg.lineWidth = 3;
                            mg.roundRect(-mBtn.width / 2, -mBtn.height / 2, mBtn.width, mBtn.height, 14);
                            mg.fill();
                            mg.stroke();
                        };
                        drawMapBtn();
                        setTimeout(drawMapBtn, 50);

                        var mLblNode = new cc.Node('Label');
                        mLblNode.group = mapGroup;
                        mLblNode.zIndex = 1;
                        mLblNode.parent = mBtn;
                        var mLbl = mLblNode.addComponent(cc.Label);
                        mLbl.string = 'Vào Map Offline';
                        mLbl.fontSize = 26;
                        mLbl.lineHeight = 32;
                        mLblNode.color = cc.color(255, 255, 255, 255);

                        mBtn.on(cc.Node.EventType.TOUCH_END, function () {
                            try {
                                var comp = window.__JWM_LOBBY_COMP__;
                                if (comp && comp.model) {
                                    comp.model.allotPlaySid = 1;
                                    if (typeof comp.enterGame === 'function') {
                                        sendLog('ENTER_MAP_CLICK', 'Calling LobbyWind.enterGame()');
                                        comp.enterGame();
                                        setTimeout(function () {
                                            try {
                                                var sc = cc.director.getScene();
                                                var cv = sc ? sc.getChildByName('Canvas') : null;
                                                var gh3 = getGameHpr();
                                                var windN = cv ? cv.getChildByName('Wind') : null;
                                                var viewN = cv ? cv.getChildByName('View') : null;
                                                sendLog('POST_MAP_STATE', 'scene=' + (sc && sc.name) + ' isEnterWorld=' + (gh3 && gh3.isEnterWorld) + ' windKids=' + (windN ? windN.children.map(function(x){return x.name;}).join(',') : 'none') + ' viewKids=' + (viewN ? viewN.children.map(function(x){return x.name;}).join(',') : 'none'));
                                                if (windN && windN._components) {
                                                    windN._components.forEach(function (cp) {
                                                        var ms = listProtoMethods(cp);
                                                        if (ms.indexOf('onGotoWind') >= 0 && cp.ctrlMgr) {
                                                            if (cp.ctrlMgr.show) sendLog('CTRL_SHOW', cp.ctrlMgr.show.toString().slice(0, 1500));
                                                            if (cp.ctrlMgr.ready) sendLog('CTRL_READY', cp.ctrlMgr.ready.toString().slice(0, 1500));
                                                            sendLog('CTRL_STATE', 'curr=' + (cp.ctrlMgr.currWind && cp.ctrlMgr.currWind.key) + ' next=' + (cp.ctrlMgr.nextWind && cp.ctrlMgr.nextWind.key) + ' lock=' + cp.ctrlMgr.isLockGoto);
                                                        }
                                                    });
                                                }
                                                var mw = windN ? windN.getChildByName('MainWind') : null;
                                                if (mw) {
                                                    var mwc = mw.getComponent('MainWindCtrl');
                                                    if (mwc && mwc.showMap) sendLog('MW_SHOWMAP', mwc.showMap.toString().slice(0, 1500));
                                                    if (mwc && mwc.onCreate) sendLog('MW_ONCREATE', mwc.onCreate.toString().slice(0, 1500));
                                                    if (mwc && mwc.onReady) sendLog('MW_ONREADY', mwc.onReady.toString().slice(0, 1500));
                                                }
                                            } catch (err) {
                                                sendLog('ERR', 'postMapState=' + err);
                                            }
                                        }, 5000);
                                    }
                                }
                            } catch (e) {
                                sendLog('ERR', 'enterGame click err=' + String(e && e.stack ? e.stack : e));
                            }
                        });
                    }
                    return;
                }

                if (cNode.getChildByName('JWM_OFFLINE_BTN')) return;

                var info = findLoginComponent(scene);
                if (info) {
                    sendLog('LOGIN_COMP', 'keys=' + JSON.stringify(info.keys));
                    try {
                        var lc = info.comp;
                        if (typeof lc.login === 'function') sendLog('SRC_LOGIN', lc.login.toString().slice(0, 1400));
                        if (typeof lc.loadLobby === 'function') sendLog('SRC_LOADLOBBY', lc.loadLobby.toString().slice(0, 800));
                        if (lc.model && typeof lc.model.tryLogin === 'function') sendLog('SRC_M_TRYLOGIN', lc.model.tryLogin.toString().slice(0, 1400));
                        if (lc.model && typeof lc.model.enterGame === 'function') sendLog('SRC_M_ENTERGAME', lc.model.enterGame.toString().slice(0, 1400));
                    } catch (e) {}
                }

                // Match UI camera group if available
                var targetGroup = cNode.group;
                try {
                    var cams = cc.Camera.cameras || [];
                    for (var ci = 0; ci < cams.length; ci++) {
                        if (cams[ci] && cams[ci].node && cams[ci].node.name && /ui/i.test(cams[ci].node.name)) {
                            targetGroup = cams[ci].node.group;
                            break;
                        }
                    }
                    if (cNode.children && cNode.children.length > 0) {
                        targetGroup = cNode.children[cNode.children.length - 1].group;
                    }
                } catch (e) {}

                var btn = new cc.Node('JWM_OFFLINE_BTN');
                btn.width = 360;
                btn.height = 72;
                btn.x = 0;
                btn.y = -485;
                btn.zIndex = 32767;
                btn.group = targetGroup;
                btn.parent = cNode;
                btn.setSiblingIndex(cNode.childrenCount - 1);

                var g = btn.addComponent(cc.Graphics);
                var drawBtn = function () {
                    if (!cc.isValid(btn) || !cc.isValid(g)) return;
                    g.clear();
                    g.fillColor = cc.color(22, 163, 74, 255);
                    g.strokeColor = cc.color(134, 239, 172, 255);
                    g.lineWidth = 3;
                    g.roundRect(-btn.width / 2, -btn.height / 2, btn.width, btn.height, 14);
                    g.fill();
                    g.stroke();
                };
                drawBtn();
                setTimeout(drawBtn, 50);

                var lblNode = new cc.Node('Label');
                lblNode.group = targetGroup;
                lblNode.zIndex = 1;
                lblNode.parent = btn;
                var lbl = lblNode.addComponent(cc.Label);
                lbl.string = 'Vào Game Offline';
                lbl.fontSize = 28;
                lbl.lineHeight = 34;
                lblNode.color = cc.color(255, 255, 255, 255);

                btn.on(cc.Node.EventType.TOUCH_END, function () {
                    triggerOfflineLogin();
                });

                sendLog('UI_BTN', 'Injected JWM_OFFLINE_BTN on scene=' + scene.name + ' group=' + targetGroup);
            } catch (e) {}
        }, 500);
    }
})();
