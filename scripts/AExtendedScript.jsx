/* AExtendedScript. ExtendScript / ES3 compatible. */
(function (global, embeddedBinaryPath) {
    var buildTarget = "windows-x64/ae-cc2019";
    if (global.appx && global.appx.version === "0.9.1" && global.appx.buildTarget === buildTarget &&
        global.appx.comp && global.appx.propertyManager &&
        typeof global.appx.propertyManager.apply === "function" &&
        typeof global.appx.propertyManager.probeGradient === "function" &&
        typeof global.appx.propertyManager.applyGradientPreset === "function" &&
        global.appx.effectManager && global.appx.effectManager.hueSaturation && (global.appx.appCommand ||
        typeof aexCreateAppCommand !== "function")) { return; }

    var nativeObject = null;
    var wrapperFolder = embeddedBinaryPath ? null : new File($.fileName).parent;

    function findBinary(binaryPath) {
        var candidates = [];
        if (typeof binaryPath !== "undefined" && (typeof binaryPath !== "string" || !binaryPath.length)) {
            throw new Error("Binary path must be a non-empty string");
        }
        if (binaryPath) {
            candidates.push(new File(binaryPath));
        } else if (embeddedBinaryPath) {
            candidates.push(new File(embeddedBinaryPath));
        } else {
            candidates.push(new File(wrapperFolder.fsName + "/AExtendedScript.aex"));
            if (typeof Folder !== "undefined" && Folder.appPackage) {
                candidates.push(new File(Folder.appPackage.fsName + "/Plug-ins/AExtendedScript/AExtendedScript.aex"));
                candidates.push(new File(Folder.appPackage.fsName + "/Plug-ins/AExtendedScript.aex"));
            }
        }
        for (var i = 0; i < candidates.length; i++) {
            if (candidates[i].exists) { return candidates[i]; }
        }
        throw new Error("AExtendedScript.aex not found. Install it in the After Effects Plug-ins folder or call appx.init(fullPath)");
    }

    function failure(error) {
        return { success: false, path: "", err: String(error.message || error) };
    }

    function flag(full) {
        if (typeof full === "undefined") { return false; }
        if (typeof full !== "boolean") { throw new Error("full must be a boolean"); }
        return full;
    }

    // The native result has a fixed, flat schema. Parse only that schema:
    // AE does not guarantee a built-in JSON object in every script engine.
    function parseStoreResult(text) {
        var stringToken = '"(?:[^"\\\\\\x00-\\x1f]|\\\\(?:["\\\\/bfnrt]|u[0-9a-fA-F]{4}))*"';
        var pattern = new RegExp('^\\s*\\{\\s*"success"\\s*:\\s*(true|false)\\s*,\\s*"path"\\s*:\\s*(' +
            stringToken + ')\\s*,\\s*"err"\\s*:\\s*(' + stringToken + ')\\s*\\}\\s*$');
        var match = pattern.exec(text);
        if (!match) { throw new Error("Invalid result from AExtendedScript native bridge"); }
        function decode(token) {
            var escapes = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
            // ExtendScript's lexer misreads a slash inside this literal's
            // character class. Build the expression from a string instead.
            var escapePattern = new RegExp('\\\\(u[0-9a-fA-F]{4}|["\\\\/bfnrt])', "g");
            return token.substring(1, token.length - 1).replace(escapePattern,
                function (_, value) {
                    return value.charAt(0) === "u" ? String.fromCharCode(parseInt(value.substring(1), 16)) : escapes[value];
                });
        }
        return { success: match[1] === "true", path: decode(match[2]), err: decode(match[3]) };
    }

    function init(binaryPath) {
        var candidate = null;
        var file = findBinary(binaryPath);
        try {
            candidate = new ExternalObject("lib:" + file.fsName);
            if (!candidate.isReady()) {
                throw new Error("AEGP is not initialized. Use the same .aex file loaded from the After Effects Plug-ins folder, then restart After Effects");
            }
        } catch (error) {
            if (candidate) { try { candidate.unload(); } catch (ignored) {} }
            throw error;
        }
        var previous = nativeObject;
        nativeObject = candidate;
        if (previous) { try { previous.unload(); } catch (ignoredPrevious) {} }
        return api;
    }

    function bridge() {
        if (!nativeObject) { init(); }
        return nativeObject;
    }

    function apiError(code, message) {
        var result = new Error(message);
        result.code = code;
        return result;
    }

    function isCC2019() {
        return typeof app !== "undefined" && /^16\.\d+(\.\d+)*(x\d+)?$/.test(app.version);
    }

    function compProject() {
        if (typeof app === "undefined" || (!isCC2019() && app.version !== "26.5x89") ||
            app.isRenderEngine || !/^Windows\/64\b/.test($.os)) {
            throw apiError("UNSUPPORTED_BUILD", "This API requires desktop After Effects CC 2019 or 26.5x89 on Windows x64");
        }
        if (app.isoLanguage !== "en_US") {
            throw apiError("UNSUPPORTED_LANGUAGE", "This API is supported with the en_US UI");
        }
        return app.project;
    }

    function requireBridge() {
        try { return bridge(); } catch (cause) {
            throw apiError("BRIDGE_UNAVAILABLE", String(cause.message || cause));
        }
    }

    function compBridge() {
        var library = requireBridge();
        if (typeof library.getMostRecentlyUsedCompId !== "function" || typeof library.compTimelineDisplay !== "function") {
            throw apiError("BRIDGE_UNAVAILABLE", "Install the AExtendedScript 0.4.0 binary and restart After Effects");
        }
        return library;
    }

    function nativeCompResult(library, result) {
        if (typeof result !== "string" || result === "") {
            throw apiError("NATIVE_OPERATION_FAILED", library.getLastError() || "Invalid composition result");
        }
        return result;
    }

    function recentComp() {
        if (arguments.length !== 0) {
            throw apiError("INVALID_ARGUMENT", "getMostRecentlyUsed() expects no arguments");
        }
        var project = compProject();
        var library = compBridge();
        var result;
        try { result = library.getMostRecentlyUsedCompId(); } catch (cause) {
            throw apiError("NATIVE_OPERATION_FAILED", String(cause.message || cause));
        }
        result = nativeCompResult(library, result);
        if (result === "0") { return null; }
        if (!/^[1-9][0-9]*$/.test(result)) {
            throw apiError("NATIVE_OPERATION_FAILED", "Invalid recent composition ID from AEGP");
        }
        var comp = project && project.itemByID(Number(result));
        if (!(comp instanceof CompItem) || !isValid(comp)) {
            throw apiError("COMP_NOT_FOUND", "The recent composition is not in the current project");
        }
        return comp;
    }

    function timelineDisplay(setting, settingArgument, args) {
        var comp = args[0];
        var expected = settingArgument ? "Expected (CompItem, boolean)" : "Expected (CompItem)";
        if (args.length !== (settingArgument ? 2 : 1) || (settingArgument && typeof args[1] !== "boolean")) {
            throw apiError("INVALID_ARGUMENT", expected);
        }
        var project = compProject();
        var isComp;
        var valid = false;
        try {
            // ExtendScript can throw while testing the type of a deleted host object.
            isComp = comp instanceof CompItem;
            valid = isComp && isValid(comp) && project && project.itemByID(comp.id) === comp;
        } catch (invalidObject) {}
        if (isComp === false) { throw apiError("INVALID_ARGUMENT", expected); }
        if (!valid) {
            throw apiError("COMP_NOT_FOUND", "Pass a valid composition from the current project");
        }
        if (project.renderQueue.rendering) {
            throw apiError("PRECONDITION_FAILED", "Wait for the Render Queue to finish before opening a timeline");
        }
        var library = compBridge();
        var id = String(comp.id);
        var result;
        try {
            result = settingArgument ? library.compTimelineDisplay(id, setting, args[1]) :
                library.compTimelineDisplay(id, setting);
        } catch (cause) {
            throw apiError("NATIVE_OPERATION_FAILED", String(cause.message || cause));
        }
        result = nativeCompResult(library, result);
        if (result !== "true" && result !== "false") {
            throw apiError("NATIVE_OPERATION_FAILED", "Invalid timeline display value from AEGP");
        }
        return result === "true";
    }

    var pfTypes = ["LAYER", "SLIDER", "FIX_SLIDER", "ANGLE", "CHECKBOX", "COLOR", "POINT", "POPUP",
        "CUSTOM", "NO_DATA", "FLOAT_SLIDER", "ARBITRARY_DATA", "PATH", "GROUP_START", "GROUP_END",
        "BUTTON", "RESERVED2", "RESERVED3", "POINT_3D"];
    var streamTypes = ["NO_DATA", "ThreeD_SPATIAL", "ThreeD", "TwoD_SPATIAL", "TwoD", "OneD", "COLOR",
        "ARB", "MARKER", "LAYER_ID", "MASK_ID", "MASK", "TEXT_DOCUMENT"];
    var propertyTypes = ["NO_VALUE", "ThreeD_SPATIAL", "ThreeD", "TwoD_SPATIAL", "TwoD", "OneD", "COLOR",
        "CUSTOM_VALUE", "MARKER", "LAYER_INDEX", "MASK_INDEX", "SHAPE", "TEXT_DOCUMENT"];
    var effectCodecs = {
        1: ["integer", "pf.slider.v1", null, "OneD"],
        2: ["number", "pf.fix-slider.v1", null, "OneD"],
        3: ["number", "pf.angle.v1", "degrees", "OneD"],
        4: ["boolean", "pf.checkbox.v1", null, "OneD"],
        5: ["color", "pf.color.v1", null, "COLOR"],
        6: ["point", "pf.point.v1", null, "TwoD"],
        7: ["integer", "pf.popup.v1", "index", "OneD"],
        10: ["number", "pf.float-slider.v1", null, "OneD"],
        18: ["point", "pf.point-3d.v1", null, "ThreeD"]
    };
    var jsxCodecs = {
        OneD: ["number", "jsx.one-d.v1", null],
        TwoD: ["point", "jsx.two-d.v1", null],
        TwoD_SPATIAL: ["point", "jsx.two-d-spatial.v1", null],
        ThreeD: ["point", "jsx.three-d.v1", null],
        ThreeD_SPATIAL: ["point", "jsx.three-d-spatial.v1", null],
        COLOR: ["color", "jsx.color.v1", null]
    };
    var vectorSizes = { TwoD: 2, TwoD_SPATIAL: 2, ThreeD: 3, ThreeD_SPATIAL: 3, COLOR: 4 };

    function finiteNumber(value) {
        return typeof value === "number" && isFinite(value);
    }

    function integerInRange(value, min, max) {
        return finiteNumber(value) && Math.floor(value) === value && value >= min && value <= max;
    }

    function isArray(value) {
        return Object.prototype.toString.call(value) === "[object Array]";
    }

    function validJSXValue(type, value) {
        if (vectorSizes[type]) {
            if (!isArray(value) || value.length !== vectorSizes[type]) { return false; }
            for (var i = 0; i < value.length; i++) {
                if (!finiteNumber(value[i])) { return false; }
            }
            return true;
        }
        return type === "OneD" ? finiteNumber(value) : integerInRange(value, 0, 2147483647);
    }

    function supportedJSXType(type) {
        return Object.prototype.hasOwnProperty.call(jsxCodecs, type) || type === "LAYER_INDEX" || type === "MASK_INDEX";
    }

    function currentLayer(project, comp, layer) {
        if (!project || !comp || !isValid(comp) || project.itemByID(comp.id) !== comp) { return false; }
        if (!isCC2019()) { return project.layerByID(layer.id) === layer; }
        return integerInRange(layer.index, 1, comp.numLayers) && comp.layer(layer.index) === layer;
    }

    // CC 2019 has no JSX Layer.id. Keep the bridge's persistent-ID contract even after reordering.
    function nativeLayerId(comp, layer) {
        if (!isCC2019()) { return layer.id; }
        var library = requireBridge();
        if (typeof library.getLayerIdByIndex !== "function") {
            throw apiError("BRIDGE_UNAVAILABLE", "Install the Windows x64 CC 2019 build of AExtendedScript");
        }
        var index = layer.index;
        var id = library.getLayerIdByIndex(String(comp.id), String(index));
        if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647 || comp.layer(index) !== layer) {
            throw apiError("NATIVE_OPERATION_FAILED", library.getLastError() || "Cannot resolve the current layer ID");
        }
        return Number(id);
    }

    function liveProperty(property, allowGroup) {
        var isProperty;
        var scope = null;
        try {
            isProperty = property instanceof Property ||
                (!!allowGroup && typeof PropertyGroup !== "undefined" && property instanceof PropertyGroup);
            if (isProperty && isValid(property)) {
                var layer = property.propertyGroup(property.propertyDepth);
                var comp = layer && layer.containingComp;
                var project = app.project;
                if (currentLayer(project, comp, layer)) {
                    scope = { layer: layer, comp: comp, project: project, parent: property.parentProperty };
                }
            }
        } catch (invalidObject) {}
        if (isProperty === false) { throw apiError("INVALID_ARGUMENT", "Expected an After Effects Property"); }
        if (!scope) { throw apiError("PROPERTY_NOT_FOUND", "Pass a live property from the current project"); }
        return scope;
    }

    function propertyTypeName(property) {
        if (!(property instanceof Property)) { return "NO_VALUE"; }
        var actual = property.propertyValueType;
        for (var i = 0; i < propertyTypes.length; i++) {
            if (actual === PropertyValueType[propertyTypes[i]]) { return propertyTypes[i]; }
        }
        return null;
    }

    function probeGradient(property, time) {
        if (arguments.length < 1 || arguments.length > 2) {
            throw apiError("INVALID_ARGUMENT", "Expected (Gradient Property, optional comp time)");
        }
        var scope = liveProperty(property);
        var parent = scope.parent;
        var leaf = property.matchName;
        var parentName = parent && parent.matchName;
        var shape = leaf === "ADBE Vector Grad Colors" &&
            (parentName === "ADBE Vector Graphic - G-Fill" || parentName === "ADBE Vector Graphic - G-Stroke");
        var style = (leaf === "gradientFill/gradient" && parentName === "gradientFill/enabled") ||
            (leaf === "innerGlow/gradient" && parentName === "innerGlow/enabled") ||
            (leaf === "outerGlow/gradient" && parentName === "outerGlow/enabled");
        if (!shape && !style) { throw apiError("UNSUPPORTED_PROPERTY", "Expected registered gradient colors"); }
        compProject();
        if (scope.project.renderQueue.rendering) {
            throw apiError("PRECONDITION_FAILED", "Wait for the Render Queue before probing a gradient");
        }
        var path = [];
        for (var cursor = property; cursor && cursor !== scope.layer; cursor = cursor.parentProperty) {
            var name = cursor.matchName;
            if (path.length >= 24 || !name || /[:|\x00-\x1f]/.test(name)) {
                throw apiError("INVALID_ARGUMENT", "Unsupported gradient property path");
            }
            path.unshift(String(cursor.propertyIndex || 0) + ":" + name);
        }
        var library = requireBridge();
        if (typeof library.probeGradient !== "function") {
            throw apiError("BRIDGE_UNAVAILABLE", "The loaded binary has no gradient probe");
        }
        var result = library.probeGradient(String(scope.comp.id), String(nativeLayerId(scope.comp, scope.layer)),
            path.join("|"), typeof time === "undefined" ? "" : timeTicks(time));
        if (!result) { throw apiError("NATIVE_OPERATION_FAILED", library.getLastError() || "Gradient probe failed"); }
        var failure = /^!([A-Z_]+)\|(.+)$/.exec(result);
        if (failure) { throw apiError(failure[1], failure[2]); }
        var fields = result.split("|");
        var integer = /^-?\d+$/;
        if (fields.length < 12 || fields.length > 44 ||
            !integer.test(fields[11]) || Number(fields[11]) <= 0) {
            throw apiError("NATIVE_OPERATION_FAILED", "Invalid gradient diagnostic header");
        }
        for (var i = 0; i < 12; i++) {
            if (!integer.test(fields[i]) && !(i === 9 && fields[i] === "-")) {
                throw apiError("NATIVE_OPERATION_FAILED", "Invalid gradient diagnostic number");
            }
        }
        var keys = [];
        for (var k = 12; k < fields.length; k++) {
            var key = /^(-?\d+),(-?\d+),(\d+),(-?\d+|-)$/.exec(fields[k]);
            if (!key) { throw apiError("NATIVE_OPERATION_FAILED", "Invalid gradient key diagnostic"); }
            keys.push({index: k - 11, timeError: Number(key[1]), timeValue: Number(key[2]),
                timeScale: Number(key[3]), valueError: key[4] === "-" ? null : Number(key[4])});
        }
        var streamType = Number(fields[0]);
        return {domain: shape ? "shape" : "layerStyle", path: path,
            propertyValueType: propertyTypeName(property), paramType: null, paramTypeStatus: "notApplicable",
            streamType: streamType, streamTypeName: streamTypes[streamType] || null,
            streamFlagsError: Number(fields[1]), streamFlags: Number(fields[2]),
            dynamicFlagsError: Number(fields[3]), dynamicFlags: Number(fields[4]),
            varyingError: Number(fields[5]), timeVarying: fields[6] === "1",
            keyCountError: Number(fields[7]), keyCount: Number(fields[8]), keys: keys,
            valueError: fields[9] === "-" ? null : Number(fields[9]),
            valueCall: fields[9] === "-" ? "noData" : "attempted",
            timeValue: Number(fields[10]), timeScale: Number(fields[11])};
    }

    function paramTypeName(type) {
        if (type === -1) { return "PF_Param_RESERVED"; }
        return pfTypes[type] ? "PF_Param_" + pfTypes[type] : null;
    }

    function propertyCodec(info) {
        if (info.domain === "layer") {
            return Object.prototype.hasOwnProperty.call(jsxCodecs, info.propertyValueType) ?
                jsxCodecs[info.propertyValueType] : null;
        }
        var layout = recordArbLayout(info);
        if (layout) { return ["custom", layout.codec, null]; }
        var codec = info.paramTypeStatus === "verified" ? effectCodecs[info.paramType] : null;
        if (codec && (codec[3] === info.propertyValueType ||
            (codec[0] === "point" && codec[3] + "_SPATIAL" === info.propertyValueType))) {
            return codec;
        }
        return null;
    }

    function inspectParameter(info, scope) {
        try {
            var project = compProject();
            if (project.renderQueue.rendering) {
                throw apiError("PRECONDITION_FAILED", "Wait for the Render Queue before inspecting effect metadata");
            }
            var library = requireBridge();
            if (typeof library.inspectEffectParameter !== "function") {
                throw apiError("BRIDGE_UNAVAILABLE", "The loaded binary has no effect metadata bridge");
            }
            var result = library.inspectEffectParameter(String(scope.comp.id), String(nativeLayerId(scope.comp, scope.layer)),
                String(info.effectIndex), info.effectMatchName, info.propertyMatchName);
            var fields = /^([1-9]\d{0,9})\|(-?\d{1,10})\|(\d{1,10})$/.exec(result);
            if (!fields) {
                throw apiError("NATIVE_OPERATION_FAILED", library.getLastError() || "Invalid effect metadata result");
            }
            info.paramIndex = Number(fields[1]);
            info.paramType = Number(fields[2]);
            info.paramTypeName = paramTypeName(info.paramType);
            info.streamType = Number(fields[3]);
            info.streamTypeName = streamTypes[info.streamType] || null;
            info.paramTypeStatus = "verified";
        } catch (cause) {
            info.metadataError = { code: cause.code || "NATIVE_OPERATION_FAILED", message: String(cause.message) };
        }
    }

    function describeProperty(property) {
        if (arguments.length !== 1) { throw apiError("INVALID_ARGUMENT", "describe expects one Property"); }
        var scope = liveProperty(property, true);
        var parent = scope.parent;
        var effect = parent;
        while (effect && !effect.isEffect) { effect = effect.parentProperty; }
        var isEffect = effect && effect.parentProperty && effect.parentProperty.matchName === "ADBE Effect Parade";
        var info = {
            domain: isEffect ? "effect" : "layer",
            effectMatchName: isEffect ? effect.matchName : null,
            propertyMatchName: property.matchName,
            parentMatchName: parent ? parent.matchName : null,
            propertyValueType: propertyTypeName(property),
            effectIndex: isEffect ? effect.propertyIndex - 1 : null,
            paramIndex: null,
            paramType: null,
            paramTypeName: null,
            paramTypeStatus: isEffect ? "unknown" : "notApplicable",
            streamType: null,
            streamTypeName: null,
            metadataError: null
        };
        if (isEffect && effect === parent) {
            inspectParameter(info, scope);
        } else if (isEffect) {
            info.metadataError = { code: "UNSUPPORTED_PROPERTY", message: "Metadata requires a direct effect parameter" };
        }
        var layout = recordArbLayout(info);
        if (layout) { info.layout = layout.id; }
        var codec = propertyCodec(info);
        info.valueKind = codec ? codec[0] : null;
        info.codec = codec ? codec[1] : null;
        info.unit = codec ? codec[2] : null;
        var canRead = !!layout || supportedJSXType(info.propertyValueType);
        var canWrite = canRead && !(info.domain === "effect" && info.paramTypeStatus === "verified" &&
            (info.paramType === 9 || (info.paramType === 11 && !layout) || info.paramType === 13 ||
                info.paramType === 14 || info.paramType === 15));
        info.capabilities = {
            read: canRead ? "supported" : "unsupported",
            write: canWrite ? "supported" : "unsupported",
            keys: canWrite && (layout || property.canVaryOverTime) ? "supported" : "unsupported",
            expressions: !layout && property instanceof Property && property.canSetExpression ? "supported" : "unsupported",
            readMenu: canRead && menuItemsOrNull(property) ? "supported" : "unsupported",
            writeMenu: canRead && property.isDropdownEffect && typeof property.setPropertyParameters === "function" ?
                "supported" : "unsupported",
            encode: codec ? "supported" : (info.paramTypeStatus === "unknown" ? "unverified" : "unsupported"),
            apply: codec ? "supported" : (info.paramTypeStatus === "unknown" ? "unverified" : "unsupported")
        };
        return info;
    }

    function jsxValueType(property) {
        var type = propertyTypeName(property);
        if (!supportedJSXType(type)) {
            throw apiError("UNSUPPORTED_PROPERTY", "Expected a numeric, point, color, layer or mask index property");
        }
        return type;
    }

    function readJSXValue(type, value) {
        if (!validJSXValue(type, value)) {
            throw apiError("UNSUPPORTED_PROPERTY", "AE did not return the expected JSX value type");
        }
        return isArray(value) ? value.slice(0) : value;
    }

    function getPropertyValue(property) {
        if (arguments.length !== 1) { throw apiError("INVALID_ARGUMENT", "getValue expects one Property"); }
        var scope = liveProperty(property);
        var layout = propertyArbLayout(property, scope);
        if (layout) { return accessEffectValue(property, 0, "", null, scope.parent.matchName); }
        return readJSXValue(jsxValueType(property), property.valueAtTime(scope.comp.time, true));
    }

    function getPropertyValueAtTime(property, time, options) {
        if (arguments.length < 2 || arguments.length > 3 || !finiteNumber(time) ||
            (typeof options !== "undefined" && (!options || typeof options.preExpression !== "boolean"))) {
            throw apiError("INVALID_ARGUMENT", "Expected (Property, time in seconds, optional {preExpression: boolean})");
        }
        var scope = liveProperty(property);
        if (propertyArbLayout(property, scope)) {
            if (options && !options.preExpression) {
                throw apiError("UNSUPPORTED_PROPERTY", "Custom Value sampling only supports pre-expression reads");
            }
            return accessEffectValue(property, 0, timeTicks(time), null, scope.parent.matchName);
        }
        return readJSXValue(jsxValueType(property), property.valueAtTime(time, !options || options.preExpression));
    }

    function requireStoredKey(property, index) {
        if (!integerInRange(index, 1, property.numKeys)) {
            throw apiError("KEY_NOT_FOUND", "Expected an existing one-based key index");
        }
    }

    function getPropertyValueAtKey(property, index) {
        if (arguments.length !== 2) { throw apiError("INVALID_ARGUMENT", "Expected (Property, key index)"); }
        var scope = liveProperty(property);
        if (propertyArbLayout(property, scope)) {
            return accessEffectValue(property, 1, keyNumber(index), null, scope.parent.matchName);
        }
        var type = jsxValueType(property);
        requireStoredKey(property, index);
        return readJSXValue(type, property.keyValue(index));
    }

    function menuItemsOrNull(property) {
        try {
            var items = property.propertyParameters;
            if (isArray(items)) { return items.slice(0); }
        } catch (notMenu) {}
        return null;
    }

    function validateMenuSelection(items, value) {
        if (!integerInRange(value, 1, items.length) || items[value - 1] === "(-") {
            throw apiError("INVALID_ARGUMENT", "Select a one-based menu item other than a separator");
        }
    }

    function writeInput(property, scope, type, value) {
        if (type === "OneD" && property.matchName === "ADBE Checkbox Control-0001" &&
            scope.parent && scope.parent.matchName === "ADBE Checkbox Control") {
            if (typeof value === "boolean") { value = value ? 1 : 0; }
            if (value !== 0 && value !== 1) { throw apiError("INVALID_ARGUMENT", "Expected a Checkbox value"); }
        }
        // AE's concrete layer classes do not necessarily pass instanceof Layer.
        if (type === "LAYER_INDEX" && value && typeof value === "object") {
            if (!isValid(value) || value.containingComp !== scope.comp ||
                !integerInRange(value.index, 1, scope.comp.numLayers) || scope.comp.layer(value.index) !== value) {
                throw apiError("INVALID_ARGUMENT", "The referenced layer must be in the target composition");
            }
            value = value.index;
        }
        if (!validJSXValue(type, value)) { throw apiError("INVALID_ARGUMENT", "Value does not match the JSX property type"); }
        if (type === "LAYER_INDEX" && value > scope.comp.numLayers) {
            throw apiError("INVALID_ARGUMENT", "The referenced layer index is outside the target composition");
        }
        if (type === "MASK_INDEX" && value > 0) {
            var masks = scope.layer.property("ADBE Mask Parade");
            if (!masks || value > masks.numProperties) {
                throw apiError("INVALID_ARGUMENT", "The referenced mask index is outside the target layer");
            }
        }
        if (type === "OneD" && property.isDropdownEffect) {
            var items = menuItemsOrNull(property);
            if (!items) { throw apiError("UNSUPPORTED_PROPERTY", "Cannot verify the Dropdown menu items"); }
            validateMenuSelection(items, value);
        }
        return value;
    }

    function ensureWritable(scope) {
        if (scope.layer.locked || scope.project.renderQueue.rendering) {
            throw apiError("PRECONDITION_FAILED", "Unlock the layer and wait for the Render Queue before writing");
        }
    }

    function jsxWrite(scope, label, action, undoGroup) {
        ensureWritable(scope);
        var group = undoGroup !== false;
        if (group) { app.beginUndoGroup(label); }
        try {
            return action();
        } catch (cause) {
            if (cause.code) { throw cause; }
            throw apiError("WRITE_NOT_CONFIRMED", String(cause.message || cause));
        } finally {
            if (group) { app.endUndoGroup(); }
        }
    }

    function requireValueWrite(property, staticOnly) {
        if (property.expressionEnabled || (staticOnly && property.numKeys !== 0)) {
            throw apiError("PRECONDITION_FAILED", staticOnly ?
                "Static writes require no keys or active expression" : "Disable the active expression before writing a key");
        }
        if (!staticOnly && !property.canVaryOverTime) {
            throw apiError("UNSUPPORTED_PROPERTY", "The property does not support keyframes");
        }
    }

    function samplesMatch(type, actual, expected) {
        if (type === "LAYER_INDEX" || type === "MASK_INDEX") { return actual === expected; }
        if (isArray(expected)) {
            for (var i = 0; i < expected.length; i++) {
                if (!samplesMatch("OneD", actual[i], expected[i])) { return false; }
            }
            return true;
        }
        return Math.abs(actual - expected) <= 0.000001 * Math.max(1, Math.abs(expected));
    }

    function confirmJSXWrite(type, observed, requested) {
        if (!validJSXValue(type, observed) || !samplesMatch(type, observed, requested)) {
            throw apiError("WRITE_NOT_CONFIRMED", "AE did not read back the requested value");
        }
        return isArray(observed) ? observed.slice(0) : observed;
    }

    function setPropertyValue(property, value) {
        if (arguments.length !== 2) { throw apiError("INVALID_ARGUMENT", "Expected (Property, value)"); }
        var scope = liveProperty(property);
        var layout = propertyArbLayout(property, scope);
        if (layout) { return setArbValue(property, scope, layout, 2, "", value); }
        var type = jsxValueType(property);
        requireValueWrite(property, true);
        var input = writeInput(property, scope, type, value);
        return jsxWrite(scope, "AExtendedScript Set Property", function () {
            property.setValue(input);
            return confirmJSXWrite(type, property.valueAtTime(scope.comp.time, true), input);
        });
    }

    function setPropertyValueAtKey(property, index, value) {
        if (arguments.length !== 3) { throw apiError("INVALID_ARGUMENT", "Expected (Property, key index, value)"); }
        var scope = liveProperty(property);
        var layout = propertyArbLayout(property, scope);
        if (layout) { return setArbValue(property, scope, layout, 4, keyNumber(index), value); }
        var type = jsxValueType(property);
        requireValueWrite(property, false);
        requireStoredKey(property, index);
        var input = writeInput(property, scope, type, value);
        var count = property.numKeys;
        var time = property.keyTime(index);
        return jsxWrite(scope, "AExtendedScript Edit Property Key", function () {
            property.setValueAtKey(index, input);
            if (property.numKeys !== count || property.keyTime(index) !== time) {
                throw apiError("WRITE_NOT_CONFIRMED", "The stored key time or count changed");
            }
            return confirmJSXWrite(type, property.keyValue(index), input);
        });
    }

    function jsxKeyAtTime(property, time) {
        if (!property.numKeys) { return 0; }
        var index = property.nearestKeyIndex(time);
        return Math.abs(property.keyTime(index) - time) <= 0.0000001 ? index : 0;
    }

    function gradientUnit(value) {
        if (!finiteNumber(value) || value < 0 || value > 1) {
            throw apiError("INVALID_ARGUMENT", "Gradient positions, midpoints, RGB and opacity must be finite numbers in [0, 1]");
        }
        return value;
    }

    function gradientPair(name, value) {
        return "<prop.pair>\n<key>" + name + "</key>\n" + value + "</prop.pair>\n";
    }

    function gradientList(value) { return "<prop.list>\n" + value + "</prop.list>\n"; }

    function gradientStopXML(stops, isColor) {
        if (!isArray(stops) || stops.length < 2 || stops.length > 64) {
            throw apiError("INVALID_ARGUMENT", "Provide 2 to 64 color stops and 2 to 64 alpha stops");
        }
        var pairs = {};
        var names = [];
        var previous = -1;
        for (var i = 0; i < stops.length; i++) {
            var stop = stops[i];
            if (!stop || typeof stop !== "object") { throw apiError("INVALID_ARGUMENT", "Expected a gradient stop"); }
            var position = gradientUnit(stop.position);
            if (position < previous) { throw apiError("INVALID_ARGUMENT", "Gradient stops must be ordered by position"); }
            previous = position;
            var numbers = [position, gradientUnit(stop.midpoint)];
            if (isColor) {
                if (!isArray(stop.color) || stop.color.length !== 3) {
                    throw apiError("INVALID_ARGUMENT", "A color stop requires an RGB triple");
                }
                numbers.push(gradientUnit(stop.color[0]), gradientUnit(stop.color[1]), gradientUnit(stop.color[2]), 1);
            } else {
                numbers.push(gradientUnit(stop.opacity));
            }
            var values = [];
            for (var n = 0; n < numbers.length; n++) { values.push("<float>" + numbers[n] + "</float>\n"); }
            var name = "Stop-" + i;
            names.push(name);
            pairs[name] = gradientPair(name, gradientList(gradientPair(isColor ? "Stops Color" : "Stops Alpha",
                "<array>\n<array.type><float/></array.type>\n" + values.join("") + "</array>\n")));
        }
        // AE orders these XML map keys lexicographically, even for 10+ stops.
        names.sort();
        var result = [];
        for (var j = 0; j < names.length; j++) { result.push(pairs[names[j]]); }
        return gradientPair("Stops List", gradientList(result.join(""))) +
            gradientPair("Stops Size", "<int type='unsigned' size='32'>" + stops.length + "</int>\n");
    }

    function gradientXML(value) {
        if (!value || typeof value !== "object") { throw apiError("INVALID_ARGUMENT", "Expected a gradient stop record"); }
        var alpha = gradientPair("Alpha Stops", gradientList(gradientStopXML(value.alphaStops, false)));
        var color = gradientPair("Color Stops", gradientList(gradientStopXML(value.colorStops, true)));
        return "<?xml version='1.0'?>\n<prop.map version='4'>\n" +
            gradientList(gradientPair("Gradient Color Data", gradientList(alpha + color))) + "</prop.map>\n";
    }

    function gradientPath(property, layer) {
        var path = [];
        var node = property;
        while (node && node !== layer && path.length < 24) {
            var parent = node.parentProperty;
            var index = -1;
            if (parent && parent.propertyType === PropertyType.INDEXED_GROUP) { index = node.propertyIndex - 1; }
            path.unshift({ name: node.matchName, index: index });
            node = parent;
        }
        if (node !== layer || propertyTypeName(property) !== "NO_VALUE") {
            throw apiError("UNSUPPORTED_PROPERTY", "Expected a supported gradient Colors property");
        }
        if (path.length === 3 && path[0].name === "ADBE Layer Styles" &&
            path[1].name === "gradientFill/enabled" && path[2].name === "gradientFill/gradient" &&
            path[0].index === -1 && path[1].index === -1 && path[2].index === -1) {
            if (!property.parentProperty.enabled) {
                throw apiError("PRECONDITION_FAILED", "Add and enable Gradient Overlay before writing its Colors");
            }
            return path;
        }
        var paint = path.length - 2;
        if (paint < 1 || paint % 2 !== 1 ||
            path[0].name !== "ADBE Root Vectors Group" || path[0].index !== -1 ||
            (path[paint].name !== "ADBE Vector Graphic - G-Fill" && path[paint].name !== "ADBE Vector Graphic - G-Stroke") ||
            path[paint].index < 0 || property.matchName !== "ADBE Vector Grad Colors" ||
            path[paint + 1].index !== -1) {
            throw apiError("UNSUPPORTED_PROPERTY", "Expected Colors from a Shape Gradient Fill, Stroke, or Layer Style Gradient Overlay");
        }
        for (var i = 1; i < paint; i += 2) {
            if (path[i].name !== "ADBE Vector Group" || path[i].index < 0 ||
                path[i + 1].name !== "ADBE Vectors Group" || path[i + 1].index !== -1) {
                throw apiError("UNSUPPORTED_PROPERTY", "The Shape gradient has an unsupported Contents path");
            }
        }
        return path;
    }

    function resolveGradientPath(layer, path) {
        var node = layer;
        for (var i = 0; node && i < path.length; i++) {
            var segment = path[i];
            if (segment.index < 0) { node = node.property(segment.name); }
            else { node = node.property(segment.index + 1); }
            if (!node || node.matchName !== segment.name) {
                throw apiError("WRITE_NOT_CONFIRMED", "The preset did not preserve the target path");
            }
        }
        return node;
    }

    function ffxInteger(value) {
        return String.fromCharCode((value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255);
    }

    function ffxBytes(hex) {
        var bytes = [];
        for (var i = 0; i < hex.length; i += 2) { bytes.push(String.fromCharCode(parseInt(hex.substr(i, 2), 16))); }
        return bytes.join("");
    }

    function ffxChunk(tag, data) {
        return tag + ffxInteger(data.length) + data + (data.length % 2 ? "\x00" : "");
    }

    function ffxList(tag, data) { return ffxChunk("LIST", tag + data); }

    function ffxPath(path) {
        var entries = [];
        var zeroes = new Array(41).join("\x00");
        for (var i = 0; i < path.length; i++) {
            var entry = path[i];
            entries.push(ffxList("tdsi", ffxChunk("tdix", ffxInteger(entry.index)) +
                ffxChunk("tdmn", entry.name + zeroes.substring(entry.name.length))));
        }
        return ffxList("tdsp", ffxChunk("tdot", ffxInteger(-1)) +
            ffxChunk("tdpl", ffxInteger(path.length)) + entries.join(""));
    }

    // AE 26.5x89 exports the same Colors-only metadata for Shape gradients and Gradient Overlay.
    // The zero-time single key is placed at the current composition time by AE.
    function gradientFFX(path, xml, keyed) {
        var head = ffxBytes("00000003000000610000000a01000000");
        var settings = ffxBytes("0000000100000001000000000000600000180000000000040001000100f000a0" +
            "3ff00000000000003ff000000000000000000000ffffffff");
        var name = ffxChunk("tdsn", ffxChunk("Utf8", "Colors"));
        var metadata;
        var sample;
        if (keyed) {
            metadata = "db99000100060000ffffffff000060003f1a36e2eb1c432d3ff0000000000000" +
                "3ff00000000000003ff00000000000003ff00000000000000001000800000000" +
                "0000000001000000000000000000000000000000000000000000000000000000" +
                "00000000000000000000000000000000000000000000000000000000";
            var keyHeader = ffxBytes("00d00bee00000000000000010000000100000040000000040000000100000004" +
                "0000000000000000000000000000000000000000");
            var keyData = ffxBytes("000000000101000100000000000000003ff00000000000000000000000000000" +
                "0000000000000000000000000000000000000000000000000000000000000000");
            sample = ffxList("list", ffxChunk("lhd3", keyHeader) + ffxChunk("ldat", keyData));
        } else {
            metadata = "db99000100070000ffffffff000060003f1a36e2eb1c432d3ff0000000000000" +
                "3ff00000000000003ff00000000000003ff00000000000000001000800000000" +
                "0000000000000000000000000000000100000000000000000000000000000000" +
                "00000000000000000000000000000000000000000000000000000000";
            sample = ffxChunk("cdat", ffxInteger(0));
        }
        var stream = ffxList("tdbs", ffxChunk("tdsb", ffxInteger(1)) + name + ffxChunk("tdb4", ffxBytes(metadata)) + sample);
        var end = ffxPath([{ name: "ADBE End of path sentinel", index: -1 }]);
        var data = ffxList("GCst", stream + ffxList("GCky", ffxChunk("Utf8", xml)));
        return ffxChunk("RIFX", "FaFX" + ffxChunk("head", head) +
            ffxList("besc", ffxChunk("beso", settings) + ffxPath(path) + name + end + data));
    }

    var gradientPresetNumber = 0;

    function withGradientPreset(bytes, action) {
        var folder;
        do {
            gradientPresetNumber++;
            folder = new Folder(Folder.temp.fsName + "/AExtendedScript-gradient-" +
                new Date().getTime() + "-" + gradientPresetNumber);
        } while (folder.exists);
        if (!folder.create()) { throw apiError("PRECONDITION_FAILED", "Could not create a temporary gradient preset directory"); }
        var file = new File(folder.fsName + "/colors.ffx");
        try {
            file.encoding = "BINARY";
            if (!file.open("w")) { throw apiError("PRECONDITION_FAILED", "Could not open the temporary gradient preset"); }
            var written;
            var closed;
            try { written = file.write(bytes); } finally { closed = file.close(); }
            if (!written || !closed || file.length !== bytes.length) {
                throw apiError("PRECONDITION_FAILED", "Could not write the complete temporary gradient preset");
            }
            return action(file);
        } finally {
            var removed = !file.exists || file.remove();
            if (!folder.remove() || !removed) {
                throw apiError("PRESET_CLEANUP_FAILED", "Could not remove temporary gradient preset " + folder.fsName);
            }
        }
    }

    function gradientKeyState(property, index) {
        return { incoming: property.keyInInterpolationType(index), outgoing: property.keyOutInterpolationType(index),
            inEase: property.keyInTemporalEase(index), outEase: property.keyOutTemporalEase(index),
            continuous: property.keyTemporalContinuous(index), autoBezier: property.keyTemporalAutoBezier(index),
            label: isCC2019() ? null : property.keyLabel(index) };
    }

    function sameGradientEase(first, second) {
        return first.length === 1 && second.length === 1 &&
            Math.abs(first[0].speed - second[0].speed) <= 0.000001 &&
            Math.abs(first[0].influence - second[0].influence) <= 0.000001;
    }

    function restoreGradientKey(property, index, state) {
        var actual = gradientKeyState(property, index);
        if (!sameGradientEase(actual.inEase, state.inEase) || !sameGradientEase(actual.outEase, state.outEase)) {
            property.setTemporalEaseAtKey(index, state.inEase, state.outEase);
        }
        property.setInterpolationTypeAtKey(index, state.incoming, state.outgoing);
        var bezier = KeyframeInterpolationType.BEZIER;
        if (state.incoming === bezier && state.outgoing === bezier) {
            property.setTemporalContinuousAtKey(index, state.continuous);
            property.setTemporalAutoBezierAtKey(index, state.autoBezier);
        }
        if (state.label !== null) { property.setLabelAtKey(index, state.label); }
        actual = gradientKeyState(property, index);
        if (actual.incoming !== state.incoming || actual.outgoing !== state.outgoing || actual.label !== state.label ||
            actual.continuous !== state.continuous || actual.autoBezier !== state.autoBezier ||
            !sameGradientEase(actual.inEase, state.inEase) || !sameGradientEase(actual.outEase, state.outEase)) {
            throw apiError("WRITE_NOT_CONFIRMED", "AE did not preserve the edited key's interpolation, ease or label");
        }
    }

    function clearGradientSelection(comp) {
        var properties = comp.selectedProperties;
        var layers = comp.selectedLayers;
        for (var i = properties.length - 1; i >= 0; i--) { properties[i].selected = false; }
        for (var j = layers.length - 1; j >= 0; j--) { layers[j].selected = false; }
    }

    function gradientSelection(comp, target) {
        var layers = comp.selectedLayers;
        var properties = comp.selectedProperties;
        var keys = [];
        var targetIncluded = false;
        for (var i = 0; i < properties.length; i++) {
            var property = properties[i];
            // AE can return a different wrapper for the same selected property.
            if (property == target) { targetIncluded = true; }
            if (!(property instanceof Property)) { continue; }
            var selected = property.selectedKeys;
            var times = [];
            for (var k = 0; k < selected.length; k++) { times.push(property.keyTime(selected[k])); }
            keys.push({ property: property, times: times });
        }
        // Applying a keyed preset can change selected keys even on an initially deselected target.
        if (!targetIncluded) { keys.push({ property: target, times: [] }); }
        return { layers: layers, properties: properties, keys: keys };
    }

    function restoreGradientSelection(comp, original, target, current) {
        clearGradientSelection(comp);
        for (var i = 0; i < original.layers.length; i++) { original.layers[i].selected = true; }
        for (var j = 0; j < original.properties.length; j++) {
            var property = original.properties[j];
            if (property == target) { property = current; }
            property.selected = true;
        }
        for (var k = 0; k < original.keys.length; k++) {
            var item = original.keys[k];
            var leaf = item.property;
            if (leaf == target) { leaf = current; }
            var now = leaf.selectedKeys;
            for (var n = 0; n < now.length; n++) { leaf.setSelectedAtKey(now[n], false); }
            for (var t = 0; t < item.times.length; t++) {
                var index = jsxKeyAtTime(leaf, item.times[t]);
                if (index) { leaf.setSelectedAtKey(index, true); }
            }
        }
    }

    function applyGradientPreset(property, value, options) {
        if (arguments.length !== 3 || !options || options.allowPreset !== true ||
            (options.mode !== "static" && options.mode !== "insert" && options.mode !== "update")) {
            throw apiError("INVALID_ARGUMENT", "Use {allowPreset: true, mode: 'static', 'insert', or 'update'}");
        }
        var undoGroup = options.undoGroup;
        if (typeof undoGroup !== "undefined" && typeof undoGroup !== "boolean") {
            throw apiError("INVALID_ARGUMENT", "undoGroup must be a boolean");
        }
        var scope = liveProperty(property);
        var path = gradientPath(property, scope.layer);
        compProject();
        ensureWritable(scope);
        var comp = scope.comp;
        var originalTime = comp.time;
        var keyed = options.mode !== "static";
        var time = options.time;
        if (scope.project.activeItem !== comp || !app.activeViewer || app.activeViewer.type !== ViewerType.VIEWER_COMPOSITION) {
            throw apiError("PRECONDITION_FAILED", "Open the target composition in the active Composition viewer");
        }
        if (!keyed && (property.numKeys || typeof time !== "undefined")) {
            throw apiError("PRECONDITION_FAILED", "Static preset writes require an unanimated gradient and no time option");
        }
        if (keyed && (!finiteNumber(time) || time < 0 || time >= comp.duration ||
            Math.abs(Math.round(time / comp.frameDuration) * comp.frameDuration - time) > 0.0000001)) {
            throw apiError("INVALID_ARGUMENT", "Choose a frame-aligned key time within the composition");
        }
        var index = keyed ? jsxKeyAtTime(property, time) : 0;
        if (options.mode === "insert" && index) { throw apiError("KEY_ALREADY_EXISTS", "A key exists at the requested time"); }
        if (options.mode === "update" && !index) { throw apiError("KEY_NOT_FOUND", "There is no key at the requested time"); }
        var xml = gradientXML(value);
        var prior = probeGradient(property);
        if (prior.keyCountError || prior.keyCount !== property.numKeys || prior.streamTypeName !== "NO_DATA") {
            throw apiError("PRECONDITION_FAILED", "Native gradient key metadata could not be verified");
        }
        var oldTimes = [];
        for (var i = 1; i <= property.numKeys; i++) { oldTimes.push(property.keyTime(i)); }
        var expected = oldTimes.slice(0);
        if (keyed && !index) {
            expected.push(time);
            expected.sort(function (a, b) { return a - b; });
        }
        var keyState = index ? gradientKeyState(property, index) : null;
        var selection = gradientSelection(comp, property);
        return withGradientPreset(gradientFFX(path, xml, keyed), function (file) {
            return jsxWrite(scope, "AExtendedScript Gradient " + options.mode, function () {
                var current = property;
                var observedIndex = 0;
                try {
                    clearGradientSelection(comp);
                    scope.layer.selected = true;
                    property.selected = true;
                    if (comp.selectedLayers.length !== 1 || comp.selectedLayers[0] !== scope.layer ||
                        comp.selectedProperties.length !== 1 || comp.selectedProperties[0] != property) {
                        throw apiError("PRECONDITION_FAILED", "Could not isolate the target Colors selection");
                    }
                    if (keyed && comp.time !== time) { comp.time = time; }
                    scope.layer.applyPreset(file);
                    current = resolveGradientPath(scope.layer, path);
                    if (current.numKeys !== expected.length) {
                        throw apiError("WRITE_NOT_CONFIRMED", "The preset did not produce the expected key count");
                    }
                    for (var k = 0; k < expected.length; k++) {
                        if (Math.abs(current.keyTime(k + 1) - expected[k]) > 0.0000001) {
                            throw apiError("WRITE_NOT_CONFIRMED", "The preset changed the gradient key times");
                        }
                    }
                    if (keyed) { observedIndex = jsxKeyAtTime(current, time); }
                    if (keyState) { restoreGradientKey(current, observedIndex, keyState); }
                } finally {
                    try { if (comp.time !== originalTime) { comp.time = originalTime; } }
                    finally { restoreGradientSelection(comp, selection, property, current); }
                }
                return { backend: "ffx", operation: options.mode, valueVerification: "snapshotRequired",
                    keyCount: current.numKeys, keyIndex: observedIndex, time: keyed ? time : null };
            }, undoGroup);
        });
    }

    function setPropertyValueAtTime(property, time, value, options) {
        var mode = options && options.keyMode;
        if (arguments.length !== 4 || !finiteNumber(time) || (mode !== "insert" && mode !== "update" && mode !== "upsert")) {
            throw apiError("INVALID_ARGUMENT", "Expected (Property, time, value, {keyMode: 'insert', 'update', or 'upsert'})");
        }
        var scope = liveProperty(property);
        if (time < 0 || time >= scope.comp.duration) {
            throw apiError("INVALID_ARGUMENT", "Choose a key time within the composition");
        }
        var layout = propertyArbLayout(property, scope);
        if (layout) {
            var operation = mode === "insert" ? 3 : (mode === "update" ? 5 : 6);
            return setArbValue(property, scope, layout, operation, timeTicks(time), value);
        }
        var index = jsxKeyAtTime(property, time);
        if (index && mode === "insert") { throw apiError("KEY_ALREADY_EXISTS", "A key exists at the requested time"); }
        if (index) { return setPropertyValueAtKey(property, index, value); }
        if (mode === "update") { throw apiError("KEY_NOT_FOUND", "There is no key at the requested time"); }
        var type = jsxValueType(property);
        requireValueWrite(property, false);
        var input = writeInput(property, scope, type, value);
        var expectedCount = property.numKeys + 1;
        return jsxWrite(scope, "AExtendedScript Insert Property Key", function () {
            property.setValueAtTime(time, input);
            var inserted = jsxKeyAtTime(property, time);
            if (!inserted || property.numKeys !== expectedCount) {
                throw apiError("WRITE_NOT_CONFIRMED", "AE did not report a new key at the requested time");
            }
            return confirmJSXWrite(type, property.keyValue(inserted), input);
        });
    }

    function expressionState(property) {
        if (!property.canSetExpression) {
            throw apiError("UNSUPPORTED_PROPERTY", "The property does not support expressions");
        }
        return { text: property.expression, enabled: property.expressionEnabled, error: property.expressionError };
    }

    function getPropertyExpression(property) {
        if (arguments.length !== 1) { throw apiError("INVALID_ARGUMENT", "Expected one Property"); }
        liveProperty(property);
        return expressionState(property);
    }

    function setPropertyExpression(property, text, options) {
        if (arguments.length < 2 || arguments.length > 3 || typeof text !== "string" ||
            (typeof options !== "undefined" && (!options || typeof options.enabled !== "boolean")) ||
            (options && options.enabled && text === "")) {
            throw apiError("INVALID_ARGUMENT", "Expected expression text and optional {enabled: boolean}");
        }
        var scope = liveProperty(property);
        expressionState(property);
        var enabled = options ? options.enabled : text !== "";
        return jsxWrite(scope, "AExtendedScript Set Property Expression", function () {
            if (property.expression !== text) { property.expression = text; }
            if (property.expressionError) { throw apiError("WRITE_NOT_CONFIRMED", property.expressionError); }
            if (property.expressionEnabled !== enabled) { property.expressionEnabled = enabled; }
            var state = expressionState(property);
            if (state.text !== text || state.enabled !== enabled || state.error) {
                throw apiError("WRITE_NOT_CONFIRMED", state.error || "The expression state did not match");
            }
            return state;
        });
    }

    function getPropertyMenuItems(property) {
        if (arguments.length !== 1) { throw apiError("INVALID_ARGUMENT", "Expected one menu Property"); }
        liveProperty(property);
        var items = menuItemsOrNull(property);
        if (!items) { throw apiError("UNSUPPORTED_PROPERTY", "AE did not expose the menu items"); }
        return items;
    }

    function setPropertyMenuItems(property, items, options) {
        if (arguments.length < 2 || arguments.length > 3 || !isArray(items) || !items.length ||
            (typeof options !== "undefined" && (!options || !integerInRange(options.selection, 1, items.length)))) {
            throw apiError("INVALID_ARGUMENT", "Expected menu items and optional {selection: one-based index}");
        }
        for (var i = 0; i < items.length; i++) {
            if (typeof items[i] !== "string" || !items[i].length || /[\\\x00-\x1f]/.test(items[i])) {
                throw apiError("INVALID_ARGUMENT", "Menu items must be nonempty strings without backslashes or controls");
            }
            for (var j = 0; j < i; j++) {
                if (items[i] === items[j]) { throw apiError("INVALID_ARGUMENT", "Duplicate menu item"); }
            }
        }
        var scope = liveProperty(property);
        if (!property.isDropdownEffect || typeof property.setPropertyParameters !== "function") {
            throw apiError("UNSUPPORTED_PROPERTY", "Only the Dropdown Menu Control's Menu can replace its items");
        }
        requireValueWrite(property, true);
        var requested = options ? options.selection : property.valueAtTime(scope.comp.time, true);
        validateMenuSelection(items, requested);
        return jsxWrite(scope, "AExtendedScript Set Dropdown Items", function () {
            var updated = property.setPropertyParameters(items);
            var actual = updated && menuItemsOrNull(updated);
            if (!actual || actual.length !== items.length) {
                throw apiError("WRITE_NOT_CONFIRMED", "AE did not return the replacement menu");
            }
            for (var k = 0; k < items.length; k++) {
                if (actual[k] !== items[k]) {
                    throw apiError("WRITE_NOT_CONFIRMED", "A menu item did not round-trip in AE's current code page");
                }
            }
            if (updated.value !== requested) { updated.setValue(requested); }
            if (updated.value !== requested) {
                throw apiError("WRITE_NOT_CONFIRMED", "AE did not retain the requested menu selection");
            }
            return updated;
        });
    }

    function validRecordName(value) {
        return typeof value === "string" && value.length > 0 && value.length <= 256 &&
            !/[\x00-\x1f]/.test(value);
    }

    function decodeSample(sample) {
        if (Object.prototype.toString.call(sample) === "[object Object]") {
            if (sample.kind === "static") { return {kind: "static"}; }
            if (sample.kind === "evaluated" && finiteNumber(sample.time) && sample.preExpression === true) {
                return {kind: "evaluated", time: sample.time, preExpression: true};
            }
            if (sample.kind === "key" && finiteNumber(sample.time) && integerInRange(sample.index, 1, 2147483647)) {
                return {kind: "key", time: sample.time, index: sample.index};
            }
        }
        throw apiError("INVALID_RECORD", "Invalid Property sample metadata");
    }

    function decodeProperty(record) {
        if (arguments.length !== 1 || Object.prototype.toString.call(record) !== "[object Object]" ||
            record.schemaVersion !== 1 || !validRecordName(record.propertyMatchName) ||
            (record.parentMatchName !== null && !validRecordName(record.parentMatchName))) {
            throw apiError("INVALID_RECORD", "Expected a version 1 Property record");
        }
        var sample = decodeSample(record.sample);
        var effect = record.domain === "effect";
        if (effect ? !validRecordName(record.effectMatchName) || record.paramTypeStatus !== "verified" ||
            record.paramTypeName !== paramTypeName(record.paramType) || record.parentMatchName !== record.effectMatchName ||
            typeof record.paramType !== "number" || typeof record.streamType !== "number" ||
            !isFinite(record.streamType) || record.streamType < 0 || Math.floor(record.streamType) !== record.streamType :
            record.domain !== "layer" || record.effectMatchName !== null || record.paramType !== null ||
            record.paramTypeName !== null || record.paramTypeStatus !== "notApplicable" || record.streamType !== null) {
            throw apiError("INVALID_RECORD", "Invalid Property record type metadata");
        }
        var codec = propertyCodec(record);
        if (!codec || record.valueKind !== codec[0] || record.codec !== codec[1] || record.unit !== codec[2]) {
            throw apiError("INVALID_RECORD", "The codec or units do not match the Property record type");
        }
        var value = record.value;
        var validValue;
        var layout = recordArbLayout(record);
        if (layout) {
            if (record.layout !== layout.id) { throw apiError("INVALID_RECORD", "Invalid Custom Value layout"); }
            try { value = prepareArbData(layout, value).value; }
            catch (error) { throw apiError("INVALID_RECORD", error.message); }
        } else if (typeof record.layout !== "undefined") {
            throw apiError("INVALID_RECORD", "Unexpected Custom Value layout");
        }
        // Use explicit branches because ExtendScript mis-evaluates typeof in a chained conditional.
        if (layout) {
            validValue = true;
        } else if (codec[0] === "boolean") {
            validValue = typeof value === "boolean";
        } else if (codec[0] === "integer") {
            validValue = integerInRange(value, codec[1] === "pf.popup.v1" ? 1 : -2147483648, 2147483647);
        } else {
            validValue = validJSXValue(record.propertyValueType, value);
        }
        if (!validValue) { throw apiError("INVALID_RECORD", "Invalid typed Property sample"); }

        var decoded = {
            schemaVersion: 1,
            domain: record.domain,
            effectMatchName: record.effectMatchName,
            propertyMatchName: record.propertyMatchName,
            parentMatchName: record.parentMatchName,
            propertyValueType: record.propertyValueType,
            paramType: record.paramType,
            paramTypeName: record.paramTypeName,
            paramTypeStatus: record.paramTypeStatus,
            streamType: record.streamType,
            streamTypeName: effect ? streamTypes[record.streamType] || null : null,
            valueKind: codec[0],
            codec: codec[1],
            unit: codec[2],
            backend: layout ? "aegp" : "extendscript",
            sample: sample,
            value: isArray(value) ? value.slice(0) : value
        };
        if (layout) { decoded.layout = layout.id; }
        if (typeof record.menuItems !== "undefined") {
            if (codec[1] !== "pf.popup.v1" || !isArray(record.menuItems) || !record.menuItems.length) {
                throw apiError("INVALID_RECORD", "Invalid menu context");
            }
            for (var i = 0; i < record.menuItems.length; i++) {
                if (typeof record.menuItems[i] !== "string") { throw apiError("INVALID_RECORD", "Invalid menu label"); }
            }
            try { validateMenuSelection(record.menuItems, value); }
            catch (invalid) { throw apiError("INVALID_RECORD", invalid.message); }
            decoded.menuItems = record.menuItems.slice(0);
        }
        return decoded;
    }

    function encodeProperty(property, options) {
        var mode = options && options.sample;
        if (arguments.length < 1 || arguments.length > 2 ||
            (typeof options !== "undefined" &&
                (Object.prototype.toString.call(options) !== "[object Object]" ||
                    (mode !== "current" && mode !== "static" && mode !== "key")))) {
            throw apiError("INVALID_ARGUMENT", "Choose a current, static, or stored key sample");
        }
        var info = describeProperty(property);
        requireVerifiedType(info);
        if (!info.codec) { throw apiError("UNSUPPORTED_PROPERTY", "No typed record codec for this Property"); }
        var layout = recordArbLayout(info);
        var value, time;
        if (mode === "key") {
            var index = options.index;
            value = getPropertyValueAtKey(property, index);
            time = layout ? value.time : property.keyTime(index);
            info.sample = {kind: "key", time: time, index: index};
        } else {
            if (mode === "static" && (property.numKeys || property.expressionEnabled)) {
                throw apiError("PRECONDITION_FAILED", "A static sample requires no keys or active expression");
            }
            value = getPropertyValue(property);
            time = layout ? value.time : liveProperty(property).comp.time;
            info.sample = mode === "static" ? {kind: "static"} : {kind: "evaluated", time: time, preExpression: true};
        }
        if (info.valueKind === "boolean") {
            if (value !== 0 && value !== 1) { throw apiError("UNSUPPORTED_PROPERTY", "Invalid live Checkbox value"); }
            value = value === 1;
        }
        info.schemaVersion = 1;
        info.value = layout ? arbLogicalValue(layout, value) : value;
        if (info.codec === "pf.popup.v1") {
            var menu = menuItemsOrNull(property);
            if (menu && integerInRange(value, 1, menu.length) && menu[value - 1] !== "(-") {
                info.menuItems = menu;
            }
        }
        return decodeProperty(info);
    }

    function requireVerifiedType(info) {
        if (info.paramTypeStatus === "unknown") { throw apiError("TYPE_UNVERIFIED", info.metadataError.message); }
    }

    function applyProperty(property, record, options) {
        if (arguments.length < 2 || arguments.length > 3 ||
            (typeof options !== "undefined" && Object.prototype.toString.call(options) !== "[object Object]")) {
            throw apiError("INVALID_ARGUMENT", "Expected (Property, record, optional key destination)");
        }
        var decoded = decodeProperty(record);
        var info = describeProperty(property);
        requireVerifiedType(info);
        if (!info.codec) { throw apiError("UNSUPPORTED_PROPERTY", "No typed record codec for the target Property"); }
        if (info.domain !== decoded.domain || info.propertyValueType !== decoded.propertyValueType ||
            info.paramType !== decoded.paramType || info.streamType !== decoded.streamType ||
            info.codec !== decoded.codec || info.unit !== decoded.unit ||
            (info.domain === "layer" && (info.propertyMatchName !== decoded.propertyMatchName ||
                info.parentMatchName !== decoded.parentMatchName)) ||
            (info.layout && (info.layout !== decoded.layout || info.effectMatchName !== decoded.effectMatchName ||
                info.propertyMatchName !== decoded.propertyMatchName))) {
            throw apiError("TYPE_MISMATCH", "The typed record is incompatible with the target Property");
        }
        if (info.codec === "pf.popup.v1") {
            var targetItems = menuItemsOrNull(property);
            if (!decoded.menuItems || !targetItems || targetItems.length !== decoded.menuItems.length) {
                throw apiError("TYPE_MISMATCH", "Applying a popup selection requires matching menu items");
            }
            for (var i = 0; i < targetItems.length; i++) {
                if (targetItems[i] !== decoded.menuItems[i]) {
                    throw apiError("TYPE_MISMATCH", "The target menu items differ from the record");
                }
            }
        }
        var value = decoded.value;
        if (decoded.valueKind === "boolean") { value = value ? 1 : 0; }
        if (typeof value === "number" && ((property.hasMin && value < property.minValue) ||
            (property.hasMax && value > property.maxValue))) {
            throw apiError("INVALID_ARGUMENT", "The record value is outside the target Property limits");
        }
        if (!options) { return setPropertyValue(property, value); }
        if (typeof options.keyIndex !== "undefined" && typeof options.time === "undefined" &&
            typeof options.keyMode === "undefined") {
            return setPropertyValueAtKey(property, options.keyIndex, value);
        }
        if (typeof options.keyIndex === "undefined" && typeof options.time !== "undefined") {
            return setPropertyValueAtTime(property, options.time, value, {keyMode: options.keyMode});
        }
        throw apiError("INVALID_ARGUMENT", "Specify a key index or a time with an explicit key mode");
    }

    // Live layouts confirmed by comparisons with AE-saved aRbp payloads.
    var customValueLayouts = {
        "ADBE CurvesCustom": {property: "ADBE CurvesCustom-0001", id: "curves.points.le", size: 1644,
            prefix: "01000100", codec: "arb.curves.points.v1", entry: "accessCurves", version: "0.6.0",
            decode: parseCurveChannels, packet: curvePacket},
        "ADBE Easy Levels2": {property: "ADBE Easy Levels2-0002", id: "levels.le", size: 108,
            prefix: "a7100f0001000000", codec: "arb.levels.v1", entry: "accessLevels", version: "0.7.0",
            decode: parseLevelChannels, packet: levelsPacket},
        "ADBE HUE SATURATION": {property: "ADBE HUE SATURATION-0003", id: "hue-saturation.le", size: 180,
            prefix: "", codec: "arb.hue-saturation.v1", entry: "accessHueSaturation", version: "0.8.0",
            decode: parseHueFields, packet: huePacket}
    };

    function arbLayout(effectName, propertyName) {
        var layout = customValueLayouts[effectName];
        return layout && layout.property === propertyName ? layout : null;
    }

    function recordArbLayout(info) {
        return info.domain === "effect" && info.propertyValueType === "CUSTOM_VALUE" &&
            info.paramTypeStatus === "verified" && info.paramType === 11 && info.streamType === 7 &&
            info.parentMatchName === info.effectMatchName ? arbLayout(info.effectMatchName, info.propertyMatchName) : null;
    }

    function propertyArbLayout(property, scope) {
        var parent = scope.parent;
        if (property.propertyValueType !== PropertyValueType.CUSTOM_VALUE || !parent || !parent.isEffect ||
            !parent.parentProperty || parent.parentProperty.matchName !== "ADBE Effect Parade") {
            return null;
        }
        return arbLayout(parent.matchName, property.matchName);
    }

    function customProperty(property) {
        var project = compProject();
        var isProperty;
        var effect, parade, layer, comp, effectIndex, effectName, paramName, compId;
        try {
            isProperty = property instanceof Property;
            if (isProperty && isValid(property)) {
                if (property.propertyValueType !== PropertyValueType.CUSTOM_VALUE) {
                    throw apiError("UNSUPPORTED_PROPERTY", "Expected a CUSTOM_VALUE effect parameter");
                }
                effect = property.propertyGroup(1);
                parade = effect && effect.parentProperty;
                if (!effect || !effect.isEffect || !parade || parade.matchName !== "ADBE Effect Parade") {
                    throw apiError("UNSUPPORTED_PROPERTY", "Expected a direct parameter of a layer effect");
                }
                layer = parade.propertyGroup(1);
                comp = layer && layer.containingComp;
                if (currentLayer(project, comp, layer)) {
                    effectIndex = effect.propertyIndex - 1;
                    effectName = effect.matchName;
                    paramName = property.matchName;
                    compId = comp.id;
                }
            }
        } catch (cause) {
            if (cause.code === "UNSUPPORTED_PROPERTY") { throw cause; }
        }
        if (isProperty === false) {
            throw apiError("INVALID_ARGUMENT", "Expected a Custom Value Property");
        }
        if (!compId) { throw apiError("PROPERTY_NOT_FOUND", "Use a valid effect parameter from the current project"); }
        var layout = arbLayout(effectName, paramName);
        if (!layout) {
            throw apiError("UNSUPPORTED_PROPERTY", "The Inspector supports Curves, Levels, and Hue/Saturation");
        }
        if (project.renderQueue.rendering) {
            throw apiError("PRECONDITION_FAILED", "Wait for the Render Queue to finish before accessing a Custom Value");
        }
        return {
            compId: compId, layerId: nativeLayerId(comp, layer), effectIndex: effectIndex,
            effectName: effectName, paramName: paramName, layout: layout
        };
    }

    function timeTicks(time) {
        if (typeof time !== "number" || !isFinite(time) || Math.abs(time) > 21474.83647) {
            throw apiError("INVALID_ARGUMENT", "Expected a finite composition time in seconds within +/-21474.83647");
        }
        return String(Math.round(time * 100000));
    }

    function inspectCustomValue(property, time) {
        if (arguments.length < 1 || arguments.length > 2) {
            throw apiError("INVALID_ARGUMENT", "inspect expects (Property, optional comp time in seconds)");
        }
        var target = customProperty(property);
        var ticks = typeof time === "undefined" ? "" : timeTicks(time);
        var library = requireBridge();
        if (typeof library.inspectCustomValue !== "function") {
            throw apiError("BRIDGE_UNAVAILABLE", "Install the AExtendedScript 0.5.0 binary and restart After Effects");
        }
        var result;
        try {
            result = library.inspectCustomValue(String(target.compId), String(target.layerId), String(target.effectIndex),
                target.effectName, target.paramName, ticks);
        } catch (cause) {
            throw apiError("NATIVE_OPERATION_FAILED", String(cause.message || cause));
        }
        if (typeof result !== "string" || result === "") {
            throw apiError("NATIVE_OPERATION_FAILED", library.getLastError() || "Empty Custom Value result");
        }
        var fields = result.split("|");
        var byteLength = Number(fields[5]);
        if (fields.length !== 8 || !/^-?\d+$/.test(fields[0]) || !/^[1-9]\d*$/.test(fields[1]) ||
            !/^[1-9]\d*$/.test(fields[2]) || !/^\d+$/.test(fields[3]) || fields[4] !== "11" ||
            !/^[1-9]\d*$/.test(fields[5]) || byteLength > 65536 || fields[6].length !== 2 * Math.min(12, byteLength) ||
            !/^[0-9a-f]+$/.test(fields[6]) || fields[7].length !== Math.ceil(byteLength / 3) * 4 ||
            !new RegExp("^[A-Za-z0-9+/]+={0,2}$").test(fields[7])) {
            throw apiError("NATIVE_OPERATION_FAILED", "Invalid Custom Value result");
        }
        return {
            effectMatchName: target.effectName,
            propertyMatchName: target.paramName,
            propertyValueType: "CUSTOM_VALUE",
            streamType: "ARB",
            paramType: Number(fields[4]),
            compId: target.compId,
            layerId: target.layerId,
            effectIndex: target.effectIndex,
            paramIndex: Number(fields[2]),
            keyCount: Number(fields[3]),
            time: Number(fields[0]) / Number(fields[1]),
            timeValue: Number(fields[0]),
            timeScale: Number(fields[1]),
            build: app.version,
            language: app.isoLanguage,
            representation: "AEGP arbH",
            layout: byteLength === target.layout.size && fields[6].indexOf(target.layout.prefix) === 0 ? target.layout.id : null,
            byteLength: byteLength,
            prefixHex: fields[6],
            base64: fields[7]
        };
    }

    var colorChannels = ["rgb", "red", "green", "blue", "alpha"];
    var levelFields = ["inputBlack", "inputWhite", "gamma", "outputBlack", "outputWhite"];
    var hueRanges = ["master", "reds", "yellows", "greens", "cyans", "blues", "magentas"];
    var hueFields = ["hue", "saturation", "lightness"];

    function keyNumber(index) {
        if (typeof index !== "number" || index < 1 || index > 2147483647 || Math.floor(index) !== index) {
            throw apiError("INVALID_ARGUMENT", "Expected a positive integer key index");
        }
        return String(index);
    }

    function channelNumber(channel) {
        for (var i = 0; i < colorChannels.length; i++) {
            if (colorChannels[i] === channel) { return String(i); }
        }
        throw apiError("INVALID_ARGUMENT", "Expected channel rgb, red, green, blue, or alpha");
    }

    function curvePacket(channel, points) {
        var index = channelNumber(channel);
        if (Object.prototype.toString.call(points) !== "[object Array]" || points.length < 2 || points.length > 16) {
            throw apiError("INVALID_ARGUMENT", "Expected an array of 2 to 16 points");
        }
        var packet = [];
        var previousX = -1;
        for (var i = 0; i < points.length; i++) {
            var point = points[i];
            if (Object.prototype.toString.call(point) !== "[object Array]" || point.length !== 2 ||
                typeof point[0] !== "number" || typeof point[1] !== "number" ||
                Math.floor(point[0]) !== point[0] || Math.floor(point[1]) !== point[1] ||
                point[0] <= previousX || point[0] > 255 || point[1] < 0 || point[1] > 255) {
                throw apiError("INVALID_ARGUMENT", "Points need strictly increasing integer X and coordinates from 0 to 255");
            }
            previousX = point[0];
            packet.push(point.join(","));
        }
        return [index, packet.join(";")];
    }

    function levelsPacket(channel, values) {
        var index = channelNumber(channel);
        if (Object.prototype.toString.call(values) !== "[object Object]") {
            throw apiError("INVALID_ARGUMENT", "Expected an object containing Levels settings");
        }
        var packet = ["", "", "", "", ""];
        var any = false;
        for (var name in values) {
            if (!Object.prototype.hasOwnProperty.call(values, name)) { continue; }
            var field = 0;
            while (field < levelFields.length && levelFields[field] !== name) { field++; }
            if (field === levelFields.length) {
                throw apiError("INVALID_ARGUMENT", "Unknown Levels setting: " + name);
            }
            var value = values[name];
            var min = name === "gamma" ? 0 : -10000;
            var max = name === "gamma" ? 5 : 10000;
            if (typeof value !== "number" || !isFinite(value) || value < min || value > max) {
                throw apiError("INVALID_ARGUMENT", "Invalid range for Levels " + name);
            }
            packet[field] = String(value);
            any = true;
        }
        if (!any) { throw apiError("INVALID_ARGUMENT", "Pass at least one Levels setting"); }
        return [index, packet.join(",")];
    }

    function huePacket(range, values) {
        var index = 0;
        while (index < hueRanges.length && hueRanges[index] !== range) { index++; }
        if (index === hueRanges.length) { throw apiError("INVALID_ARGUMENT", "Unknown Hue/Saturation color range"); }
        if (Object.prototype.toString.call(values) !== "[object Object]") {
            throw apiError("INVALID_ARGUMENT", "Expected an object containing Hue/Saturation settings");
        }
        var packet = ["", "", "", "", "", "", ""];
        var any = false;
        for (var name in values) {
            if (!Object.prototype.hasOwnProperty.call(values, name)) { continue; }
            var value = values[name];
            if (name === "window") {
                if (index === 0 || Object.prototype.toString.call(value) !== "[object Array]" || value.length !== 4) {
                    throw apiError("INVALID_ARGUMENT", "Expected four hue window angles for an individual color range");
                }
                for (var i = 0; i < 4; i++) {
                    var angle = value[i];
                    if (typeof angle !== "number" || angle < 0 || angle >= 360 || Math.floor(angle) !== angle) {
                        throw apiError("INVALID_ARGUMENT", "Hue window angles must be integers from 0 to 359");
                    }
                    packet[i + 3] = String(angle);
                }
            } else {
                var field = 0;
                while (field < hueFields.length && hueFields[field] !== name) { field++; }
                if (field === hueFields.length) { throw apiError("INVALID_ARGUMENT", "Unknown Hue/Saturation setting: " + name); }
                var limit = field === 0 ? 180 : 100;
                if (typeof value !== "number" || value < -limit || value > limit || Math.floor(value) !== value) {
                    throw apiError("INVALID_ARGUMENT", "Invalid integer range for Hue/Saturation " + name);
                }
                packet[field] = String(value);
            }
            any = true;
        }
        if (!any) { throw apiError("INVALID_ARGUMENT", "Pass at least one Hue/Saturation setting"); }
        return [String(index), packet.join(",")];
    }

    function arbLogicalValue(layout, value) {
        if (layout.entry === "accessHueSaturation") { return {master: value.master, ranges: value.ranges}; }
        return {channels: value.channels};
    }

    function requireArbFields(value, fields) {
        if (Object.prototype.toString.call(value) !== "[object Object]") {
            throw apiError("INVALID_ARGUMENT", "Expected a complete Custom Value object");
        }
        var count = 0;
        for (var name in value) {
            if (Object.prototype.hasOwnProperty.call(value, name)) { count++; }
        }
        for (var i = 0; i < fields.length; i++) {
            if (!Object.prototype.hasOwnProperty.call(value, fields[i])) {
                throw apiError("INVALID_ARGUMENT", "Missing Custom Value field: " + fields[i]);
            }
        }
        if (count !== fields.length) { throw apiError("INVALID_ARGUMENT", "Unexpected Custom Value fields"); }
    }

    function prepareArbData(layout, value) {
        var packets = [];
        var decoded = {};
        var i, j, name, group, packet, fields;
        if (layout.entry === "accessHueSaturation") {
            requireArbFields(value, ["master", "ranges"]);
            requireArbFields(value.ranges, hueRanges.slice(1));
            decoded.ranges = {};
            for (i = 0; i < hueRanges.length; i++) {
                name = hueRanges[i];
                group = i === 0 ? value.master : value.ranges[name];
                fields = i === 0 ? hueFields : hueFields.concat(["window"]);
                requireArbFields(group, fields);
                packets.push(layout.packet(name, group)[1]);
                var settings = {hue: group.hue, saturation: group.saturation, lightness: group.lightness};
                if (i === 0) {
                    decoded.master = settings;
                } else {
                    var span = 0;
                    for (j = 1; j < group.window.length; j++) {
                        span += (group.window[j] - group.window[j - 1] + 360) % 360;
                    }
                    if (span === 0 || span >= 360) {
                        throw apiError("INVALID_ARGUMENT", "Hue windows must follow one nonempty arc");
                    }
                    settings.window = group.window.slice(0);
                    decoded.ranges[name] = settings;
                }
            }
        } else {
            requireArbFields(value, ["channels"]);
            requireArbFields(value.channels, colorChannels);
            decoded.channels = {};
            for (i = 0; i < colorChannels.length; i++) {
                name = colorChannels[i];
                group = value.channels[name];
                if (layout.entry === "accessLevels") { requireArbFields(group, levelFields); }
                packet = layout.packet(name, group);
                packets.push(packet[1]);
                if (layout.entry === "accessCurves") {
                    var points = [];
                    for (j = 0; j < group.length; j++) { points.push(group[j].slice(0)); }
                    decoded.channels[name] = points;
                } else {
                    var levels = {};
                    for (j = 0; j < levelFields.length; j++) { levels[levelFields[j]] = group[levelFields[j]]; }
                    decoded.channels[name] = levels;
                }
            }
        }
        return {value: decoded, packet: ["all", packets.join("/")]};
    }

    function setArbValue(property, scope, layout, operation, position, value) {
        ensureWritable(scope);
        if (value && typeof value.layout !== "undefined") {
            if (value.layout !== layout.id) { throw apiError("TYPE_MISMATCH", "The Custom Value layout does not match"); }
            value = arbLogicalValue(layout, value);
        }
        var data = prepareArbData(layout, value);
        return accessEffectValue(property, operation, position, data.packet, scope.parent.matchName);
    }

    function parseCurveChannels(fields) {
        var channels = {};
        for (var i = 0; i < colorChannels.length; i++) {
            var field = fields[i + 4];
            if (!/^(?:\d{1,3},\d{1,3};){1,15}\d{1,3},\d{1,3}$/.test(field)) {
                throw apiError("NATIVE_OPERATION_FAILED", "Invalid Curves bridge points");
            }
            var pairs = field.split(";");
            var decoded = [];
            for (var j = 0; j < pairs.length; j++) {
                var coords = pairs[j].split(",");
                decoded.push([Number(coords[0]), Number(coords[1])]);
            }
            channels[colorChannels[i]] = decoded;
        }
        return channels;
    }

    function parseLevelChannels(fields) {
        var channels = {};
        var number = /^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
        for (var i = 0; i < colorChannels.length; i++) {
            var parts = fields[i + 4].split(",");
            var settings = {};
            if (parts.length !== levelFields.length) {
                throw apiError("NATIVE_OPERATION_FAILED", "Invalid Levels bridge channel");
            }
            for (var j = 0; j < parts.length; j++) {
                var value = Number(parts[j]);
                if (!number.test(parts[j]) || !isFinite(value)) {
                    throw apiError("NATIVE_OPERATION_FAILED", "Invalid Levels bridge setting");
                }
                settings[levelFields[j]] = value;
            }
            channels[colorChannels[i]] = settings;
        }
        return channels;
    }

    function parseHueFields(fields, result) {
        var ranges = {};
        for (var i = 0; i < hueRanges.length; i++) {
            var parts = fields[i + 4].split(",");
            if (parts.length !== (i === 0 ? 3 : 7)) {
                throw apiError("NATIVE_OPERATION_FAILED", "Invalid Hue/Saturation bridge range");
            }
            for (var j = 0; j < parts.length; j++) {
                if (!/^-?\d{1,10}$/.test(parts[j])) {
                    throw apiError("NATIVE_OPERATION_FAILED", "Invalid Hue/Saturation bridge setting");
                }
                parts[j] = Number(parts[j]);
            }
            var start = i === 0 ? 0 : 4;
            var setting = {hue: parts[start], saturation: parts[start + 1], lightness: parts[start + 2]};
            if (i === 0) {
                result.master = setting;
            } else {
                setting.window = parts.slice(0, 4);
                ranges[hueRanges[i]] = setting;
            }
        }
        result.ranges = ranges;
    }

    function parseEffectValue(result, layout, decode) {
        var fields = result.split("|");
        var hue = layout === "hue-saturation.le";
        if (fields.length !== (hue ? 11 : 9) || !/^\d+$/.test(fields[0]) || !/^\d+$/.test(fields[1]) ||
            !/^-?\d+$/.test(fields[2]) || !/^[1-9]\d*$/.test(fields[3])) {
            throw apiError("NATIVE_OPERATION_FAILED", "Invalid effect bridge result");
        }
        var value = {
            layout: layout,
            time: Number(fields[2]) / Number(fields[3]),
            timeValue: Number(fields[2]),
            timeScale: Number(fields[3]),
            keyCount: Number(fields[0]),
            keyIndex: Number(fields[1]) || null
        };
        if (hue) { decode(fields, value); }
        else { value.channels = decode(fields); }
        return value;
    }

    function accessEffectValue(property, operation, position, packet, effect) {
        var target = customProperty(property);
        if (target.effectName !== effect) {
            throw apiError("UNSUPPORTED_PROPERTY", "Unexpected Custom Value effect: " + target.effectName);
        }
        var library = requireBridge();
        var layout = target.layout;
        if (typeof library[layout.entry] !== "function") {
            throw apiError("BRIDGE_UNAVAILABLE", "Install AExtendedScript " + layout.version + " or later and restart After Effects");
        }
        var result;
        try {
            result = library[layout.entry](String(target.compId), String(target.layerId), String(target.effectIndex),
                String(operation), position, packet ? packet[0] : "", packet ? packet[1] : "");
        } catch (cause) {
            throw apiError("NATIVE_OPERATION_FAILED", String(cause.message || cause));
        }
        if (typeof result !== "string" || result === "") {
            throw apiError("NATIVE_OPERATION_FAILED", library.getLastError() || "Empty effect result");
        }
        var failure = /^!([A-Z_]+)\|(.+)$/.exec(result);
        if (failure) { throw apiError(failure[1], failure[2]); }
        return parseEffectValue(result, layout.id, layout.decode);
    }

    function accessCurves(property, operation, position, packet) {
        return accessEffectValue(property, operation, position, packet, "ADBE CurvesCustom");
    }

    function accessLevels(property, operation, position, packet) {
        return accessEffectValue(property, operation, position, packet, "ADBE Easy Levels2");
    }

    function accessHueSaturation(property, operation, position, packet) {
        return accessEffectValue(property, operation, position, packet, "ADBE HUE SATURATION");
    }

    var curves = {
        get: function (property, time) {
            if (arguments.length < 1 || arguments.length > 2) { throw apiError("INVALID_ARGUMENT", "Expected (Property, optional time)"); }
            return accessCurves(property, 0, typeof time === "undefined" ? "" : timeTicks(time));
        },
        getKey: function (property, index) {
            if (arguments.length !== 2) { throw apiError("INVALID_ARGUMENT", "Expected (Property, key index)"); }
            return accessCurves(property, 1, keyNumber(index));
        },
        setPoints: function (property, channel, points) {
            if (arguments.length !== 3) { throw apiError("INVALID_ARGUMENT", "Expected (Property, channel, points)"); }
            return accessCurves(property, 2, "", curvePacket(channel, points));
        },
        addKey: function (property, time, channel, points) {
            if (arguments.length !== 4) { throw apiError("INVALID_ARGUMENT", "Expected (Property, time, channel, points)"); }
            return accessCurves(property, 3, timeTicks(time), curvePacket(channel, points));
        },
        setKeyPoints: function (property, index, channel, points) {
            if (arguments.length !== 4) { throw apiError("INVALID_ARGUMENT", "Expected (Property, key index, channel, points)"); }
            return accessCurves(property, 4, keyNumber(index), curvePacket(channel, points));
        }
    };

    function settingsApi(access, encode) {
        return {
            get: function (property, time) {
                if (arguments.length < 1 || arguments.length > 2) { throw apiError("INVALID_ARGUMENT", "Expected (Property, optional time)"); }
                return access(property, 0, typeof time === "undefined" ? "" : timeTicks(time));
            },
            getKey: function (property, index) {
                if (arguments.length !== 2) { throw apiError("INVALID_ARGUMENT", "Expected (Property, key index)"); }
                return access(property, 1, keyNumber(index));
            },
            setValues: function (property, group, values) {
                if (arguments.length !== 3) { throw apiError("INVALID_ARGUMENT", "Expected (Property, color group, settings)"); }
                return access(property, 2, "", encode(group, values));
            },
            addKey: function (property, time, group, values) {
                if (arguments.length !== 4) { throw apiError("INVALID_ARGUMENT", "Expected (Property, time, color group, settings)"); }
                return access(property, 3, timeTicks(time), encode(group, values));
            },
            setKeyValues: function (property, index, group, values) {
                if (arguments.length !== 4) { throw apiError("INVALID_ARGUMENT", "Expected (Property, key index, color group, settings)"); }
                return access(property, 4, keyNumber(index), encode(group, values));
            }
        };
    }

    var api = {
        version: "0.9.1",
        buildTarget: buildTarget,
        propertyManager: {
            describe: describeProperty, getValue: getPropertyValue, setValue: setPropertyValue,
            getValueAtTime: getPropertyValueAtTime, setValueAtTime: setPropertyValueAtTime,
            getValueAtKey: getPropertyValueAtKey, setValueAtKey: setPropertyValueAtKey,
            getExpression: getPropertyExpression, setExpression: setPropertyExpression,
            getMenuItems: getPropertyMenuItems, setMenuItems: setPropertyMenuItems,
            encode: encodeProperty, decode: decodeProperty, apply: applyProperty,
            probeGradient: probeGradient, applyGradientPreset: applyGradientPreset
        },
        init: init,
        effectManager: { inspect: inspectCustomValue, curves: curves, levels: settingsApi(accessLevels, levelsPacket),
            hueSaturation: settingsApi(accessHueSaturation, huePacket) },
        comp: {
            getMostRecentlyUsed: recentComp,
            getShowLayerNames: function () { return timelineDisplay("layerNames", false, arguments); },
            setShowLayerNames: function () { return timelineDisplay("layerNames", true, arguments); },
            getShowBlendModes: function () { return timelineDisplay("blendModes", false, arguments); },
            setShowBlendModes: function () { return timelineDisplay("blendModes", true, arguments); }
        },
        getCurrentCompView: function (full) {
            if (arguments.length > 1) { throw new Error("getCurrentCompView accepts at most one argument"); }
            var useFull = flag(full);
            var nativeBridge = bridge();
            var result = nativeBridge.getCurrentCompView(useFull);
            if (typeof result !== "string" || !result.length) {
                throw new Error(nativeBridge.getLastError() || "Frame capture failed");
            }
            return result;
        },
        storeCurrentCompView: function (path, full) {
            try {
                if (arguments.length > 2) { throw new Error("storeCurrentCompView accepts at most two arguments"); }
                if (typeof path !== "string" || !path.length || path.indexOf("\x00") !== -1) {
                    throw new Error("Path must be a non-empty string");
                }
                var useFull = flag(full);
                return parseStoreResult(bridge().storeCurrentCompView(path, useFull));
            } catch (error) {
                return failure(error);
            }
        }
    };
    if (typeof aexCreateAppCommand === "function") {
        api.appCommand = aexCreateAppCommand(typeof app === "undefined" ? null : app, $.os, apiError);
    }
    global.appx = api;
}($.global, typeof __aexEmbeddedBinaryPath === "undefined" ? null : __aexEmbeddedBinaryPath));
