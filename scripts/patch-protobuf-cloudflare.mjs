import fs from "node:fs";
import path from "node:path";

const TARGET_FILES = [
  path.resolve(process.cwd(), "node_modules/protobufjs/src/type.js"),
];

const MARKER = "__TCU_CLOUDFLARE_NO_EVAL_PATCH__";

const PATCH_BLOCK = `
/* ${MARKER} */
var __tcuCodegenSupported = (function() {
  try {
    return Boolean(Function("return true")());
  } catch (_) {
    return false;
  }
})();

function __tcuMakeFallbackConstructor(mtype) {
  var mapFields = [];
  var repeatedFields = [];
  var fields = mtype.fieldsArray;
  for (var i = 0; i < fields.length; ++i) {
    var field = fields[i];
    if (field.map) mapFields.push(field.name);
    else if (field.repeated) repeatedFields.push(field.name);
  }
  return function ReflectionMessage(p) {
    for (var i = 0; i < mapFields.length; ++i) this[mapFields[i]] = {};
    for (var j = 0; j < repeatedFields.length; ++j) this[repeatedFields[j]] = [];
    if (p) {
      var ks = Object.keys(p);
      for (var k = 0; k < ks.length; ++k) {
        var key = ks[k];
        if (p[key] != null && key !== "__proto__") this[key] = p[key];
      }
    }
  };
}

function __tcuConvertValueFromObject(field, val, depth) {
  if (field.resolvedType) {
    if (field.resolvedType instanceof Enum) {
      var values = field.resolvedType.values;
      if (typeof val === "string" && Object.prototype.hasOwnProperty.call(values, val)) {
        return values[val];
      }
      return val;
    }
    if (!util.isObject(val)) {
      throw TypeError(field.fullName + ": object expected");
    }
    return field.resolvedType.fromObject(val, depth + 1);
  }
  var isUnsigned = field.type === "uint64" || field.type === "fixed64";
  switch (field.type) {
    case "double":
    case "float":
      return Number(val);
    case "uint32":
    case "fixed32":
      return val >>> 0;
    case "int32":
    case "sint32":
    case "sfixed32":
      return val | 0;
    case "uint64":
    case "fixed64":
    case "int64":
    case "sint64":
    case "sfixed64":
      if (util.Long) return util.Long.fromValue(val, isUnsigned);
      if (typeof val === "string") return parseInt(val, 10);
      if (typeof val === "number") return val;
      if (typeof val === "object") return new util.LongBits(val.low >>> 0, val.high >>> 0).toNumber(isUnsigned);
      return val;
    case "bytes":
      if (typeof val === "string") {
        var buf = util.newBuffer(util.base64.length(val));
        util.base64.decode(val, buf, 0);
        return buf;
      }
      if (val && val.length >= 0) return val;
      return val;
    case "string":
      return String(val);
    case "bool":
      return Boolean(val);
    default:
      return val;
  }
}

function __tcuConvertValueToObject(field, val, opts, depth) {
  if (field.resolvedType) {
    if (field.resolvedType instanceof Enum) {
      return opts.enums === String
        ? (field.resolvedType.values[val] === undefined ? val : field.resolvedType.values[val])
        : val;
    }
    return field.resolvedType.toObject(val, opts, depth + 1);
  }
  var isUnsigned = field.type === "uint64" || field.type === "fixed64";
  switch (field.type) {
    case "double":
    case "float":
      return opts.json && !isFinite(val) ? String(val) : val;
    case "uint64":
    case "fixed64":
    case "int64":
    case "sint64":
    case "sfixed64":
      if (typeof BigInt !== "undefined" && opts.longs === BigInt) {
        return typeof val === "number"
          ? BigInt(val)
          : util.Long.fromBits(val.low >>> 0, val.high >>> 0, isUnsigned).toBigInt();
      }
      if (typeof val === "number") {
        return opts.longs === String ? String(val) : val;
      }
      return opts.longs === String
        ? util.Long.prototype.toString.call(val)
        : opts.longs === Number
          ? new util.LongBits(val.low >>> 0, val.high >>> 0).toNumber(isUnsigned)
          : val;
    case "bytes":
      return opts.bytes === String
        ? util.base64.encode(val, 0, val.length)
        : opts.bytes === Array
          ? Array.prototype.slice.call(val)
          : val;
    default:
      return val;
  }
}

function __tcuMakeFallbackSetup(mtype) {
  var fields = mtype.fieldsArray;
  for (var i = 0; i < fields.length; ++i) fields[i].resolve();
  var sortedFields = fields.slice().sort(util.compareFieldsById);

  mtype.encode = function encode_unavailable() {
    throw Error("Binary protobuf encode is disabled in eval-free Workers runtime (use preferRest: true)");
  };
  mtype.decode = function decode_unavailable() {
    throw Error("Binary protobuf decode is disabled in eval-free Workers runtime (use preferRest: true)");
  };
  mtype.verify = function verify_noop() {
    return null;
  };
  mtype.fromObject = function fromObject_reflection(d, n) {
    if (d instanceof this.ctor) return d;
    if (!fields.length) return new this.ctor();
    if (!util.isObject(d)) throw TypeError(mtype.fullName + ": object expected");
    if (n === undefined) n = 0;
    if (n > util.recursionLimit) throw Error("maximum nesting depth exceeded");
    var m = new this.ctor();
    for (var fi = 0; fi < fields.length; ++fi) {
      var field = fields[fi];
      var name = field.name;
      var val = d[name];
      if (field.map) {
        if (val) {
          if (!util.isObject(val)) throw TypeError(field.fullName + ": object expected");
          var targetMap = {};
          var keys = Object.keys(val);
          for (var ki = 0; ki < keys.length; ++ki) {
            var k = keys[ki];
            if (k === "__proto__") util.makeProp(targetMap, k);
            targetMap[k] = __tcuConvertValueFromObject(field, val[k], n);
          }
          m[name] = targetMap;
        }
      } else if (field.repeated) {
        if (val) {
          if (!Array.isArray(val)) throw TypeError(field.fullName + ": array expected");
          var arr = new Array(val.length);
          for (var ai = 0; ai < val.length; ++ai) {
            arr[ai] = __tcuConvertValueFromObject(field, val[ai], n);
          }
          m[name] = arr;
        }
      } else if (val != null || field.resolvedType instanceof Enum) {
        if (val !== undefined || field.resolvedType instanceof Enum) {
          if (val != null) {
            m[name] = __tcuConvertValueFromObject(field, val, n);
          }
        }
      }
    }
    return m;
  };
  mtype.toObject = function toObject_reflection(m, o, q) {
    if (!sortedFields.length) return {};
    if (!o) o = {};
    if (q === undefined) q = 0;
    if (q > util.recursionLimit) throw Error("max depth exceeded");
    var d = {};
    for (var i = 0; i < sortedFields.length; ++i) {
      var field = sortedFields[i];
      if (!field.partOf) {
        if (field.repeated && (o.arrays || o.defaults)) d[field.name] = [];
        else if (field.map && (o.objects || o.defaults)) d[field.name] = {};
        else if (o.defaults && !field.repeated && !field.map) {
          if (field.resolvedType instanceof Enum) {
            d[field.name] = o.enums === String ? field.resolvedType.valuesById[field.typeDefault] : field.typeDefault;
          } else if (field.long) {
            if (util.Long) {
              var nLong = new util.Long(field.typeDefault.low, field.typeDefault.high, field.typeDefault.unsigned);
              d[field.name] = o.longs === String ? nLong.toString() : o.longs === Number ? nLong.toNumber() : typeof BigInt !== "undefined" && o.longs === BigInt ? nLong.toBigInt() : nLong;
            } else {
              d[field.name] = o.longs === String ? field.typeDefault.toString() : typeof BigInt !== "undefined" && o.longs === BigInt ? BigInt(field.typeDefault.toString()) : field.typeDefault.toNumber();
            }
          } else if (field.bytes) {
            if (o.bytes === String) d[field.name] = String.fromCharCode.apply(String, field.typeDefault);
            else {
              var arrDef = Array.prototype.slice.call(field.typeDefault);
              d[field.name] = o.bytes !== Array ? util.newBuffer(arrDef) : arrDef;
            }
          } else {
            d[field.name] = field.typeDefault;
          }
        }
      }
    }
    if (m) {
      for (var j = 0; j < sortedFields.length; ++j) {
        var f = sortedFields[j];
        var fval = m[f.name];
        if (f.map) {
          if (fval) {
            var ks2 = Object.keys(fval);
            if (ks2.length) {
              d[f.name] = {};
              for (var k = 0; k < ks2.length; ++k) {
                if (ks2[k] === "__proto__") util.makeProp(d[f.name], ks2[k]);
                d[f.name][ks2[k]] = __tcuConvertValueToObject(f, fval[ks2[k]], o, q);
              }
            }
          }
        } else if (f.repeated) {
          if (fval && fval.length) {
            d[f.name] = [];
            for (var r = 0; r < fval.length; ++r) {
              d[f.name][r] = __tcuConvertValueToObject(f, fval[r], o, q);
            }
          }
        } else if (fval != null && Object.prototype.hasOwnProperty.call(m, f.name)) {
          d[f.name] = __tcuConvertValueToObject(f, fval, o, q);
          if (f.partOf && o.oneofs) {
            d[f.partOf.name] = f.name;
          }
        }
      }
    }
    return d;
  };
}

var __tcuOrigGenerateConstructor = Type.generateConstructor;
Type.generateConstructor = function generateConstructorPatched(mtype) {
  if (__tcuCodegenSupported) return __tcuOrigGenerateConstructor(mtype);
  return function() {
    return __tcuMakeFallbackConstructor(mtype);
  };
};

var __tcuOrigSetup = Type.prototype.setup;
Type.prototype.setup = function setupPatched() {
  if (__tcuCodegenSupported) return __tcuOrigSetup.call(this);
  __tcuMakeFallbackSetup(this);
  var wrapper = wrappers[this.fullName];
  if (wrapper) {
    var originalThis = Object.create(this);
    originalThis.fromObject = this.fromObject;
    this.fromObject = wrapper.fromObject.bind(originalThis);
    originalThis.toObject = this.toObject;
    this.toObject = wrapper.toObject.bind(originalThis);
  }
  return this;
};
`;

