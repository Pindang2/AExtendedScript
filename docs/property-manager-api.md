# `appx.propertyManager` · F3 개발 빌드

일반 속성과 Expression Controls는 ExtendScript로 읽고 쓴다. `describe`, `encode`, `apply`에서 원래 효과 타입을 검증할 때와 등록된 Curves·Levels·Hue/Saturation Custom Value에 접근할 때는 AEGP를 쓴다. F3 개발 빌드의 `appx.version`은 `0.8.0`이다. `appx`가 등록된 상태에서 `appx.propertyManager && typeof appx.propertyManager.apply === "function"`으로 F3 API를 확인할 수 있다. [실제 AE 검증](validation.md#2026-11-30--계획-f3-property-manager)

## 호출과 반환값

| 호출 | 동작 |
| --- | --- |
| `describe(property)` | 현재 프로젝트의 `Property` 또는 `PropertyGroup`에서 JSX 타입, Match Name, SDK 타입과 기능을 조회한다. 직접 효과 파라미터의 SDK 조회가 실패하면 `paramTypeStatus: "unknown"`과 `metadataError`를 제공한다. |
| `getValue(property)` | 소유 컴포지션의 현재 시간에서 표현식 적용 전 값을 읽는다. |
| `getValueAtTime(property, time[, {preExpression: boolean}])` | 컴포지션 시간(초)에서 샘플링한다. 기본값은 `preExpression: true`다. |
| `getValueAtKey(property, index)` | 1부터 시작하는 키 인덱스에 저장된 값을 읽는다. |
| `setValue(property, value)` | 키나 활성 표현식이 없는 속성의 정적 값을 쓰고 실제 값을 돌려준다. |
| `setValueAtKey(property, index, value)` | 저장된 키의 값을 변경하고 다시 읽는다. 키 시각과 개수를 확인한다. |
| `setValueAtTime(property, time, value, {keyMode})` | `insert`는 새 키만 추가하고, `update`는 기존 키만 수정하며, `upsert`는 둘 다 허용한다. 유효 시간 범위는 `0 <= time < comp.duration`이다. |
| `getExpression(property)` | `{text, enabled, error}`를 반환한다. |
| `setExpression(property, text[, {enabled: boolean}])` | 표현식을 설정하고 상태를 다시 읽는다. 기본적으로 비어 있지 않은 표현식은 활성화되며, 빈 문자열은 표현식을 지운다. |
| `getMenuItems(property)` | AE의 `propertyParameters`에서 읽은 문자열 배열을 복사해 반환한다. getter는 AE 26.0부터 제공된다. |
| `setMenuItems(property, items[, {selection: index}])` | 정적 Dropdown Menu Control의 항목과 선택을 바꾸고 AE가 반환한 새 `Property`를 돌려준다. |
| `encode(property[, options])` | 현재 샘플 또는 저장된 키 하나를 JSON으로 직렬화할 수 있는 버전 1 record로 만든다. |
| `decode(record)` | record의 스키마, 타입, codec, 단위, 값을 검증하고 새 객체를 반환한다. AE 상태에 접근하지 않는다. |
| `apply(property, record[, destination])` | record와 현재 대상의 타입, 단위, 필요 시 레이아웃과 메뉴를 대조한 뒤 쓴다. 대상의 실제 값 또는 Custom Value 결과를 반환한다. |

`describe`의 `capabilities`는 `read`, `write`, `keys`, `expressions`, `readMenu`, `writeMenu`, `encode`, `apply`를 제공한다. 일반 속성의 키와 표현식은 AE의 `canVaryOverTime`과 `canSetExpression`을 따른다. 등록된 Custom Value의 `layout`은 해당 어댑터가 기대하는 레이아웃이다. 실제 샘플의 레이아웃과 편집 가능 상태는 각각의 호출에서 다시 검사한다. `effectIndex`는 레이어 효과의 0 기반 진단 인덱스이며 `paramIndex`는 SDK 스트림 인덱스다. Dropdown Menu Control의 Match Name에는 프로젝트에서 생성한 `Pseudo/@@…` 식별자가 들어갈 수 있다.

일반 JSX 값은 유한한 숫자, AE의 `PropertyValueType`과 길이가 일치하는 좌표 또는 RGBA 배열, 현재 컴포지션의 레이어 인덱스, 소유 레이어의 마스크 인덱스다. Layer Control에 같은 컴포지션의 레이어 객체를 전달할 수도 있다. 참조에 `0`을 쓰면 선택이 해제된다. Checkbox Control은 입력으로 불리언과 `0/1`을 허용하고 값 API는 JSX 숫자 `0/1`을 반환한다. 정적 쓰기와 키 쓰기는 활성 표현식이 없는 상태에서 실행한다. 레이어 잠금이나 Render Queue 렌더 중에는 쓰기를 거부한다.

## Dropdown 선택과 항목

선택값은 1부터 시작하는 정수이고 구분자도 인덱스를 차지한다. `setValue` 또는 키 메서드로 선택을 바꾸면 항목 텍스트가 유지된다. `setMenuItems`는 항목 전체를 교체한다. `"(-"`로 구분자를 넣을 수 있고, 선택 대상으로 구분자를 지정할 수 없다. 항목에 빈 문자열, 중복, 역슬래시 또는 제어 문자를 사용할 수 없다. `selection`을 생략하면 기존 **숫자 인덱스**를 유지한다. 새 목록에서 해당 인덱스를 선택할 수 없으면 호출 전에 거부한다.

```jsx
var pm = appx.propertyManager;
var menu = effects.addProperty("ADBE Dropdown Control").property(1);
menu = pm.setMenuItems(menu, ["Draft", "(-", "Final"], { selection: 3 });
var labels = pm.getMenuItems(menu);
pm.setValue(menu, 1);
```

AE가 반환한 `menu`를 이후 호출에 사용한다. 교체 과정에서 같은 효과 그룹의 보관된 참조도 무효화될 수 있으므로 필요할 때 계층에서 다시 찾는다. 메뉴 교체는 키프레임이나 활성 표현식이 있는 Dropdown에서 거부된다. 메뉴 문자열은 AE의 현재 코드 페이지를 따르며 코드 페이지 왕복에 실패하면 `WRITE_NOT_CONFIRMED`를 반환한다.

## Record와 적용 대상

| `encode` 옵션 | `record.sample` |
| --- | --- |
| 생략 또는 `{sample: "current"}` | `{kind: "evaluated", time, preExpression: true}` |
| `{sample: "static"}` | 키나 활성 표현식이 없는 속성의 `{kind: "static"}` |
| `{sample: "key", index: 2}` | 저장된 키의 `{kind: "key", time, index: 2}` |

`apply`의 기본 목적지는 정적 값이다. `{keyIndex: 2}`로 기존 키를 수정하고, `{time: 1, keyMode: "insert" | "update" | "upsert"}`로 시간을 지정할 수 있다. 원본 샘플에 기록된 시간과 인덱스는 출처를 설명한다. 적용 대상과 목적지는 호출자가 전달한다.

일반 효과 속성은 원래 PF 타입, JSX 타입, SDK 스트림 타입, codec과 단위가 일치하면 서로 다른 효과에도 적용할 수 있다. 같은 PF Checkbox를 사용한 Checkbox Control과 Gaussian Blur가 검증 예다. 레이어 속성은 자체 Match Name과 부모 Match Name도 일치해야 한다. Popup 선택을 적용하려면 record의 `menuItems`와 대상의 항목이 순서까지 같아야 한다. 기존 F2 Popup record도 읽을 수 있으며, 적용에 필요한 항목 정보는 F3에서 다시 인코딩해 얻는다.

Layer/Mask 참조, 표현식, 전체 애니메이션, 효과 인스턴스 ID는 record에 포함되지 않는다. Popup의 항목 목록은 선택의 의미를 검증하는 맥락이며, 목록 교체는 `setMenuItems`에서 처리한다.

## 등록된 Custom Value

| 효과와 파라미터 Match Name | 레이아웃 및 codec | `record.value` |
| --- | --- | --- |
| `ADBE CurvesCustom` / `ADBE CurvesCustom-0001` | `curves.points.le` / `arb.curves.points.v1` | `channels` 안에 RGB, Red, Green, Blue, Alpha의 점 목록 |
| `ADBE Easy Levels2` / `ADBE Easy Levels2-0002` | `levels.le` / `arb.levels.v1` | `channels` 안에 5개 채널의 입력·출력 흑백점과 Gamma |
| `ADBE HUE SATURATION` / `ADBE HUE SATURATION-0003` | `hue-saturation.le` / `arb.hue-saturation.v1` | `master`와 `ranges`의 6색 조정값 및 경계 |

Custom Value의 조회 및 쓰기 결과는 기존 효과별 구조와 같다. `layout`, `time`, `timeValue`, `timeScale`, `keyCount`, `keyIndex`와 논리 값을 포함한다. 읽기는 표현식 적용 전 샘플에 한정되며, 키 시간은 기존 어댑터의 10 µs 단위와 5 µs 키 매칭 허용치를 사용한다. Curves는 검증된 포인트 모드에 한정되므로 Pencil이나 포인트가 없는 보간 샘플을 읽거나 적용할 때 레이아웃 오류가 발생할 수 있다.

Custom Value의 일반 setter는 전체 논리 값 또는 해당 효과의 조회 결과를 받는다. `apply`는 전체 레코드를 검증하고 지원되는 필드를 하나의 AE 변경으로 적용한다. 같은 값의 재적용에서는 기존 어댑터의 무변경 동작을 유지한다. 부분 편집은 기존 효과별 메서드를 사용한다. 미등록 ARB와 연결할 수 없는 레이아웃은 명시적 오류를 반환한다.

```jsx
var pm = appx.propertyManager;
var record = pm.encode(levelsProperty, {sample: "static"});
record.value.channels.rgb.gamma = 2;
record.value.channels.red.outputWhite = 0.75;
pm.apply(levelsProperty, record);
pm.apply(otherLevelsProperty, record, {time: 1, keyMode: "insert"});
```

## SDK 타입과 검증 범위

기준 환경은 Windows 11 26H2 x64, AE `26.5x89`, 영문 UI `en_US`, ExtendScript `main`이다. 다음 표의 **AE 검증**은 F2 실물 속성에서 관찰한 결과다.

| SDK ID 및 타입 | 값 / record codec | AE 검증 |
| --- | --- | --- |
| 0 `PF_Param_LAYER` | 현재 컴포지션 레이어 참조 | Layer Control 정적 읽기·쓰기. AE가 키·표현식을 제공하지 않음 |
| 1 `PF_Param_SLIDER` | 정수 / `pf.slider.v1` | AE fixture 미확보 |
| 2 `PF_Param_FIX_SLIDER` | 숫자 / `pf.fix-slider.v1` | AE fixture 미확보 |
| 3 `PF_Param_ANGLE` | 도 / `pf.angle.v1` | Angle Control 값·키·표현식 |
| 4 `PF_Param_CHECKBOX` | 불리언 record / `pf.checkbox.v1` | Checkbox Control 값·키·표현식, Gaussian Blur Checkbox 값 |
| 5 `PF_Param_COLOR` | RGBA / `pf.color.v1` | Color Control 값·키·표현식 |
| 6 `PF_Param_POINT` | 2좌표 / `pf.point.v1` | Point Control 값·키·표현식 |
| 7 `PF_Param_POPUP` | 선택 인덱스 / `pf.popup.v1` | Dropdown 값·키·표현식과 메뉴 조회·교체 |
| 9 `PF_Param_NO_DATA` | 메타데이터 | AE fixture 미확보 |
| 10 `PF_Param_FLOAT_SLIDER` | 숫자 / `pf.float-slider.v1` | Slider Control 값·키·표현식 |
| 11 `PF_Param_ARBITRARY_DATA` | 등록된 효과별 어댑터 | F3에서 Curves·Levels·Hue/Saturation의 정적·키 읽기와 쓰기, 레코드 적용을 검증했다. |
| 12 `PF_Param_PATH` | 소유 레이어의 마스크 참조 | Stroke의 마스크 선택·해제·범위 검사 |
| 13 `PF_Param_GROUP_START` | 메타데이터 | AE fixture 미확보 |
| 14 `PF_Param_GROUP_END` | 메타데이터 | AE fixture 미확보 |
| 15 `PF_Param_BUTTON` | 메타데이터 | AE fixture 미확보 |
| 18 `PF_Param_POINT_3D` | 3좌표 / `pf.point-3d.v1` | 3D Point Control 값·키·표현식 |

비효과 숫자, 2D·3D 좌표(공간 속성 포함), RGBA는 각각 `jsx.one-d.v1`, `jsx.two-d.v1`, `jsx.three-d.v1`, `jsx.two-d-spatial.v1`, `jsx.three-d-spatial.v1`, `jsx.color.v1`을 사용한다. 실제 확인한 일반 속성은 Opacity와 Position이다.

## 오류

- `INVALID_ARGUMENT` / `PROPERTY_NOT_FOUND`는 잘못된 입력, 참조 범위 또는 현재 프로젝트에 없는 대상을 알린다.
- `UNSUPPORTED_PROPERTY` / `PRECONDITION_FAILED`는 지원하지 않는 타입·연산 또는 현재 편집할 수 없는 상태를 알린다.
- `KEY_ALREADY_EXISTS` / `KEY_NOT_FOUND`는 요청한 키 연산과 실제 상태가 일치하지 않을 때 발생한다.
- `WRITE_NOT_CONFIRMED`는 AE가 변경을 거부하거나 읽어 온 결과가 요청과 다를 때 발생한다. 쓰기 호출은 Undo 그룹에 들어간다. 이 오류 뒤에는 AE 상태를 다시 읽고 필요하면 Undo한다.
- `TYPE_UNVERIFIED` / `INVALID_RECORD`는 원래 효과 타입을 확인할 수 없거나 입력 record가 계약에 맞지 않을 때 발생한다.
- `TYPE_MISMATCH` / `UNSUPPORTED_LAYOUT`은 record와 대상의 의미가 다르거나, AE에서 읽은 Custom Value가 검증된 레이아웃을 벗어날 때 발생한다.

[F2 호스트 테스트](../tests/phase_f2_property_manager.jsx) · [F3 호스트 테스트](../tests/phase_f3_property_manager.jsx) · [F3 호스트 로그](../out/phase-f3/property-host.txt)
