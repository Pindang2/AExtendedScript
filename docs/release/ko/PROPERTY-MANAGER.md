# 속성 관리자

[언어](../README.md) · [API](API.md) · [지원표](SUPPORT.md)

`appx.propertyManager`는 일반 속성과 Expression Controls의 값·키·표현식을 처리하고, AEGP에서 원래 효과 파라미터 타입을 확인합니다. 기준은 Windows x64의 After Effects `26.5x89`, 영문 UI `en_US`, ExtendScript `main`입니다.

| 작업 | 호출 |
| --- | --- |
| 타입과 가능 연산 조회 | `describe(propertyOrGroup)`에서 Match Name, JSX 타입, AEGP 메타데이터와 `capabilities`를 확인합니다. |
| 값과 키 | `getValue` / `setValue`, `getValueAtTime` / `setValueAtTime`, `getValueAtKey` / `setValueAtKey`를 사용합니다. 기본 읽기는 표현식 적용 전이며 키 인덱스는 1부터 시작합니다. |
| 표현식 | `getExpression`, `setExpression(property, text[, {enabled}])`의 결과는 `{text, enabled, error}`입니다. |
| Dropdown | 선택값은 1부터 시작합니다. `getMenuItems`가 항목을 읽고, `setMenuItems(property, items[, {selection}])`가 정적 메뉴를 교체합니다. 이후 AE가 반환한 새 속성을 사용합니다. |
| 타입이 있는 레코드 | `encode`로 현재·정적·키 샘플 하나를 기록하고, `decode`로 검증합니다. `apply`는 대상 타입·codec·단위와 필요 시 메뉴를 검사한 뒤 씁니다. |

시간은 컴포지션 내부 시간(초)입니다. `setValueAtTime`과 시간 지정 `apply`는 `keyMode`로 `insert`·`update`·`upsert`를 받습니다. 정적 쓰기는 키가 없는 속성에서 실행하고, 값을 쓰기 전에 활성 표현식을 끕니다. 등록된 Curves 포인트 모드·Levels·Hue/Saturation의 전체 샘플은 AEGP를 통해 적용합니다. 채널·범위만 편집할 때는 효과별 API를 사용합니다.

Slider Control의 Slider를 전달하면 저장된 키의 시각과 값을 다시 읽습니다.

```jsx
function insertSliderKey(slider, seconds, value) {
    var pm = typeof appx === "object" && appx && appx.propertyManager;
    if (!pm || typeof pm.apply !== "function") {
        throw new Error("This operation requires AExtendedScript 0.9.0 or later.");
    }
    var info = pm.describe(slider);
    if (info.paramTypeName !== "PF_Param_FLOAT_SLIDER" ||
        slider.matchName !== "ADBE Slider Control-0001") {
        throw new Error("Choose the Slider property of a Slider Control.");
    }
    var record = pm.encode(slider, {sample: "current"});
    record.value = value;
    pm.apply(slider, record, {time: seconds, keyMode: "insert"});
    var key = slider.nearestKeyIndex(seconds);
    return {time: slider.keyTime(key), value: pm.getValueAtKey(slider, key)};
}
```

## Shape Gradient Colors

`probeGradient(colors[, time])`는 Shape Fill·Stroke, Gradient Overlay와 Gradient 모드의 Inner·Outer Glow에서 키 개수와 시각을 조회합니다. 색상·알파 Stop은 저장한 AEP에서 확인합니다. 압축을 푼 폴더에서 Python 3.10 이상으로 `python -B tools/gradient_snapshot.py project.aep`를 실행할 수 있습니다. [AEP 판독 도구](../../../tools/gradient_snapshot.py)

FFX 쓰기는 Shape Gradient Fill·Stroke의 `ADBE Vector Grad Colors`만 지원합니다. 활성 Composition 뷰어와 스크립트 파일 쓰기 권한이 필요합니다. `stops.colorStops`는 `{position, midpoint, color: [r, g, b]}`, `stops.alphaStops`는 `{position, midpoint, opacity}`의 배열입니다. 각각 2–64개를 위치 순서대로 제공하고 모든 수치는 `[0, 1]`로 지정합니다.

`static`은 키가 없는 속성에 적용하며 시간을 생략합니다. `insert` / `update`는 각각 키가 없는 시각 / 기존 키가 있는 시각을 지정하고, 초 단위 시간이 프레임 경계에 있어야 합니다. 선택과 CTI가 복원됩니다. 결과의 `valueVerification: "snapshotRequired"`는 Stop 검증에 저장 AEP가 필요함을 뜻합니다.

`undoGroup`을 생략하거나 `true`로 지정하면 호출마다 AExtendedScript가 그룹을 엽니다. `false`를 지정하면 호출자가 연 그룹을 사용합니다. 단독 호출은 AE 자체 Undo 기록에 남을 수 있습니다. 예제 함수의 다섯 번째 인자로 불리언을 전달합니다.

```jsx
function writeShapeGradient(colors, stops, mode, seconds, undoGroup) {
    var pm = typeof appx === "object" && appx && appx.propertyManager;
    if (!pm || typeof pm.applyGradientPreset !== "function") {
        throw new Error("Shape gradient writing requires AExtendedScript 0.9.0 or later.");
    }
    if (undoGroup === false && appx.version === "0.9.0") {
        throw new Error("Skipping the library Undo group requires AExtendedScript 0.9.1 or later.");
    }
    var options = {allowPreset: true, mode: mode};
    if (typeof seconds !== "undefined") { options.time = seconds; }
    if (typeof undoGroup !== "undefined") { options.undoGroup = undoGroup; }
    return pm.applyGradientPreset(colors, stops, options);
}
```

오류가 발생하면 `code`를 확인합니다. `WRITE_NOT_CONFIRMED`이면 AE 상태를 다시 읽고 필요할 때 Undo를 사용합니다. [검증 결과](VERIFICATION.md)