for (const filePath of TARGET_FILES) {
  if (!fs.existsSync(filePath)) {
    console.warn(`[patch-protobuf-cloudflare] Skipping missing ${filePath}`);
    continue;
  }
  const source = fs.readFileSync(filePath, "utf8");
  const idx = source.indexOf(`/* ${MARKER} */`);
  const cleanSource = idx !== -1 ? source.slice(0, idx).trimEnd() + "\n" : source;
  fs.writeFileSync(filePath, cleanSource + PATCH_BLOCK, "utf8");
  console.log(`[patch-protobuf-cloudflare] Patched ${path.relative(process.cwd(), filePath)}`);
}

// 2. Patch gaxios so Cloudflare Workers uses native globalThis.fetch instead of node-fetch (which crashes in workerd internal_http_outgoing)
const gaxiosPath = path.resolve(process.cwd(), "node_modules/gaxios/build/src/gaxios.js");
if (fs.existsSync(gaxiosPath)) {
  let gaxiosSrc = fs.readFileSync(gaxiosPath, "utf8");
  const gaxiosTarget = "const fetch = hasFetch() ? window.fetch : node_fetch_1.default;";
  const gaxiosReplacement =
    'const fetch = hasFetch() ? window.fetch : (typeof WebSocketPair !== "undefined" && typeof globalThis.fetch === "function") ? globalThis.fetch.bind(globalThis) : node_fetch_1.default;';
  if (gaxiosSrc.includes(gaxiosTarget)) {
    gaxiosSrc = gaxiosSrc.replace(gaxiosTarget, gaxiosReplacement);
    fs.writeFileSync(gaxiosPath, gaxiosSrc, "utf8");
    console.log("[patch-protobuf-cloudflare] Patched node_modules/gaxios/build/src/gaxios.js");
  }
}

