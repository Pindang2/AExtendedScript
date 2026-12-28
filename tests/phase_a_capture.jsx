/* Run in a blank, unsaved After Effects project after installing the .aex. */
(function () {
    var project = app.project;
    var root = new File($.fileName).parent.parent;
    var out = new Folder(root.fsName + "/out/phase-a");
    if (!out.exists && !out.create()) { throw new Error("Cannot create the Phase A output folder"); }
    var run = new Folder(out.fsName + "/" + new Date().getTime());
    if (!run.create()) { throw new Error("Cannot create the Phase A run folder"); }
    var log = new File(run.fsName + "/host.txt");
    var passes = 0;
    var failures = 0;

    function write(file, text, mode) {
        file.encoding = "UTF-8";
        if (!file.open(mode)) { throw new Error("Cannot open " + file.fsName); }
        try {
            if (!file.write(text)) { throw new Error("Cannot write " + file.fsName); }
        } finally { file.close(); }
    }

    function record(text) { write(log, String(text) + "\n", "a"); }

    function require(condition, message) {
        if (!condition) { throw new Error(message); }
    }

    function check(name, action) {
        try {
            var result = action();
            passes++;
            record("PASS " + name + (result === undefined ? "" : " | " + result));
            return true;
        } catch (error) {
            failures++;
            record("FAIL " + name + " | " + error.toString());
            return false;
        }
    }

    function get(full) {
        var value = full === undefined ? appx.getCurrentCompView() : appx.getCurrentCompView(full);
        require(typeof value === "string" && value.indexOf("iVBORw0KGgo") === 0,
            "Expected plain PNG Base64");
        return value;
    }

    function save(path, full) {
        var result = appx.storeCurrentCompView(path, full);
        require(result.success && result.err === "" && new File(result.path).exists,
            "Expected PNG file: " + result.err);
        return new File(result.path);
    }

    function failedSave(path, full) {
        var result = appx.storeCurrentCompView(path, full);
        require(result.success === false && result.path === "" && typeof result.err === "string" && result.err,
            "Expected {success:false,path:'',err:string}");
        return result.err;
    }

    function addSolid(comp, color, name, x, y, start, stop, opacity) {
        var layer = comp.layers.addSolid(color, name, 32, 24, 1, comp.duration);
        layer.inPoint = start;
        layer.outPoint = stop;
        var transform = layer.property("ADBE Transform Group");
        transform.property("ADBE Position").setValue([x, y]);
        transform.property("ADBE Opacity").setValue(opacity);
    }

    record("AE " + app.version + " | UI " + app.isoLanguage + " | engine " + $.engineName + " | " + $.os);
    var registered = check("appx registered by plugin", function () {
        require(typeof appx === "object" && /^0\.[2-9]\.\d+$/.test(appx.version) &&
            typeof appx.getCurrentCompView === "function" && typeof appx.storeCurrentCompView === "function",
            "Expected automatically registered appx with capture methods");
        return appx.version;
    });
    var ready = check("native startup status", function () {
        var plugins = Folder.appPackage.fsName + "/Plug-ins/";
        var binary = typeof aexPhaseABinaryPath === "string"
            ? new File(aexPhaseABinaryPath)
            : new File(plugins + "AExtendedScript/AExtendedScript.aex");
        if (!binary.exists) { binary = new File(plugins + "AExtendedScript.aex"); }
        var bridge = new ExternalObject("lib:" + binary.fsName);
        try {
            var startup = bridge.getStartupStatus();
            var version = appx.version.split(".");
            var expectedVersion = Number(version[0]) * 65536 + Number(version[1]) * 256 + Number(version[2]);
            require(bridge.version === expectedVersion && bridge.isReady() &&
                /^\{"state":"ready","attempts":[1-9][0-9]*,"err":""\}$/.test(startup), startup);
            return startup;
        } finally { bridge.unload(); }
    });
    var empty = check("blank disposable project", function () {
        require(project && !project.file && project.numItems === 0, "Open a blank, unsaved project before testing");
    });
    if (registered && ready && empty) {
        check("no active comp and argument errors", function () {
            var message = "";
            try { appx.getCurrentCompView(); } catch (error) { message = error.message; }
            require(message === "No active composition", "Unexpected get error: " + message);
            require(failedSave(run.fsName + "/unwritten.png") === message, "Unexpected store error");
            try { appx.getCurrentCompView("true"); } catch (error) { message = error.message; }
            require(message === "full must be a boolean", "Unexpected flag error: " + message);
            require(failedSave("") === "Path must be a non-empty string", "Unexpected path error");
        });

        var comp;
        var previousDepth = project.bitsPerChannel;
        var previousSpace = project.workingSpace;
        var fixture = check("create and activate fixture", function () {
            if (previousSpace && previousSpace !== "None") { project.workingSpace = ""; }
            comp = project.items.addComp("\uD55C\uAE00\uFF1A\u30C6\u30B9\u30C8;Comp", 129, 65, 1, 3, 24);
            comp.displayStartTime = 1;
            comp.resolutionFactor = [4, 4];
            addSolid(comp, [1, 0, 0], "Half opacity red", 24, 24, 0, 1, 50);
            addSolid(comp, [0, 0, 1], "Blue", 96, 24, 1, 3, 100);
            var viewer = comp.openInViewer();
            require(viewer, "Cannot open fixture viewer");
            viewer.setActive();
            return comp.width + "x" + comp.height + " | " + comp.resolutionFactor.join("x");
        });
        if (fixture) {
            check("duplicate init keeps appx usable", function () {
                require(appx.init() === appx && appx.init() === appx, "Expected the existing appx namespace");
                get(false);
            });
            for (var i = 0; i < 3; i++) {
                var bpc = [8, 16, 32][i];
                check(bpc + "bpc capture at two CTIs", function () {
                    project.bitsPerChannel = bpc;
                    require(project.bitsPerChannel === bpc, "Host did not accept bit depth");
                    comp.time = 0;
                    write(new File(run.fsName + "/" + bpc + "-quarter.b64"), get(), "w");
                    write(new File(run.fsName + "/" + bpc + "-full.b64"), get(true), "w");
                    save(run.fsName + "/" + bpc + "-full.PNG", true);
                    comp.time = 1;
                    save(run.fsName + "/" + bpc + "-cti1.png", true);
                });
            }
            check("Unicode directory, timecode and overwrite", function () {
                var directory = new Folder(run.fsName + "/\uD55C\uAE00-\u65E5\u672C.png");
                require(directory.create(), "Cannot create Unicode fixture folder");
                project.bitsPerChannel = 8;
                comp.time = 1;
                var generated = save(directory.fsName, true);
                var generatedName = File.decode(generated.name);
                require(generatedName === "\uD55C\uAE00\uFF1A\u30C6\u30B9\u30C8-Comp_00-00-02-00.png",
                    "Unexpected output name: " + generatedName);
                require(failedSave(run.fsName + "/missing/fail.png") === "Directory does not exist",
                    "Expected missing parent error");
                require(failedSave(run.fsName + "/bad.jpg") === "File extension must be .png",
                    "Expected unsupported extension error");
                comp.time = 0;
                save(run.fsName + "/overwrite.png", true);
                comp.time = 1;
                save(run.fsName + "/overwrite.png", true);
                return generated.fsName;
            });
            check("100 consecutive preview calls", function () {
                var start = new Date().getTime();
                for (var sample = 0; sample < 100; sample++) { get(false); }
                return (new Date().getTime() - start) + " ms";
            });
            check("Half resolution", function () {
                comp.resolutionFactor = [2, 2];
                comp.time = 0;
                write(new File(run.fsName + "/8-half.b64"), get(false), "w");
            });
            check("4K synthetic full capture", function () {
                var large = project.items.addComp("Phase A 4K", 3840, 2160, 1, 1, 24);
                addSolid(large, [1, 0, 0], "4K marker", 24, 24, 0, 1, 50);
                var viewer = large.openInViewer();
                require(viewer, "Cannot open 4K fixture viewer");
                viewer.setActive();
                var start = new Date().getTime();
                var first = get(true);
                var firstElapsed = new Date().getTime() - start;
                start = new Date().getTime();
                var second = get(true);
                var secondElapsed = new Date().getTime() - start;
                require(first === second, "Expected repeat capture of the same 4K frame");
                write(new File(run.fsName + "/4k-full.b64"), first, "w");
                return first.length + " Base64 characters | first " + firstElapsed + " ms | repeat " + secondElapsed + " ms";
            });
        }
        check("clean up fixture", function () {
            // The disposable project was empty at entry. Remove fixtures only.
            for (var item = project.numItems; item >= 1; item--) { project.item(item).remove(); }
            if (previousSpace && previousSpace !== "None") { project.workingSpace = previousSpace; }
            project.bitsPerChannel = previousDepth;
            require(project.numItems === 0, "Fixture cleanup incomplete");
        });
    }
    record("DONE " + passes + " passed, " + failures + " failed");
}());
