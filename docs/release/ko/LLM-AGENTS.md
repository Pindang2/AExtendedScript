# AExtendedScript를 사용하는 LLM 에이전트 가이드

[Languages](../README.md)

이 문서는 After Effects 호스트에서 실행하는 ExtendScript `.jsx`를 작성하거나 검토하는 에이전트의 참조다. 계약은 AExtendedScript **0.9.1**, Windows x64, 데스크톱 AE `26.5x89`, 영문 UI `en_US`, 기본 ExtendScript 엔진 `main`에 고정한다. 실제 지원 여부는 호스트 정보와 API의 사전 검사 결과로 확인한다. [지원표](SUPPORT.md) · [API 계약](API.md)
[속성 관리자와 Shape Gradient](PROPERTY-MANAGER.md)

## 코드 작성 순서

1. 사용자가 원하는 작업과 대상 컴포지션·레이어·효과 인스턴스·시각·채널·변경값을 확인한다. 파일을 쓴다면 출력 경로와 동명 파일 처리 방식을 정한다.
2. AE의 `app.version`, `app.isoLanguage`, `$.engineName`을 확인한다. 진입점에서 `typeof appx`와 필요한 메서드를 검사한다. `appx`를 사용할 수 없으면 설치 상태, AE의 초기화 시점과 실행 엔진을 진단한다. [설치 확인](README.md#설치-확인)
3. 일반 숫자·텍스트·레이어 프로퍼티는 표준 JSX API로 처리한다. 캡처, 검증된 메뉴 명령, 타임라인 표시, 지원 효과의 Custom Value는 아래 진입점을 사용한다.
4. ES3 문법으로 작성한다. `var`, `function`, 일반 반복문, `try/catch/finally`, AE가 제공하는 `File`·`Folder`를 사용한다. `JSON`의 존재가 필요한 코드는 통합 대상의 런타임에서 확인하거나 호환 경로를 둔다. [Adobe의 ExtendScript 환경 설명](https://developer.adobe.com/uxp/migration-center/uxp-for-extendscript-devs/)
5. 현재 프로젝트에서 대상을 해석한다. 같은 효과가 여러 개면 사용자가 지정한 인스턴스나 현재 선택을 확인한다. 효과 목록을 바꾸거나 프로젝트를 교체했다면 실제 `Property`를 다시 얻는다.
6. 호출 뒤 반환값과 실제 AE 상태를 확인한다. 실패한 단계와 적용이 확인된 단계를 구분해 기록한다. [개발자 검수 가이드](DEVELOPER.md#오류-처리와-통합-검수)

## 사용할 API

| 의도 | 정확한 호출 또는 반환값 |
| --- | --- |
| 활성 컴포지션의 PNG Base64 | `appx.getCurrentCompView([full])`. 접두사 없는 문자열 또는 예외. |
| 활성 컴포지션을 PNG로 저장 | `appx.storeCurrentCompView(path[, full])`. `{success, path, err}`에서 `success`를 검사한다. 부모 폴더가 있어야 하고 같은 파일은 성공 시 교체된다. |
| 메뉴를 검색하거나 실행 | `appx.appCommand.search(query)`, `appx.appCommand.run(alias)`. 검색에는 영문 이름·별칭을 쓴다. `run`의 별칭은 대소문자를 포함해 카탈로그와 일치해야 한다. [명령 카탈로그](COMMANDS.md) |
| 최근 컴포지션 | `appx.comp.getMostRecentlyUsed()`는 `CompItem` 또는 `null`을 반환한다. |
| 타임라인 열 | `getShowLayerNames(comp)`·`setShowLayerNames(comp, show)`, `getShowBlendModes(comp)`·`setShowBlendModes(comp, show)`를 `appx.comp` 아래에서 호출한다. |
| Custom Value 구조 읽기 | `appx.effectManager.inspect(property[, time])`. `base64`는 라이브 원본의 진단용 복사본이다. `layout`이 `null`이면 의미 코덱 지원 여부를 확인한다. |

캡처의 `full`은 불리언이다. `false`는 Comp 다운샘플, `true`는 1:1이다. 캡처 API는 활성 컴포지션의 CTI를 읽으므로 지정한 컴포지션과 시각이 필요하면 먼저 그 뷰어를 활성화하고 CTI를 설정한다. 임시로 바꾼 CTI는 `finally`에서 복원한다. 명령 실행에는 포커스된 Composition 뷰어와 명령의 선택 조건이 필요하다.

## Custom Value 작성 규칙

효과를 `layer.property("ADBE Effect Parade")`에서 찾고, 인덱스와 Match Name으로 대상 인스턴스를 확인한다. 그 효과 안의 아래 프로퍼티 객체를 전달한다.

| `appx.effectManager` 하위 API | 효과 Match Name | 프로퍼티 Match Name | 채널 및 값 |
| --- | --- | --- | --- |
| `curves` | `ADBE CurvesCustom` | `ADBE CurvesCustom-0001` | `rgb/red/green/blue/alpha`. `[x,y]` 2–16개, 정수 0–255, X 오름차순·중복 없음. |
| `levels` | `ADBE Easy Levels2` | `ADBE Easy Levels2-0002` | 같은 채널 키. `inputBlack/inputWhite/outputBlack/outputWhite`는 검정 0·기준 흰색 1, `gamma`는 0–5. |
| `hueSaturation` | `ADBE HUE SATURATION` | `ADBE HUE SATURATION-0003` | `master/reds/yellows/greens/cyans/blues/magentas`. `hue`는 ±180°, `saturation/lightness`는 ±100의 정수. 개별 범위에는 0–359° 정수 네 개의 `window`가 있다. |

- 평가값은 `get(property[, time])`, 저장된 키는 `getKey(property, index)`로 읽는다. `index`는 1부터 시작한다. Curves의 보간 평가값에 포인트 구조가 없으면 저장된 키를 `getKey`로 읽고 해당 시각의 원본은 Inspector에서 확인한다.
- 정적 편집은 Curves의 `setPoints(property, channel, points)`와 두 설정 API의 `setValues(property, group, values)`를 사용한다. 대상은 키프레임과 활성 표현식이 없는 시간 불변 값이어야 한다.
- 새 키는 `addKey(property, time, channelOrGroup, pointsOrValues)`로 만든다. `time`은 컴포지션 내부 **초**다. 0 이상이고 컴포지션 길이 미만인 값을 넘긴다. 입력을 10µs 단위로 반올림한 뒤 기존 키와 5µs 이내면 `KEY_ALREADY_EXISTS`가 발생한다. 후속 호출에는 결과의 `keyIndex`를 사용한다.
- 기존 키는 Curves의 `setKeyPoints(property, index, channel, points)`와 두 설정 API의 `setKeyValues(property, index, group, values)`로 편집한다. 기존 시간에 쓰려는 의도라면 그 키의 실제 인덱스를 다시 확인한다. 시간·보간과 나머지 키는 유지된다.
- Curves의 `points`는 선택 채널 전체 제어점이다. Levels와 Hue/Saturation의 `values`에는 수정할 필드만 넣는다. Hue/Saturation의 순환 경계 `[315,345,15,45]`는 같은 순서로 전달한다. Colorize가 켜져 있으면 H/S/L 설정이 저장되고 화면에는 Colorize 렌더가 표시된다.

값은 Curves·Levels의 `channels` 또는 Hue/Saturation의 `master`·`ranges`에서 읽는다. `keyCount`는 전체 키 개수다. `keyIndex`는 저장된 키에서만 숫자다. Custom Value 편집에는 공개 의미 API의 입력과 반환값을 사용한다. [데이터 계약](API.md#custom-value)

## API 반환값으로 키를 확인하는 예

현재 프로젝트의 Hue/Saturation Channel Range 프로퍼티와 비어 있는 컴포지션 시각을 받아 Reds 채도의 키를 추가하고 저장된 값을 다시 읽는다.

```jsx
function addVerifiedRedsKey(property, seconds, saturation) {
    if (typeof appx !== "object" || !appx || !appx.effectManager ||
        !appx.effectManager.hueSaturation ||
        typeof appx.effectManager.hueSaturation.addKey !== "function") {
        throw new Error("Hue/Saturation key editing requires AExtendedScript 0.8.0.");
    }
    var hue = appx.effectManager.hueSaturation;
    var added = hue.addKey(property, seconds, "reds", {saturation: saturation});
    var stored = hue.getKey(property, added.keyIndex);
    if (stored.keyCount !== added.keyCount || stored.time !== added.time ||
        stored.ranges.reds.saturation !== saturation) {
        throw new Error("The stored Reds key differs from the requested key.");
    }
    return stored;
}
```

## 실패와 검증 보고

| 관찰 | 처리 방법 |
| --- | --- |
| `UNSUPPORTED_BUILD`, `UNSUPPORTED_LANGUAGE`, `UNSUPPORTED_EFFECT_BUILD` | 지원 조건과 실제 값을 보고한다. 같은 작업을 수행하는 표준 JSX API가 있다면 적용 가능한 범위를 설명한다. |
| `UNKNOWN_COMMAND`, `PRECONDITION_FAILED` | 등록 별칭과 대상·뷰어·선택·렌더 큐·잠금·키 상태 중 호출에 관련된 조건을 확인한다. |
| `KEY_ALREADY_EXISTS`, `KEY_NOT_FOUND` | 현재 키 개수와 실제 시각을 재조회하고 사용자 의도에 맞는 생성 또는 편집 호출을 선택한다. |
| `UNSUPPORTED_LAYOUT` | 효과와 프로퍼티 Match Name, 샘플 시각, `layout`, 바이트 수, 헤더 접두사를 기록한다. |
| `WRITE_NOT_CONFIRMED` | 대상 상태와 키 개수를 다시 읽은 뒤 재시도 또는 Undo 필요 여부를 판단한다. 앞선 쓰기가 반영됐을 수 있다. |

`available`은 명령 사전 검사 결과이고 `status: "dispatched"`는 명령 전달 결과다. 실제 레이어 수나 키 상태처럼 작업 결과를 나타내는 AE 값을 읽어 완료를 확인한다. 효과의 시각적 변경이 필요하면 테스트 씬의 픽셀이나 렌더도 비교한다. 최종 보고에는 스크립트 구문 검사, 모의 호스트 검사, 실제 AE 관찰 중 수행한 항목을 명시한다. 실제 AE에 접근할 수 없으면 남은 호스트 검사를 적는다. [검증 예시](VERIFICATION.md) · [전체 사용 예제](EXAMPLES.md)