// 2b. Patch gaxios v7+ copies (used by gtoken, google-auth-library, gcp-metadata) to use globalThis.fetch in workerd
function walkGaxiosFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === ".bin" || entry.name === ".cache") continue;
      walkGaxiosFiles(full, out);
    } else if (
      entry.name === "gaxios.js" &&
      (full.includes(`${path.sep}build${path.sep}cjs${path.sep}src${path.sep}`) ||
        full.includes(`${path.sep}build${path.sep}esm${path.sep}src${path.sep}`))
    ) {
      out.push(full);
    }
  }
  return out;
}

const v7TargetLf = "        this.#fetch ||= hasWindow\n            ? window.fetch\n            : (await import('node-fetch')).default;";
const v7TargetCrlf = v7TargetLf.replace(/\n/g, "\r\n");
const v7Replacement =
  '        this.#fetch ||= hasWindow\n            ? window.fetch\n            : (typeof WebSocketPair !== "undefined" && typeof globalThis.fetch === "function")\n                ? globalThis.fetch.bind(globalThis)\n                : (await import(\'node-fetch\')).default;';

for (const file of walkGaxiosFiles(path.resolve(process.cwd(), "node_modules"))) {
  let src = fs.readFileSync(file, "utf8");
  if (src.includes(v7TargetLf)) {
    src = src.replace(v7TargetLf, v7Replacement);
    fs.writeFileSync(file, src, "utf8");
    console.log(`[patch-protobuf-cloudflare] Patched ${path.relative(process.cwd(), file)}`);
  } else if (src.includes(v7TargetCrlf)) {
    src = src.replace(v7TargetCrlf, v7Replacement);
    fs.writeFileSync(file, src, "utf8");
    console.log(`[patch-protobuf-cloudflare] Patched ${path.relative(process.cwd(), file)}`);
  }
}

