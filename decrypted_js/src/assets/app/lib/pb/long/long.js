!function(t, i) {
"object" == typeof exports && "object" == typeof module ? module.exports = i() : "function" == typeof define && define.amd ? define([], i) : "object" == typeof exports ? exports.Long = i() : t.Long = i();
}("undefined" != typeof self ? self : this, function() {
return function(t) {
function i(h) {
if (n[h]) return n[h].exports;
var e = n[h] = {
i: h,
l: !1,
exports: {}
};
return t[h].call(e.exports, e, e.exports, i), e.l = !0, e.exports;
}
var n = {};
return i.m = t, i.c = n, i.d = function(t, n, h) {
i.o(t, n) || Object.defineProperty(t, n, {
configurable: !1,
enumerable: !0,
get: h
});
}, i.n = function(t) {
var n = t && t.__esModule ? function() {
return t.default;
} : function() {
return t;
};
return i.d(n, "a", n), n;
}, i.o = function(t, i) {
return Object.prototype.hasOwnProperty.call(t, i);
}, i.p = "", i(i.s = 0);
}([ function(t) {
function i(t, i, n) {
this.low = 0 | t, this.high = 0 | i, this.unsigned = !!n;
}
function n(t) {
return !0 === (t && t.__isLong__);
}
function h(t, i) {
var n, h, e;
return i ? (e = 0 <= (t >>>= 0) && t < 256) && (h = f[t]) ? h : (n = s(t, (0 | t) < 0 ? -1 : 0, !0), 
e && (f[t] = n), n) : (e = -128 <= (t |= 0) && t < 128) && (h = g[t]) ? h : (n = s(t, t < 0 ? -1 : 0, !1), 
e && (g[t] = n), n);
}
function e(t, i) {
if (isNaN(t)) return i ? m : v;
if (i) {
if (t < 0) return m;
if (t >= d) return E;
} else {
if (t <= -c) return q;
if (t + 1 >= c) return N;
}
return t < 0 ? e(-t, i).neg() : s(t % a | 0, t / a | 0, i);
}
function s(t, n, h) {
return new i(t, n, h);
}
function r(t, i, n) {
if (0 === t.length) throw Error("empty string");
if ("NaN" === t || "Infinity" === t || "+Infinity" === t || "-Infinity" === t) return v;
if ("number" == typeof i ? (n = i, i = !1) : i = !!i, (n = n || 10) < 2 || 36 < n) throw RangeError("radix");
var h;
if ((h = t.indexOf("-")) > 0) throw Error("interior hyphen");
if (0 === h) return r(t.substring(1), i, n).neg();
for (var s = e(l(n, 8)), o = v, u = 0; u < t.length; u += 8) {
var g = Math.min(8, t.length - u), f = parseInt(t.substring(u, u + g), n);
if (g < 8) {
var a = e(l(n, g));
o = o.mul(a).add(e(f));
} else o = (o = o.mul(s)).add(e(f));
}
return o.unsigned = i, o;
}
function o(t, i) {
return "number" == typeof t ? e(t, i) : "string" == typeof t ? r(t, i) : s(t.low, t.high, "boolean" == typeof i ? i : t.unsigned);
}
t.exports = i;
var u = null;
try {
u = new WebAssembly.Instance(new WebAssembly.Module(new Uint8Array([ 0, 97, 115, 109, 1, 0, 0, 0, 1, 13, 2, 96, 0, 1, 127, 96, 4, 127, 127, 127, 127, 1, 127, 3, 7, 6, 0, 1, 1, 1, 1, 1, 6, 6, 1, 127, 1, 65, 0, 11, 7, 50, 6, 3, 109, 117, 108, 0, 1, 5, 100, 105, 118, 95, 115, 0, 2, 5, 100, 105, 118, 95, 117, 0, 3, 5, 114, 101, 109, 95, 115, 0, 4, 5, 114, 101, 109, 95, 117, 0, 5, 8, 103, 101, 116, 95, 104, 105, 103, 104, 0, 0, 10, 191, 1, 6, 4, 0, 35, 0, 11, 36, 1, 1, 126, 32, 0, 173, 32, 1, 173, 66, 32, 134, 132, 32, 2, 173, 32, 3, 173, 66, 32, 134, 132, 126, 34, 4, 66, 32, 135, 167, 36, 0, 32, 4, 167, 11, 36, 1, 1, 126, 32, 0, 173, 32, 1, 173, 66, 32, 134, 132, 32, 2, 173, 32, 3, 173, 66, 32, 134, 132, 127, 34, 4, 66, 32, 135, 167, 36, 0, 32, 4, 167, 11, 36, 1, 1, 126, 32, 0, 173, 32, 1, 173, 66, 32, 134, 132, 32, 2, 173, 32, 3, 173, 66, 32, 134, 132, 128, 34, 4, 66, 32, 135, 167, 36, 0, 32, 4, 167, 11, 36, 1, 1, 126, 32, 0, 173, 32, 1, 173, 66, 32, 134, 132, 32, 2, 173, 32, 3, 173, 66, 32, 134, 132, 129, 34, 4, 66, 32, 135, 167, 36, 0, 32, 4, 167, 11, 36, 1, 1, 126, 32, 0, 173, 32, 1, 173, 66, 32, 134, 132, 32, 2, 173, 32, 3, 173, 66, 32, 134, 132, 130, 34, 4, 66, 32, 135, 167, 36, 0, 32, 4, 167, 11 ])), {}).exports;
} catch (t) {}
i.prototype.__isLong__, Object.defineProperty(i.prototype, "__isLong__", {
value: !0
}), i.isLong = n;
var g = {}, f = {};
i.fromInt = h, i.fromNumber = e, i.fromBits = s;
var l = Math.pow;
i.fromString = r, i.fromValue = o;
var a = 4294967296, d = a * a, c = d / 2, w = h(1 << 24), v = h(0);
i.ZERO = v;
var m = h(0, !0);
i.UZERO = m;
var p = h(1);
i.ONE = p;
var y = h(1, !0);
i.UONE = y;
var b = h(-1);
i.NEG_ONE = b;
var N = s(-1, 2147483647, !1);
i.MAX_VALUE = N;
var E = s(-1, -1, !0);
i.MAX_UNSIGNED_VALUE = E;
var q = s(0, -2147483648, !1);
i.MIN_VALUE = q;
var _ = i.prototype;
_.toInt = function() {
return this.unsigned ? this.low >>> 0 : this.low;
}, _.toNumber = function() {
return this.unsigned ? (this.high >>> 0) * a + (this.low >>> 0) : this.high * a + (this.low >>> 0);
}, _.toString = function(t) {
if ((t = t || 10) < 2 || 36 < t) throw RangeError("radix");
if (this.isZero()) return "0";
if (this.isNegative()) {
if (this.eq(q)) {
var i = e(t), n = this.div(i), h = n.mul(i).sub(this);
return n.toString(t) + h.toInt().toString(t);
}
return "-" + this.neg().toString(t);
}
for (var s = e(l(t, 6), this.unsigned), r = this, o = ""; ;) {
var u = r.div(s), g = (r.sub(u.mul(s)).toInt() >>> 0).toString(t);
if ((r = u).isZero()) return g + o;
for (;g.length < 6; ) g = "0" + g;
o = "" + g + o;
}
}, _.getHighBits = function() {
return this.high;
}, _.getHighBitsUnsigned = function() {
return this.high >>> 0;
}, _.getLowBits = function() {
return this.low;
}, _.getLowBitsUnsigned = function() {
return this.low >>> 0;
}, _.getNumBitsAbs = function() {
if (this.isNegative()) return this.eq(q) ? 64 : this.neg().getNumBitsAbs();
for (var t = 0 != this.high ? this.high : this.low, i = 31; i > 0 && 0 == (t & 1 << i); i--) ;
return 0 != this.high ? i + 33 : i + 1;
}, _.isZero = function() {
return 0 === this.high && 0 === this.low;
}, _.eqz = _.isZero, _.isNegative = function() {
return !this.unsigned && this.high < 0;
}, _.isPositive = function() {
return this.unsigned || this.high >= 0;
}, _.isOdd = function() {
return 1 == (1 & this.low);
}, _.isEven = function() {
return 0 == (1 & this.low);
}, _.equals = function(t) {
return n(t) || (t = o(t)), (this.unsigned === t.unsigned || this.high >>> 31 != 1 || t.high >>> 31 != 1) && this.high === t.high && this.low === t.low;
}, _.eq = _.equals, _.notEquals = function(t) {
return !this.eq(t);
}, _.neq = _.notEquals, _.ne = _.notEquals, _.lessThan = function(t) {
return this.comp(t) < 0;
}, _.lt = _.lessThan, _.lessThanOrEqual = function(t) {
return this.comp(t) <= 0;
}, _.lte = _.lessThanOrEqual, _.le = _.lessThanOrEqual, _.greaterThan = function(t) {
return this.comp(t) > 0;
}, _.gt = _.greaterThan, _.greaterThanOrEqual = function(t) {
return this.comp(t) >= 0;
}, _.gte = _.greaterThanOrEqual, _.ge = _.greaterThanOrEqual, _.compare = function(t) {
if (n(t) || (t = o(t)), this.eq(t)) return 0;
var i = this.isNegative(), h = t.isNegative();
return i && !h ? -1 : !i && h ? 1 : this.unsigned ? t.high >>> 0 > this.high >>> 0 || t.high === this.high && t.low >>> 0 > this.low >>> 0 ? -1 : 1 : this.sub(t).isNegative() ? -1 : 1;
}, _.comp = _.compare, _.negate = function() {
return !this.unsigned && this.eq(q) ? q : this.not().add(p);
}, _.neg = _.negate, _.add = function(t) {
n(t) || (t = o(t));
var i = this.high >>> 16, h = 65535 & this.high, e = this.low >>> 16, r = 65535 & this.low, u = t.high >>> 16, g = 65535 & t.high, f = t.low >>> 16, l = 0, a = 0, d = 0, c = 0;
return d += (c += r + (65535 & t.low)) >>> 16, a += (d += e + f) >>> 16, l += (a += h + g) >>> 16, 
l += i + u, s((d &= 65535) << 16 | (c &= 65535), (l &= 65535) << 16 | (a &= 65535), this.unsigned);
}, _.subtract = function(t) {
return n(t) || (t = o(t)), this.add(t.neg());
}, _.sub = _.subtract, _.multiply = function(t) {
if (this.isZero()) return v;
if (n(t) || (t = o(t)), u) return s(u.mul(this.low, this.high, t.low, t.high), u.get_high(), this.unsigned);
if (t.isZero()) return v;
if (this.eq(q)) return t.isOdd() ? q : v;
if (t.eq(q)) return this.isOdd() ? q : v;
if (this.isNegative()) return t.isNegative() ? this.neg().mul(t.neg()) : this.neg().mul(t).neg();
if (t.isNegative()) return this.mul(t.neg()).neg();
if (this.lt(w) && t.lt(w)) return e(this.toNumber() * t.toNumber(), this.unsigned);
var i = this.high >>> 16, h = 65535 & this.high, r = this.low >>> 16, g = 65535 & this.low, f = t.high >>> 16, l = 65535 & t.high, a = t.low >>> 16, d = 65535 & t.low, c = 0, m = 0, p = 0, y = 0;
return p += (y += g * d) >>> 16, m += (p += r * d) >>> 16, p &= 65535, m += (p += g * a) >>> 16, 
c += (m += h * d) >>> 16, m &= 65535, c += (m += r * a) >>> 16, m &= 65535, c += (m += g * l) >>> 16, 
c += i * d + h * a + r * l + g * f, s((p &= 65535) << 16 | (y &= 65535), (c &= 65535) << 16 | (m &= 65535), this.unsigned);
}, _.mul = _.multiply, _.divide = function(t) {
if (n(t) || (t = o(t)), t.isZero()) throw Error("division by zero");
if (u) return this.unsigned || -2147483648 !== this.high || -1 !== t.low || -1 !== t.high ? s((this.unsigned ? u.div_u : u.div_s)(this.low, this.high, t.low, t.high), u.get_high(), this.unsigned) : this;
if (this.isZero()) return this.unsigned ? m : v;
var i, h, r;
if (this.unsigned) {
if (t.unsigned || (t = t.toUnsigned()), t.gt(this)) return m;
if (t.gt(this.shru(1))) return y;
r = m;
} else {
if (this.eq(q)) return t.eq(p) || t.eq(b) ? q : t.eq(q) ? p : (i = this.shr(1).div(t).shl(1)).eq(v) ? t.isNegative() ? p : b : (h = this.sub(t.mul(i)), 
r = i.add(h.div(t)));
if (t.eq(q)) return this.unsigned ? m : v;
if (this.isNegative()) return t.isNegative() ? this.neg().div(t.neg()) : this.neg().div(t).neg();
if (t.isNegative()) return this.div(t.neg()).neg();
r = v;
}
for (h = this; h.gte(t); ) {
i = Math.max(1, Math.floor(h.toNumber() / t.toNumber()));
for (var g = Math.ceil(Math.log(i) / Math.LN2), f = g <= 48 ? 1 : l(2, g - 48), a = e(i), d = a.mul(t); d.isNegative() || d.gt(h); ) d = (a = e(i -= f, this.unsigned)).mul(t);
a.isZero() && (a = p), r = r.add(a), h = h.sub(d);
}
return r;
}, _.div = _.divide, _.modulo = function(t) {
return n(t) || (t = o(t)), u ? s((this.unsigned ? u.rem_u : u.rem_s)(this.low, this.high, t.low, t.high), u.get_high(), this.unsigned) : this.sub(this.div(t).mul(t));
}, _.mod = _.modulo, _.rem = _.modulo, _.not = function() {
return s(~this.low, ~this.high, this.unsigned);
}, _.and = function(t) {
return n(t) || (t = o(t)), s(this.low & t.low, this.high & t.high, this.unsigned);
}, _.or = function(t) {
return n(t) || (t = o(t)), s(this.low | t.low, this.high | t.high, this.unsigned);
}, _.xor = function(t) {
return n(t) || (t = o(t)), s(this.low ^ t.low, this.high ^ t.high, this.unsigned);
}, _.shiftLeft = function(t) {
return n(t) && (t = t.toInt()), 0 == (t &= 63) ? this : t < 32 ? s(this.low << t, this.high << t | this.low >>> 32 - t, this.unsigned) : s(0, this.low << t - 32, this.unsigned);
}, _.shl = _.shiftLeft, _.shiftRight = function(t) {
return n(t) && (t = t.toInt()), 0 == (t &= 63) ? this : t < 32 ? s(this.low >>> t | this.high << 32 - t, this.high >> t, this.unsigned) : s(this.high >> t - 32, this.high >= 0 ? 0 : -1, this.unsigned);
}, _.shr = _.shiftRight, _.shiftRightUnsigned = function(t) {
return n(t) && (t = t.toInt()), 0 == (t &= 63) ? this : t < 32 ? s(this.low >>> t | this.high << 32 - t, this.high >>> t, this.unsigned) : s(32 === t ? this.high : this.high >>> t - 32, 0, this.unsigned);
}, _.shru = _.shiftRightUnsigned, _.shr_u = _.shiftRightUnsigned, _.rotateLeft = function(t) {
var i;
return n(t) && (t = t.toInt()), 0 == (t &= 63) ? this : 32 === t ? s(this.high, this.low, this.unsigned) : t < 32 ? (i = 32 - t, 
s(this.low << t | this.high >>> i, this.high << t | this.low >>> i, this.unsigned)) : (i = 32 - (t -= 32), 
s(this.high << t | this.low >>> i, this.low << t | this.high >>> i, this.unsigned));
}, _.rotl = _.rotateLeft, _.rotateRight = function(t) {
var i;
return n(t) && (t = t.toInt()), 0 == (t &= 63) ? this : 32 === t ? s(this.high, this.low, this.unsigned) : t < 32 ? (i = 32 - t, 
s(this.high << i | this.low >>> t, this.low << i | this.high >>> t, this.unsigned)) : (i = 32 - (t -= 32), 
s(this.low << i | this.high >>> t, this.high << i | this.low >>> t, this.unsigned));
}, _.rotr = _.rotateRight, _.toSigned = function() {
return this.unsigned ? s(this.low, this.high, !1) : this;
}, _.toUnsigned = function() {
return this.unsigned ? this : s(this.low, this.high, !0);
}, _.toBytes = function(t) {
return t ? this.toBytesLE() : this.toBytesBE();
}, _.toBytesLE = function() {
var t = this.high, i = this.low;
return [ 255 & i, i >>> 8 & 255, i >>> 16 & 255, i >>> 24, 255 & t, t >>> 8 & 255, t >>> 16 & 255, t >>> 24 ];
}, _.toBytesBE = function() {
var t = this.high, i = this.low;
return [ t >>> 24, t >>> 16 & 255, t >>> 8 & 255, 255 & t, i >>> 24, i >>> 16 & 255, i >>> 8 & 255, 255 & i ];
}, i.fromBytes = function(t, n, h) {
return h ? i.fromBytesLE(t, n) : i.fromBytesBE(t, n);
}, i.fromBytesLE = function(t, n) {
return new i(t[0] | t[1] << 8 | t[2] << 16 | t[3] << 24, t[4] | t[5] << 8 | t[6] << 16 | t[7] << 24, n);
}, i.fromBytesBE = function(t, n) {
return new i(t[4] << 24 | t[5] << 16 | t[6] << 8 | t[7], t[0] << 24 | t[1] << 16 | t[2] << 8 | t[3], n);
};
} ]);
});