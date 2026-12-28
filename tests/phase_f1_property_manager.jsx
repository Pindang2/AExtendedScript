/* Run in a blank AE project with the F1 development build. */
(function () {
    var project = app.project;
    var root = new File($.fileName).parent.parent.fsName;
    var output = new Folder(root + "/out/phase-f0-f1");
    if (!output.exists && !output.create()) { throw new Error("Cannot create the verification directory"); }
    var log = new File(output.fsName + "/property-host.txt");
    log.encoding = "UTF-8";
    if (!log.open("w")) { throw new Error("Cannot open the verification log"); }

    function assert(condition, message) {
        if (!condition) { throw new Error(message); }
    }

    function rejects(code, callback) {
        try {
            callback();
        } catch (error) {
            assert(error.code === code, "Expected " + code + ", received " + error.code + ": " + error.message);
            return;
        }
        throw new Error("Expected " + code);
    }

    try {
        assert(project && !project.file && project.numItems === 0, "Use a blank unsaved project");
        assert(typeof appx === "object" && appx.propertyManager, "Expected the F1 development build");
        var pm = appx.propertyManager;
        log.writeln([app.version, app.isoLanguage, $.os, $.engineName, "appx " + appx.version].join(" | "));
        var comp = project.items.addComp("F1 Property Manager", 128, 64, 1, 3, 24);
        var layer = comp.layers.addSolid([0.5, 0.5, 0.5], "Controls", 128, 64, 1, 3);
        var parade = layer.property("ADBE Effect Parade");
        var cases = [
            ["Slider", "ADBE Slider Control", 10, "PF_Param_FLOAT_SLIDER", 12.5, 12.5, null],
            ["Angle", "ADBE Angle Control", 3, "PF_Param_ANGLE", -450.25, -450.25, "degrees"],
            ["Checkbox", "ADBE Checkbox Control", 4, "PF_Param_CHECKBOX", 1, true, null],
            ["Dropdown", "ADBE Dropdown Control", 7, "PF_Param_POPUP", 2, 2, "index"],
            ["Second Slider", "ADBE Slider Control", 10, "PF_Param_FLOAT_SLIDER", 81.25, 81.25, null]
        ];
        for (var i = 0; i < cases.length; i++) {
            parade.addProperty(cases[i][1]);
        }
        var dropdown = parade.property(4).property(1);
        assert(dropdown.isDropdownEffect, "Expected the live Dropdown Menu property");
        dropdown.setPropertyParameters(["First", "Second", "Third"]);

        comp.time = 0.75;
        var failures = 0;
        for (var j = 0; j < cases.length; j++) {
            var input = cases[j];
            try {
                var prop = parade.property(j + 1).property(1);
                prop.setValue(input[4]);
                var described = pm.describe(prop);
                log.writeln([input[0], described.propertyValueType, described.effectMatchName, described.propertyMatchName,
                    "effectIndex " + described.effectIndex, "paramIndex " + described.paramIndex,
                    described.paramTypeStatus, described.paramType, described.paramTypeName,
                    described.streamTypeName].join(" | "));
                assert(described.paramTypeStatus === "verified", described.metadataError && described.metadataError.message);
                assert(described.paramType === input[2] && described.paramTypeName === input[3], "Wrong original PF type");
                assert(described.propertyValueType === "OneD" && described.streamTypeName === "OneD", "Expected two OneD classifications");
                assert(described.effectIndex === j && described.paramIndex > 0, "Wrong effect instance or the effect input stream");
                assert(pm.getValue(prop) === prop.valueAtTime(comp.time, true), "JSX read mismatch");
                var record = pm.encode(prop, { sample: "current" });
                var decoded = pm.decode(record);
                assert(decoded !== record && decoded.sample !== record.sample, "Expected a detached result");
                assert(decoded.paramType === input[2] && decoded.value === input[5] && decoded.unit === input[6],
                    "Type, unit, or sample changed in the record round-trip");
                assert(decoded.sample.time === 0.75 && decoded.sample.preExpression === true, "Wrong sample metadata");
                assert(prop.value === input[4] && comp.time === 0.75, "Read-only methods changed the host");
                log.writeln("PASS " + input[0] + " | " + decoded.codec + " | " + typeof decoded.value + " " + decoded.value);
            } catch (error) {
                log.writeln("FAIL " + input[0] + " | " + error.message + " | line " + error.line);
                failures++;
            }
        }
        assert(failures === 0, "One or more controls failed");

        var slider = parade.property(1).property(1);
        assert(pm.getValue(slider) === 12.5, "Duplicate effect name resolved to the wrong instance");
        slider.expression = "value * 2";
        assert(slider.valueAtTime(comp.time, false) === 25 && pm.encode(slider).value === 12.5,
            "Expected the pre-expression sample");
        assert(slider.expressionEnabled, "Read changed the expression state");
        var opacity = layer.property("ADBE Transform Group").property("ADBE Opacity");
        var ordinary = pm.encode(opacity);
        assert(ordinary.domain === "layer" && ordinary.paramTypeStatus === "notApplicable" &&
            ordinary.paramType === null && ordinary.value === opacity.value, "Wrong non-effect record");
        var incompatible = pm.encode(parade.property(3).property(1));
        incompatible.value = 1;
        rejects("INVALID_RECORD", function () { pm.decode(incompatible); });
        var stale = parade.property(5).property(1);
        parade.property(5).remove();
        rejects("PROPERTY_NOT_FOUND", function () { pm.describe(stale); });
        log.writeln("PASS duplicate instance, pre-expression sample, ordinary property, invalid record and deleted target");
        log.writeln("PASS phase F1");
        return true;
    } catch (error) {
        log.writeln("ERROR " + error.message + " | " + error.code + " | line " + error.line);
        return false;
    } finally {
        log.close();
    }
}());
