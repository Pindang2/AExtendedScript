# ExtendScript 사용 예제

[Languages](../README.md)

설치 후 코드를 UTF-8 `.jsx`로 저장하고 AE의 **File → Scripts → Run Script File**에서 실행한다. 모든 예제는 기본 ExtendScript 엔진 `main`을 사용한다. [설치](README.md#설치) · [API 계약](API.md)

## 시작 예제

빈 시험 프로젝트에서 실행한다. 하나의 컴포지션에 세 효과를 추가하고 정적 값을 편집한 뒤 키를 만들고 수정한다. 현재 프레임을 Windows 임시 폴더에 PNG로 저장한다. 출력 경로는 ExtendScript 콘솔의 `$.writeln`으로 확인할 수 있다.

```jsx
(function () {
    if (typeof appx === "undefined") throw Error("Install the .aex and restart After Effects.");
    var project = app.project;
    if (!project || project.file || project.numItems !== 0) throw Error("Use an empty test project.");
    var comp = project.items.addComp("AEX Example", 192, 96, 1, 3, 24);
    var layer = comp.layers.addSolid([0.8, 0.25, 0.15], "Test solid", 192, 96, 1, 3);
    comp.openInViewer().setActive();

    var effects = layer.property("ADBE Effect Parade");
    effects.addProperty("ADBE CurvesCustom");
    effects.addProperty("ADBE Easy Levels2");
    effects.addProperty("ADBE HUE SATURATION");
    var c = effects.property("ADBE CurvesCustom").property("ADBE CurvesCustom-0001");
    var l = effects.property("ADBE Easy Levels2").property("ADBE Easy Levels2-0002");
    var h = effects.property("ADBE HUE SATURATION").property("ADBE HUE SATURATION-0003");
    var em = appx.effectManager;

    em.curves.setPoints(c, "rgb", [[0, 0], [128, 96], [255, 255]]);
    em.levels.setValues(l, "rgb", {gamma: 1.25});
    em.hueSaturation.setValues(h, "reds", {saturation: -20, window: [315, 345, 15, 45]});

    em.curves.addKey(c, 0, "rgb", [[0, 0], [128, 96], [255, 255]]);
    em.curves.addKey(c, 1, "rgb", [[0, 0], [128, 176], [255, 255]]);
    em.curves.setKeyPoints(c, 2, "rgb", [[0, 0], [128, 160], [255, 255]]);
    em.levels.addKey(l, 0, "rgb", {gamma: 1.25});
    em.levels.addKey(l, 1, "rgb", {gamma: 2});
    em.levels.setKeyValues(l, 2, "rgb", {gamma: 1.75});
    em.hueSaturation.addKey(h, 0, "master", {lightness: 0});
    em.hueSaturation.addKey(h, 1, "reds", {hue: -20});
    em.hueSaturation.setKeyValues(h, 2, "reds", {hue: -45});

    comp.time = 1;
    $.writeln(em.inspect(h, 1).layout);
    $.writeln(em.hueSaturation.getKey(h, 2).ranges.reds.hue);
    var preview = appx.getCurrentCompView(false);
    $.writeln("PNG Base64: " + preview.length + " characters");
    var path = Folder.temp.fsName + "/AEX-" + new Date().getTime() + ".png";
    var saved = appx.storeCurrentCompView(path, true);
    if (!saved.success) throw Error(saved.err);
    $.writeln(saved.path);
    return saved;
})();
```

## 명령 검색·실행

Composition 뷰어에서 컴포지션을 활성화하고 실행한다. Shape 레이어가 하나 추가된다.

```jsx
var commands = appx.appCommand;
var found = commands.search("shape layer");
for (var i = 0; i < found.length; i++) {
    $.writeln(found[i].alias + " " + found[i].available);
}
var comp = app.project.activeItem;
var count = comp.numLayers;
var result = commands.run("layer.newShape");
$.writeln(result.status + " / layers added: " + (comp.numLayers - count));
```

## 최근 컴포지션과 타임라인

```jsx
var target = appx.comp.getMostRecentlyUsed();
if (target) {
    appx.comp.setShowLayerNames(target, true);
    appx.comp.setShowBlendModes(target, true);
    $.writeln(target.name);
    $.writeln(appx.comp.getShowLayerNames(target));
    $.writeln(appx.comp.getShowBlendModes(target));
}
```
