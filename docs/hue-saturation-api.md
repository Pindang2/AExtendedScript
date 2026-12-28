# Hue/Saturation API

AExtendedScript 0.8.0의 `appx.effectManager.hueSaturation`는 AE 내장 Hue/Saturation의 Master와 여섯 색상 범위를 읽고 편집한다. 검증 환경은 Windows 11 26H2 x64, AE `26.5x89`, 영문 UI `en_US`, `Hue_Sat.aex` `26.5.0.89`다. 단일 `.aex`로 등록한다. [실제 AE 검증](validation.md#2026-11-28--계획-e3-huesaturation)

## 대상과 사용 예

현재 프로젝트의 레이어에 추가된 `ADBE HUE SATURATION` 효과에서 `ADBE HUE SATURATION-0003` 프로퍼티를 얻는다. Effect Controls에서 이 값의 이름은 **Channel Range**다.

```jsx
var layer = app.project.activeItem.selectedLayers[0];
var effect = layer.property("ADBE Effect Parade").property("ADBE HUE SATURATION");
var property = effect.property("ADBE HUE SATURATION-0003");
var hue = appx.effectManager.hueSaturation;

hue.setValues(property, "master", {lightness: -20});
hue.setValues(property, "reds", {saturation: -100, window: [340, 355, 5, 20]});

hue.addKey(property, 0, "master", {lightness: 0});
hue.addKey(property, 1, "reds", {saturation: -45});
hue.setKeyValues(property, 2, "master", {lightness: -25});
hue.setKeyValues(property, 2, "reds", {hue: -60, saturation: 0, lightness: 15});

var sample = hue.getKey(property, 2);
var redsHue = sample.ranges.reds.hue;
```

범위 이름은 `master`, `reds`, `yellows`, `greens`, `cyans`, `blues`, `magentas`다. 편집 객체에는 아래 필드를 하나 이상 넣을 수 있다. 쓰기 한 번에 지정한 그룹의 해당 필드만 갱신한다.

| 필드 | 쓰기 범위 |
| --- | --- |
| `hue` | −180°부터 +180°까지 정수 |
| `saturation`, `lightness` | −100부터 +100까지 정수 |
| `window` | 개별 색상 범위의 `[outerStart, innerStart, innerEnd, outerEnd]`. 각도는 0°부터 359°까지 정수다. 안쪽 두 경계 사이에는 조정량 전체가 적용되고, 안쪽과 바깥쪽 경계 사이에서 조정량이 점차 줄어든다. |

경계 네 개는 색상환에서 한 바퀴 미만의 같은 방향 순서를 따라야 한다. Reds 기본값 `[315, 345, 15, 45]`처럼 0°를 통과하는 순서를 그대로 사용한다. 인접 경계가 같은 각도에 위치할 수 있으며 바깥쪽 경계는 너비가 있는 구간을 이뤄야 한다. Master에는 경계가 없다. 조회는 프로젝트에 이미 저장된 부호 있는 정수 값을 그대로 반환한다. 일반 보조 컨트롤로 입력한 −720° 같은 Hue도 읽을 수 있다. [Adobe Hue/Saturation 컨트롤](https://helpx.adobe.com/after-effects/desktop/adjust-colors/work-with-color-correction-effects/color-correction-effects.html)

Channel Control과 Colorize는 일반 JSX 프로퍼티로 접근할 수 있다. `-0002`는 Channel Control이고 `-0007`부터 `-0010`까지는 Colorize 토글·Hue·Saturation·Lightness다. Colorize가 켜져 있으면 Master나 개별 범위의 설정을 저장해도 화면에는 Colorize 결과가 표시된다. [Colorize 검증](validation.md#2026-11-28--계획-e3-huesaturation)

## 호출

| 메서드 | 동작 |
| --- | --- |
| `get(property[, time])` | 컴포지션의 현재 시간 또는 지정 시각의 표현식 적용 전 값을 읽는다. |
| `getKey(property, index)` | 1부터 시작하는 인덱스로 저장된 키를 읽는다. |
| `setValues(property, range, values)` | 시간 불변의 정적 Channel Range에서 지정 필드를 편집한다. |
| `addKey(property, time, range, values)` | 새 키를 추가하고 지정 필드를 편집한다. 첫 키에는 정적 값, 그 다음부터는 앞선 저장 키를 복사한다. 가장 이른 키 앞에는 가장 이른 키를 복사한다. |
| `setKeyValues(property, index, range, values)` | 기존 키의 지정 필드를 편집하고 시간·보간 유형과 다른 키를 보존한다. |

`time`은 컴포지션 내부 초이며, 입력은 10µs 단위로 반올림한다. 새 키는 0 이상이고 컴포지션 길이 미만이어야 한다. 기존 키의 시각과 5µs 이내에 겹치는 입력은 거부한다. 반환 객체에는 `layout: "hue-saturation.le"`, `time`·`timeValue`·`timeScale`, `keyCount`, `keyIndex`, `master`, `ranges`가 있다. `keyIndex`는 저장된 키를 직접 다룰 때만 1부터 시작하는 숫자다. 평가값 조회와 정적 쓰기에서는 `null`이다.

AE의 180바이트 설정값에서 지정한 필드만 바꾼다. 호출은 AE Undo 한 단계로 묶으며, 동일한 정적 값 또는 기존 키 쓰기는 Undo 항목을 만들지 않는다. 쓰기 뒤 AE에서 키 개수와 전체 설정 바이트를 다시 읽어 확인한다.

잘못된 인수는 `INVALID_ARGUMENT`, 겹치는 키 시각은 `KEY_ALREADY_EXISTS`, 없는 키 인덱스는 `KEY_NOT_FOUND`다. 잠긴 레이어나 활성 표현식에 대한 쓰기, 애니메이션된 스트림에 대한 정적 쓰기, 렌더 큐 실행 중 접근은 `PRECONDITION_FAILED`다. 지원 환경, 효과 파일 버전, 레이아웃과 맞지 않는 호출은 `UNSUPPORTED_*` 오류로 반환된다. `WRITE_NOT_CONFIRMED`는 AE 쓰기 뒤 재조회가 기대와 다른 경우이며 쓰기 자체가 적용됐을 수 있다.