// 3. Patch google-gax fallbackServiceStub so Cloudflare Workers uses native globalThis.fetch for Firestore REST calls
const stubPath = path.resolve(process.cwd(), "node_modules/google-gax/build/src/fallbackServiceStub.js");
if (fs.existsSync(stubPath)) {
  let stubSrc = fs.readFileSync(stubPath, "utf8");
  const stubTarget =
    "    const fetch = (0, featureDetection_1.hasWindowFetch)()\n        ? window.fetch\n        : node_fetch_1.default;";
  const stubTargetCrlf = stubTarget.replace(/\n/g, "\r\n");
  const stubReplacement =
    '    const fetch = (0, featureDetection_1.hasWindowFetch)()\n        ? window.fetch\n        : (typeof WebSocketPair !== "undefined" && typeof globalThis.fetch === "function")\n            ? globalThis.fetch.bind(globalThis)\n            : node_fetch_1.default;';
  if (stubSrc.includes(stubTarget)) {
    stubSrc = stubSrc.replace(stubTarget, stubReplacement);
    fs.writeFileSync(stubPath, stubSrc, "utf8");
    console.log("[patch-protobuf-cloudflare] Patched node_modules/google-gax/build/src/fallbackServiceStub.js");
  } else if (stubSrc.includes(stubTargetCrlf)) {
    stubSrc = stubSrc.replace(stubTargetCrlf, stubReplacement);
    fs.writeFileSync(stubPath, stubSrc, "utf8");
    console.log("[patch-protobuf-cloudflare] Patched node_modules/google-gax/build/src/fallbackServiceStub.js");
  }
}
