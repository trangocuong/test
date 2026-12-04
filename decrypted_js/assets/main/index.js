window.__require = function e(t, n, o) {
function r(a, l) {
if (!n[a]) {
if (!t[a]) {
var c = a.split("/");
c = c[c.length - 1];
if (!t[c]) {
var s = "function" == typeof __require && __require;
if (!l && s) return s(c, !0);
if (i) return i(c, !0);
throw new Error("Cannot find module '" + a + "'");
}
a = c;
}
var u = n[a] = {
exports: {}
};
t[a][0].call(u.exports, function(e) {
return r(t[a][1][e] || e);
}, u, u.exports, e, t, n, o);
}
return n[a].exports;
}
for (var i = "function" == typeof __require && __require, a = 0; a < o.length; a++) r(o[a]);
return r;
}({
Start: [ function(e, t, n) {
"use strict";
cc._RF.push(t, "003a8vdWWRCFpeVpn51vGdR", "Start");
var o, r = this && this.__extends || (o = function(e, t) {
return (o = Object.setPrototypeOf || {
__proto__: []
} instanceof Array && function(e, t) {
e.__proto__ = t;
} || function(e, t) {
for (var n in t) Object.prototype.hasOwnProperty.call(t, n) && (e[n] = t[n]);
})(e, t);
}, function(e, t) {
o(e, t);
function n() {
this.constructor = e;
}
e.prototype = null === t ? Object.create(t) : (n.prototype = t.prototype, new n());
}), i = this && this.__decorate || function(e, t, n, o) {
var r, i = arguments.length, a = i < 3 ? t : null === o ? o = Object.getOwnPropertyDescriptor(t, n) : o;
if ("object" == typeof Reflect && "function" == typeof Reflect.decorate) a = Reflect.decorate(e, t, n, o); else for (var l = e.length - 1; l >= 0; l--) (r = e[l]) && (a = (i < 3 ? r(a) : i > 3 ? r(t, n, a) : r(t, n)) || a);
return i > 3 && a && Object.defineProperty(t, n, a), a;
}, a = this && this.__awaiter || function(e, t, n, o) {
return new (n || (n = Promise))(function(r, i) {
function a(e) {
try {
c(o.next(e));
} catch (e) {
i(e);
}
}
function l(e) {
try {
c(o.throw(e));
} catch (e) {
i(e);
}
}
function c(e) {
e.done ? r(e.value) : (t = e.value, t instanceof n ? t : new n(function(e) {
e(t);
})).then(a, l);
var t;
}
c((o = o.apply(e, t || [])).next());
});
}, l = this && this.__generator || function(e, t) {
var n, o, r, i, a = {
label: 0,
sent: function() {
if (1 & r[0]) throw r[1];
return r[1];
},
trys: [],
ops: []
};
return i = {
next: l(0),
throw: l(1),
return: l(2)
}, "function" == typeof Symbol && (i[Symbol.iterator] = function() {
return this;
}), i;
function l(e) {
return function(t) {
return c([ e, t ]);
};
}
function c(i) {
if (n) throw new TypeError("Generator is already executing.");
for (;a; ) try {
if (n = 1, o && (r = 2 & i[0] ? o.return : i[0] ? o.throw || ((r = o.return) && r.call(o), 
0) : o.next) && !(r = r.call(o, i[1])).done) return r;
(o = 0, r) && (i = [ 2 & i[0], r.value ]);
switch (i[0]) {
case 0:
case 1:
r = i;
break;

case 4:
a.label++;
return {
value: i[1],
done: !1
};

case 5:
a.label++;
o = i[1];
i = [ 0 ];
continue;

case 7:
i = a.ops.pop();
a.trys.pop();
continue;

default:
if (!(r = a.trys, r = r.length > 0 && r[r.length - 1]) && (6 === i[0] || 2 === i[0])) {
a = 0;
continue;
}
if (3 === i[0] && (!r || i[1] > r[0] && i[1] < r[3])) {
a.label = i[1];
break;
}
if (6 === i[0] && a.label < r[1]) {
a.label = r[1];
r = i;
break;
}
if (r && a.label < r[2]) {
a.label = r[2];
a.ops.push(i);
break;
}
r[2] && a.ops.pop();
a.trys.pop();
continue;
}
i = t.call(e, a);
} catch (e) {
i = [ 6, e ];
o = 0;
} finally {
n = r = 0;
}
if (5 & i[0]) throw i[1];
return {
value: i[0] ? i[1] : void 0,
done: !0
};
}
};
Object.defineProperty(n, "__esModule", {
value: !0
});
var c = e("./version"), s = cc._decorator, u = s.ccclass, p = (s.property, function(e) {
r(t, e);
function t() {
return null !== e && e.apply(this, arguments) || this;
}
t.prototype.onLoad = function() {
cc.macro.ENABLE_MULTI_TOUCH = !0;
cc.debug.setDisplayStats(!1);
cc.dynamicAtlasManager.enabled = !1;
cc.macro.SUPPORT_TEXTURE_FORMATS = [ ".png", ".jpg", ".jpeg", ".pkm", ".pvr", ".webp", ".bmp" ];
cc.sys.isBrowser && !cc.sys.isMobile && (cc.assetManager.downloader.maxConcurrency = 30);
};
t.prototype.start = function() {
this.load();
};
t.prototype.load = function() {
return a(this, void 0, void 0, function() {
var e, t, n, o, r, i;
return l(this, function(a) {
switch (a.label) {
case 0:
e = this.node.getChildByName("Logo");
t = "inland" === c.default.getAppType();
e.getChildByName("game_tip").active = t;
e.getChildByName("age_tip").active = t;
e.getChildByName("cocos").active = !t;
n = Date.now();
return [ 4, Promise.all([ this.loadBundleByName("app"), this.loadBundleByName("manifest") ]) ];

case 1:
a.sent();
o = localStorage.getItem("slg_sfx_volume");
if ((r = null !== o ? Number(o) : 1) > 0) {
(i = this.getComponent(cc.AudioSource)).volume = r;
i.play();
}
return [ 4, this.showLogo(e, n) ];

case 2:
a.sent();
cc.director.loadScene("app");
return [ 2 ];
}
});
});
};
t.prototype.showLogo = function(e, t) {
return a(this, void 0, void 0, function() {
return l(this, function() {
return [ 2, new Promise(function(n) {
var o = Math.max(1.4 - .001 * (Date.now() - t), 0);
cc.tween(e).delay(o).to(.4, {
opacity: 0
}).call(n).start();
}) ];
});
});
};
t.prototype.loadBundleByName = function(e) {
return a(this, void 0, void 0, function() {
return l(this, function(t) {
switch (t.label) {
case 0:
return [ 4, this.loadBundle(e) ];

case 1:
return t.sent() ? [ 2 ] : [ 4, new Promise(function(e) {
return setTimeout(e, 100);
}) ];

case 2:
t.sent();
return [ 3, 0 ];

case 3:
return [ 2 ];
}
});
});
};
t.prototype.loadBundle = function(e) {
return a(this, void 0, void 0, function() {
return l(this, function() {
return [ 2, new Promise(function(t) {
cc.assetManager.loadBundle(e, function(n) {
n && console.error("loadBundleError: ", e, n);
t(!n);
});
}) ];
});
});
};
return i([ u ], t);
}(cc.Component));
n.default = p;
cc._RF.pop();
}, {
"./version": "version"
} ],
version: [ function(e, t, n) {
"use strict";
cc._RF.push(t, "1f093OGN9BAZJA4qPbRVw1n", "version");
var o = this && this.__read || function(e, t) {
var n = "function" == typeof Symbol && e[Symbol.iterator];
if (!n) return e;
var o, r, i = n.call(e), a = [];
try {
for (;(void 0 === t || t-- > 0) && !(o = i.next()).done; ) a.push(o.value);
} catch (e) {
r = {
error: e
};
} finally {
try {
o && !o.done && (n = i.return) && n.call(i);
} finally {
if (r) throw r.error;
}
}
return a;
}, r = this && this.__values || function(e) {
var t = "function" == typeof Symbol && Symbol.iterator, n = t && e[t], o = 0;
if (n) return n.call(e);
if (e && "number" == typeof e.length) return {
next: function() {
e && o >= e.length && (e = void 0);
return {
value: e && e[o++],
done: !e
};
}
};
throw new TypeError(t ? "Object is not iterable." : "Symbol.iterator is not defined.");
};
Object.defineProperty(n, "__esModule", {
value: !0
});
var i = "slg", a = "global", l = {
globalTest: "nine-test.twomiles.cn",
inlandTest: "nine-test-cn.twomiles.cn",
cn: "nine-cn.twomiles.cn",
hk: "nine-hk.twomiles.cn",
us: "nine-us.twomiles.cn"
}, c = {
cn: {
packageUrl: "https://jwm-inland-file.twomiles.cn/hotUpdate/file/",
manifestUrl: "https://jwm-inland-file.twomiles.cn/hotUpdate/",
downloadUrl: {
ios: "https://apps.apple.com/app/id6799856244",
android: "https://tap.cn/FBSJ2byy"
},
reviewUrl: {
ios: "https://apps.apple.com/app/id6799856244?action=write-review",
android: "https://tap.cn/FBSJ2byy"
}
},
hk: {
packageUrl: "https://jwm-global-file.twomiles.cn/hotUpdate/file/",
manifestUrl: "https://jwm-global-file.twomiles.cn/hotUpdate/",
downloadUrl: {
ios: "https://apps.apple.com/app/id6446716937",
android: "https://play.google.com/store/apps/details?id=twgame.global.acers"
},
reviewUrl: {
ios: "https://apps.apple.com/app/id6446716937?action=write-review",
android: "https://play.google.com/store/apps/details?id=twgame.global.acers"
}
},
us: {
packageUrl: "https://jwm-global-file.twomiles.cn/hotUpdate/file/",
manifestUrl: "https://jwm-global-file.twomiles.cn/hotUpdate/",
downloadUrl: {
ios: "https://apps.apple.com/app/id6446716937",
android: "https://play.google.com/store/apps/details?id=twgame.global.acers"
},
reviewUrl: {
ios: "https://apps.apple.com/app/id6446716937?action=write-review",
android: "https://play.google.com/store/apps/details?id=twgame.global.acers"
}
}
}, s = "", u = "", p = "";
function f() {
var e;
if (u) return u;
cc.sys.isBrowser && (null === (e = null === location || void 0 === location ? void 0 : location.search) || void 0 === e || e.replace("?", "").split("&").forEach(function(e) {
var t = o(e.split("="), 2), n = t[0], r = t[1];
"p" === n && (u = r.startsWith("g") ? "global" : "inland");
}));
u || (u = a);
return u;
}
function d() {
return "__" + i + "_server_area__";
}
function h() {
return "__" + i + "_lang__";
}
function g() {
return "inland" === f() ? [ "cn" ] : [ "hk" ];
}
function m() {
var e, t;
if (p) return p;
if ("inland" === f()) return p = "cn";
if (!(p = localStorage.getItem(d()) || "")) {
var n = cc.sys.languageCode;
try {
for (var o = r([ {
area: "hk",
codeList: [ "zh-tw", "zh_tw", "zh", "zh-sg", "zh_sg", "zh-hant", "zh-mo", "zh_cn_#hant", "zh_hant", "zh_mo", "zh_hk", "zh-hk", "ja", "ko", "en-PH", "tl-PH", "id", "th", "ms", "vi" ]
}, {
area: "us",
codeList: [ "en-US", "en-CA", "fr-CA" ]
} ]), i = o.next(); !i.done; i = o.next()) {
var a = i.value;
if (a.codeList.some(function(e) {
return n.startsWith(e);
})) {
p = a.area;
break;
}
}
} catch (t) {
e = {
error: t
};
} finally {
try {
i && !i.done && (t = o.return) && t.call(o);
} finally {
if (e) throw e.error;
}
}
p = p || "hk";
}
var l = g();
-1 === l.indexOf(p) && (p = l[0]);
localStorage.setItem(d(), p);
return p;
}
function v() {
var e, t;
if ("inland" === f()) return "cn";
var n = [ {
localize: "hk",
codeList: [ "zh-hant", "zh-mo", "zh_cn_#hant", "zh_hant", "zh_mo", "zh_hk", "zh-hk" ]
}, {
localize: "tw",
codeList: [ "zh-tw", "zh_tw" ]
}, {
localize: "cn",
codeList: [ "zh", "zh-cn", "zh-sg", "zh_sg" ]
}, {
localize: "jp",
codeList: [ "ja" ]
}, {
localize: "kr",
codeList: [ "ko" ]
}, {
localize: "idl",
codeList: [ "id" ]
}, {
localize: "th",
codeList: [ "th" ]
}, {
localize: "vi",
codeList: [ "vi" ]
}, {
localize: "ms",
codeList: [ "ms" ]
}, {
localize: "my",
codeList: [ "my" ]
}, {
localize: "hi",
codeList: [ "hi" ]
}, {
localize: "km",
codeList: [ "km" ]
}, {
localize: "lo",
codeList: [ "lo" ]
}, {
localize: "ru",
codeList: [ "ru" ]
} ], o = localStorage.getItem(h()) || "";
if ("en" === o || n.some(function(e) {
return e.localize === o;
})) return o;
var i = cc.sys.languageCode.toLowerCase();
try {
for (var a = r(n), l = a.next(); !l.done; l = a.next()) {
var c = l.value;
if (c.codeList.some(function(e) {
return i.startsWith(e);
})) {
o = c.localize;
break;
}
}
} catch (t) {
e = {
error: t
};
} finally {
try {
l && !l.done && (t = a.return) && t.call(a);
} finally {
if (e) throw e.error;
}
}
return o || "en";
}
n.default = {
GAME_NAME_SPACE: i,
VERSION: "4.6.0",
getAppType: f,
getLocalLang: function() {
if (!s) {
s = v();
localStorage.setItem(h(), s);
}
return s;
},
getServerAreaList: g,
getServerArea: m,
setServerArea: function(e) {
if (p !== e && -1 !== g().indexOf(e)) {
p = e;
localStorage.setItem(d(), p);
}
},
getServerDomains: function() {
return l;
},
getAreaConfig: function() {
var e = c[m()];
if (!e) throw new Error("version.getAreaConfig: missing config for area " + m());
return e;
},
newThinkingAnalyticsAPI: function(e) {
var t = "global" === f(), n = null == e ? void 0 : e.appId;
n || (n = t ? "64cf813ae2ef43608f067452f0dfad7e" : "9b059a27ef9e47dda3825b2a9c5e7f15");
var o = new ThinkingAnalyticsAPI({
appId: n,
serverUrl: t ? "https://receiver-ta-global.twomiles.cn" : "https://receiver-ta.twomiles.cn",
autoTrack: {
appShow: !1,
appHide: !1,
appCrash: !0,
appInstall: !0
},
debugMode: (null == e ? void 0 : e.debugMode) || "none",
enableNative: !0,
enableLog: !1
});
o.init();
return o;
}
};
cc._RF.pop();
}, {} ]
}, {}, [ "Start", "version" ]);