# AExtendedScript 개발자 가이드

[Languages](../README.md)

이 가이드는 AExtendedScript 0.9.1을 After Effects용 `.jsx`, ScriptUI 패널, 또는 AE 호스트에서 ExtendScript를 실행하는 도구에 통합하는 개발자를 위한 것이다. [설치](README.md#설치) · [API 참조](API.md) · [실행 예제](EXAMPLES.md)
[속성 관리자와 Shape Gradient](PROPERTY-MANAGER.md)

## 런타임 초기화

`AExtendedScript.aex`가 로드되면 AE가 스크립팅을 준비한 뒤 기본 ExtendScript 엔진 `main`에 전역 `appx`를 등록한다. 도구의 진입점에서 사용할 메서드가 존재하는지 검사한다. `appx.version`은 진단에 기록할 버전 문자열이며, 지원 환경과 호출 조건은 개별 API가 검사한다. 검증 기준은 Windows 11 26H2 x64, 데스크톱 AE `26.5x89`, 영문 UI `en_US`다. 컴포지션 표현식이나 별도 엔진과 통합해야 하는 도구에서는 지원되는 AE 호스트 JSX 진입점으로 호출을 전달한다. [지원표](SUPPORT.md) · [Adobe의 스크립트 실행 안내](https://helpx.adobe.com/after-effects/desktop/automate-in-after-effects/automate-animation/scripts.html)

코드 블록의 함수는 같은 `.jsx` 파일에 둘 수 있다. 호출 측은 실제 AE 객체와 경로를 인수로 넘긴다. JSX에는 `var`, 함수 선언, 일반 `for`를 사용하고 JSON 객체의 존재에 의존하는 코드에는 별도 호환 경로를 둔다. [Adobe의 ExtendScript 환경 설명](https://developer.adobe.com/uxp/migration-center/uxp-for-extendscript-devs/)

```jsx
function requireAex() {
    if (typeof appx !== "object" || !appx) {
        throw new Error("Install AExtendedScript.aex and restart After Effects.");
    }
    return appx;
}
```

`appx.init([binaryPath])`는 이미 등록된 네임스페이스에서 브리지를 다시 연결할 때 쓰는 선택적 호출이다. 기본 설치 흐름은 자동 등록을 사용한다. 진단할 때 `app.version`, `app.isoLanguage`, `$.engineName`, `appx.version`을 기록한다. 등록 직전에는 `typeof appx`를 확인하고, 등록에 실패한 경우 정확한 설치본 경로에서 `getStartupStatus()`를 확인한다. [설치 확인과 진단](README.md#설치-확인)

## 작업에 맞는 진입점 선택

| 작업 | API 및 대상 |
| --- | --- |
| 레이어의 위치·불투명도·일반 숫자 효과 값 | 표준 ExtendScript `Property` API |
| 활성 컴포지션의 현재 프레임 | `appx.getCurrentCompView([full])` 또는 `appx.storeCurrentCompView(path[, full])` |
| 등록된 메뉴 명령 | `appx.appCommand.search(query)`, `run(alias)` |
| 최근 컴포지션과 타임라인 열 | `appx.comp` |
| 라이브 Custom Value의 구조 진단 | `appx.effectManager.inspect(property[, time])` |
| Curves·Levels·Hue/Saturation 편집 | 효과별 `appx.effectManager` 의미 API |

### 캡처와 파일 경로

캡처는 동기식이다. 프리뷰는 일반적으로 컴포지션 다운샘플을 따르는 `false`, 최종 PNG는 1:1을 요청하는 `true`로 호출한다. 큰 프레임이나 반복 호출이 UI를 점유할 수 있으므로 호출 횟수와 해상도를 도구의 동작에 맞춘다. 출력은 Straight Alpha의 RGBA8이고, `getCurrentCompView`는 PNG Base64 본문만 반환한다. [캡처 계약](API.md#프레임-캡처)

아래 함수는 지정한 컴포지션을 활성화하고 그 컴포지션의 CTI를 복원한다. 호출 후 해당 컴포지션 뷰어는 열린 상태다. `outputPath`는 존재하는 폴더 안의 새 PNG 파일 경로다.

```jsx
function capturePng(comp, seconds, outputPath) {
    var aex = requireAex();
    var project = app.project;
    if (!project || !(comp instanceof CompItem) || !isValid(comp) ||
        project.itemByID(comp.id) !== comp) {
        throw new Error("Choose a composition in the current project.");
    }
    if (typeof seconds !== "number" || !isFinite(seconds) || seconds < 0 || seconds >= comp.duration) {
        throw new Error("Choose a time inside the composition.");
    }
    if (typeof aex.storeCurrentCompView !== "function" || typeof outputPath !== "string" ||
        !/\.png$/i.test(outputPath)) {
        throw new Error("This operation requires the capture API and a PNG file path.");
    }
    var file = new File(outputPath);
    if (!file.parent.exists || file.exists) {
        throw new Error("Choose a new PNG path in an existing folder.");
    }
    var oldTime = comp.time;
    var viewer = comp.openInViewer();
    if (!viewer) { throw new Error("Cannot open the composition viewer."); }
    viewer.setActive();
    try {
        comp.time = seconds;
        var saved = aex.storeCurrentCompView(file.fsName, true);
        if (!saved.success) { throw new Error(saved.err); }
        return saved.path;
    } finally {
        comp.time = oldTime;
    }
}
```

라이브러리의 저장 API는 성공 시 같은 경로에 있는 기존 파일을 교체한다. 위 함수는 쓰기 전에 파일의 존재 여부를 확인한다. 저장 실패는 `{success:false, path:"", err}`로 받고, Base64 캡처 실패는 예외로 처리한다.

### 메뉴와 타임라인

메뉴 명령은 정확한 별칭을 선택하고, 호출 시점의 Composition 뷰어 포커스·렌더 큐·선택 조건을 맞춘다. `search` 결과의 `available`과 `blockedBy`는 당시의 사전 검사 결과다. `run`이 반환한 `status: "dispatched"`는 AE로 전달된 상태이며, Shape 생성이라면 새 레이어의 타입과 개수처럼 명령별 결과를 조회해서 확인한다. 검색어에는 영문 이름이나 별칭을 사용한다. [22개 명령과 조건](COMMANDS.md)

`appx.comp.getMostRecentlyUsed()`의 결과는 `CompItem` 또는 `null`이다. 최근 작업한 컴포지션을 여는 UI에서 사용할 수 있다. `getShowLayerNames(comp)`의 `false`는 Source Name 표시이며, `getShowBlendModes(comp)`의 `false`는 Mode 열 숨김이다. 조회도 대상 타임라인을 열 수 있다. 표시 설정은 기준 환경에서 AE Undo 기록을 만들지 않으므로, 임시 표시를 원상 복원하는 도구는 처음 읽은 두 불리언을 따로 보관한다. [컴포지션 API](API.md#컴포지션과-타임라인)

### 효과 인스턴스와 저장된 키

AE의 효과 인덱스는 `property(index)`에서 1부터 시작한다. 같은 레이어에 같은 효과가 여러 개면 호출자가 선택한 인스턴스의 인덱스와 Match Name을 함께 사용한다. Inspector 결과의 `effectIndex`는 0부터 시작하는 진단 필드이고 `paramIndex`는 SDK 인덱스다. 효과 추가·삭제·재정렬 또는 프로젝트 교체 뒤에는 대상 프로퍼티를 새로 얻는다. 라이브러리에는 현재 프로젝트에 속한 실제 `Property` 객체를 전달한다. [효과와 프로퍼티 Match Name](SUPPORT.md)

아래 함수는 기존 Levels 키의 RGB Gamma를 바꾸고, 라이브러리가 재조회한 값으로 시각·키 개수·Gamma를 확인한다. `effectIndex`는 레이어의 `ADBE Effect Parade` 안에서 1부터 시작하는 인덱스다.

```jsx
function editLevelsGammaAtKey(layer, effectIndex, keyIndex, gamma) {
    var aex = requireAex();
    if (!aex.effectManager || !aex.effectManager.levels ||
        typeof aex.effectManager.levels.setKeyValues !== "function") {
        throw new Error("Levels key editing requires AExtendedScript 0.7.0 or later.");
    }
    var effects = layer.property("ADBE Effect Parade");
    var effect = effects && effects.property(effectIndex);
    if (!effect || effect.matchName !== "ADBE Easy Levels2") {
        throw new Error("Choose the intended Levels effect instance.");
    }
    var property = effect.property("ADBE Easy Levels2-0002");
    var levels = aex.effectManager.levels;
    var original = levels.getKey(property, keyIndex);
    var edited = levels.setKeyValues(property, keyIndex, "rgb", {gamma: gamma});
    if (edited.keyIndex !== keyIndex || edited.keyCount !== original.keyCount ||
        edited.time !== original.time || Math.abs(edited.channels.rgb.gamma - gamma) > 0.000001) {
        throw new Error("The keyframe readback differs from the requested edit.");
    }
    return edited;
}
```

키프레임을 다룰 때는 아래 선택 기준을 사용한다.

| 의도 | 호출 및 주의점 |
| --- | --- |
| 시각에 평가된 값 읽기 | `get(property[, time])`. 평가 대상은 표현식 적용 전 값이며, Curves의 키 사이 값에는 포인트 모드 구조가 없을 수 있다. |
| 저장된 키 읽기 | `getKey(property, index)`. 현재 CTI와 관계없이 1부터 시작하는 키를 조회한다. |
| 정적 값 편집 | `setPoints` 또는 `setValues`. 시간 불변의 프로퍼티가 필요하다. |
| 새 키 만들기 | `addKey`. 시각은 컴포지션 내부 초다. 반환값의 `keyIndex`를 후속 작업에 사용한다. |
| 기존 키 편집 | `setKeyPoints` 또는 `setKeyValues`. 기존 키 시각과 보간은 유지된다. |

명시 시각은 10µs로 반올림되며, `addKey`는 대상 시각과 5µs 이내에 키가 있으면 `KEY_ALREADY_EXISTS`를 던진다. 기존 키를 갱신할 책임은 호출자에게 있다. 새 키는 정적 값 또는 앞선 저장 키를 복사해 수정하며, 가장 이른 키 앞에서는 가장 이른 키를 사용한다. Curves는 지정한 채널의 점 전체를 교체하고, Levels와 Hue/Saturation은 전달한 필드만 바꾼다. Hue/Saturation의 경계 입력은 `[315, 345, 15, 45]`와 같이 0°를 통과하는 원래 순서를 사용한다. [인수와 결과 스키마](API.md#custom-value)

## 오류 처리와 통합 검수

| 상황 | 호출자 동작 |
| --- | --- |
| `UNSUPPORTED_BUILD`, `UNSUPPORTED_LANGUAGE`, `UNSUPPORTED_EFFECT_BUILD` | AE 빌드·UI 언어·효과 버전을 기록하고 해당 기능이 실행될 수 있는지 지원표에서 확인한다. |
| `COMP_NOT_FOUND`, `PROPERTY_NOT_FOUND` | 현재 프로젝트에서 대상을 다시 해석한다. |
| `PRECONDITION_FAILED` | 렌더 큐·뷰어·선택·잠금·활성 표현식·키 개수 중 해당 API의 조건을 확인한다. |
| `UNSUPPORTED_LAYOUT` | Inspector로 `layout`, `byteLength`, `prefixHex`를 확인한다. Curves의 저장 키는 `getKey`로 다시 조회할 수 있다. |
| `WRITE_NOT_CONFIRMED` 또는 쓰기 도중 예외 | 이미 반영된 변경이 있을 수 있으므로 현재 값과 키 개수를 다시 읽고 복구 여부를 정한다. |

의미 쓰기 한 번은 AE Undo 한 단계다. 같은 값만 쓰는 호출은 Undo 항목을 만들지 않는다. 여러 API 호출의 일부가 실패하면 앞선 호출의 결과가 남을 수 있으므로, 선행 검사를 하고 성공한 항목을 기록한다. AE 호스트에서 작업 전후 값, 결과 렌더, 대표 Undo/Redo 및 저장 후 재열기를 검수한다. [배포 빌드의 검증 범위](VERIFICATION.md) · [LLM 에이전트 가이드](LLM-AGENTS.md)
