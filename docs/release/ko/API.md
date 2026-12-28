# appx 0.9.1 API

[Languages](../README.md)

기본 ExtendScript 엔진 `main`에서 내장 스크립트가 `appx`를 등록한다. `appx.version`은 API 버전 문자열이다. [설치](README.md#설치) · [기준 환경과 효과 식별자](SUPPORT.md) · [ES3 예제](EXAMPLES.md) · [개발자 가이드](DEVELOPER.md) · [LLM 에이전트 가이드](LLM-AGENTS.md)
[속성 관리자와 Shape Gradient](PROPERTY-MANAGER.md)

## 프레임 캡처

| 호출 | 반환값 |
| --- | --- |
| `appx.getCurrentCompView([full])` | 접두사 없는 RGBA8 PNG Base64 문자열. 실패 시 `Error`. |
| `appx.storeCurrentCompView(path[, full])` | `{success, path, err}`. 성공은 `path`에 절대 경로, 실패는 `err`에 메시지를 반환한다. |

`full`은 불리언이다. 생략하거나 `false`이면 Comp Downsample Factor, `true`이면 1:1로 렌더한다. 활성 Comp의 CTI, 전체 프레임 및 Straight Alpha를 사용한다. 기존 디렉터리나 확장자가 없는 경로에서는 `{CompName}_{HH-MM-SS-FF}.png`로 이름을 만들며 AE 표시 시작 시간을 반영한다. 명시적으로 지정하는 파일 확장자는 `.png`다. 부모 디렉터리가 있어야 하며 같은 파일은 성공한 쓰기로 교체한다.

## 명령 사전

`appx.appCommand.search(query)`는 영문 이름과 별칭을 검색해 `{alias, name, id, backend, build, language, platform, prerequisite, evidence, available, blockedBy}` 항목 배열을 반환한다. 빈 문자열은 전체 목록이다. 여러 검색어는 모두 같은 항목에 있어야 한다. `available`은 API 조건을 평가한 결과다.

`appx.appCommand.run(alias)`는 별칭과 환경, 뷰어 및 명령별 선택 조건을 다시 검사한다. 반환값 `{alias, id, backend, status: "dispatched"}`는 AE에 전달됐다는 뜻이다. 작업 결과는 레이어 수나 키 상태 등 관련 AE 프로퍼티로 확인한다. 오류에는 가능한 경우 `alias`가 포함된다. [전체 별칭과 전제조건](COMMANDS.md)

## 컴포지션과 타임라인

| 호출 | 반환값 |
| --- | --- |
| `appx.comp.getMostRecentlyUsed()` | 최근 사용한 `CompItem` 또는 `null` |
| `appx.comp.getShowLayerNames(comp)` | `true`면 Layer Name, `false`면 Source Name |
| `appx.comp.setShowLayerNames(comp, show)` | 적용 후 다시 읽은 표시 상태 |
| `appx.comp.getShowBlendModes(comp)` | Mode 열 표시 여부 |
| `appx.comp.setShowBlendModes(comp, show)` | 적용 후 다시 읽은 표시 상태 |

표시 API는 현재 프로젝트의 `CompItem`을 받아 대상 타임라인을 열 수 있다. `show`는 불리언이다. 기준 환경에서 표시 전환 자체는 Undo 기록을 만들지 않았다.

## Custom Value

`appx.effectManager.inspect(property[, time])`는 대상의 Match Name, `propertyValueType`, `streamType`, `paramType`, Comp·레이어·효과·파라미터 식별자, `keyCount`, 샘플 시각, `build`, `language`, `representation`, `layout`, `byteLength`, `prefixHex`, `base64`를 반환한다. `layout`은 확인한 값 구조에서만 문자열이다. `base64`는 AE의 라이브 복사본이다. [정확한 대상 Match Name](SUPPORT.md)

| 메서드 | `effectManager.curves` | `effectManager.levels` 및 `effectManager.hueSaturation` |
| --- | --- | --- |
| 평가값 조회 | `get(property[, time])` | `get(property[, time])` |
| 저장 키 조회 | `getKey(property, index)` | `getKey(property, index)` |
| 정적 편집 | `setPoints(property, channel, points)` | `setValues(property, group, values)` |
| 키 생성 | `addKey(property, time, channel, points)` | `addKey(property, time, group, values)` |
| 키 수정 | `setKeyPoints(property, index, channel, points)` | `setKeyValues(property, index, group, values)` |

시각은 컴포지션 내부 초다. 조회에서 생략하면 CTI를 사용한다. 명시 입력은 10µs 단위로 반올림하고 절댓값 최대 21474.83647초를 받는다. 키는 컴포지션 길이 안에서 생성한다. 기존 키와 5µs 이내로 겹치면 거부한다. 새 키는 바로 앞 저장 키를 복사해서 선택값을 바꾼다. 첫 키보다 앞이면 가장 이른 키, 키가 없으면 정적 값이 바탕이다. 키 인덱스는 1부터 시작한다.

모든 의미 API의 결과에는 `layout`, 초 단위 `time`, 분수 표현 `timeValue`·`timeScale`, `keyCount`, `keyIndex`가 있다. 조회한 평가값과 정적 편집의 `keyIndex`는 `null`이다. Curves와 Levels는 `channels`, Hue/Saturation은 `master` 및 `ranges`에 해석된 값을 담는다.

- **Curves**의 채널 키는 `rgb`, `red`, `green`, `blue`, `alpha`다. 점 배열은 2–16개의 `[x, y]`이고 좌표는 0–255의 정수다. X는 중복 없이 증가해야 한다. 평가된 보간 LUT에서 점 정보를 얻을 수 없으면 `UNSUPPORTED_LAYOUT`을 반환한다. 원본 복사본은 Inspector에서 읽을 수 있다.
- **Levels**는 Curves와 같은 채널 키를 사용한다. `inputBlack`, `inputWhite`, `outputBlack`, `outputWhite`에서 검정 0·기준 흰색 1을 사용하며 유한값 −10000–10000을 받는다. `gamma`는 0–5다.
- **Hue/Saturation**의 그룹 키는 `master`, `reds`, `yellows`, `greens`, `cyans`, `blues`, `magentas`다. `hue`는 −180–180° 정수, `saturation`과 `lightness`는 −100–100 정수다. 개별 범위의 `window`는 0–359°의 `[outerStart, innerStart, innerEnd, outerEnd]`이며 색상환에서 한 바퀴 미만의 순서를 따라야 한다. 예를 들어 `[315,345,15,45]`는 0°를 통과한다. Colorize가 켜져 있으면 화면에 Colorize 결과가 표시된다.

실제 Custom Value 쓰기는 AE Undo 한 단계로 묶는다. 변경 없이 같은 값을 정적 또는 기존 키에 쓰면 Undo 항목을 만들지 않는다. 지정한 필드나 채널 외의 값과 대상 외 키는 원래 바이트를 보존한다.

## 실패 처리

명령, 컴포지션, 효과 API는 `code`와 `message`가 있는 `Error`를 던진다. 자주 발생하는 사례는 `INVALID_ARGUMENT`, `UNKNOWN_COMMAND`, `COMP_NOT_FOUND`, `UNSUPPORTED_BUILD`, `UNSUPPORTED_LANGUAGE`, `UNSUPPORTED_EFFECT_BUILD`, `UNSUPPORTED_PROPERTY`, `UNSUPPORTED_LAYOUT`, `PRECONDITION_FAILED`, `KEY_ALREADY_EXISTS`, `KEY_NOT_FOUND`다. `PRECONDITION_FAILED`는 대상이 잠겼거나 렌더 중이거나 호출에 필요한 선택·포커스·정적 상태가 맞지 않을 때 발생할 수 있다. `WRITE_NOT_CONFIRMED`는 AE 쓰기 이후 다시 읽은 값이 다를 때 발생하며, 앞선 쓰기가 적용됐을 수 있다.
