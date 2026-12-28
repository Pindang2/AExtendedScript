# Levels API

AExtendedScript 0.7.0의 `appx.effectManager.levels`는 AE 내장 Levels의 채널별 값을 읽고 편집한다. 검증 환경은 Windows 11 x64, AE `26.5x89`, 영문 UI `en_US`, `Levels2.aex` `26.5.0.89`다. 단일 `.aex` 설치로 등록된다. [실제 AE 검증](validation.md#2026-11-28--계획-e2-levels)

현재 프로젝트의 레이어에 추가된 Levels 효과 `ADBE Easy Levels2`에서 `ADBE Easy Levels2-0002` 프로퍼티를 얻는다. Effect Controls에서는 **Histogram**으로 표시된다. 한 번의 쓰기로 한 채널의 지정된 필드를 갱신한다.

```jsx
var layer = app.project.activeItem.selectedLayers[0];
var effect = layer.property("ADBE Effect Parade").property("ADBE Easy Levels2");
var histogram = effect.property("ADBE Easy Levels2-0002");
var levels = appx.effectManager.levels;

levels.setValues(histogram, "rgb", {gamma: 2});
levels.setValues(histogram, "red", {outputWhite: 0.5});
levels.addKey(histogram, 0, "rgb", {gamma: 1});
levels.addKey(histogram, 1, "rgb", {gamma: 0.5});
levels.setKeyValues(histogram, 2, "rgb", {gamma: 4});

var saved = levels.getKey(histogram, 2);
var sampled = levels.get(histogram, 0.5);
```

`channel`은 `rgb`, `red`, `green`, `blue`, `alpha` 중 하나다. `values`에 아래 필드를 하나 이상 넘긴다.

| 필드 | 단위 및 쓰기 범위 |
| --- | --- |
| `inputBlack`, `inputWhite`, `outputBlack`, `outputWhite` | 검정 0, 기준 흰색 1. 유한한 수를 −10000부터 10000까지 받는다. 8bpc UI에 표시되는 흰색 255는 API에서 1이다. |
| `gamma` | 기본값 1. AE 숫자 프로퍼티의 허용 범위인 0–5를 받는다. |

값은 AE의 32비트 부동소수점 설정으로 저장된다. 지정한 필드만 쓰고, 다른 채널·필드와 8바이트 헤더는 바이트 단위로 보존한다. 범위는 입력 계약이며 실제 픽셀 비교는 검증 기록의 8bpc 장면을 기준으로 한다. `sdat` 히스토그램 캐시는 AE가 관리한다.

| 메서드 | 동작 |
| --- | --- |
| `get(property[, time])` | 컴포지션의 현재 시간 또는 지정 시각에서 표현식 적용 전 설정을 조회한다. |
| `getKey(property, index)` | 1부터 시작하는 인덱스로 저장된 키를 조회한다. |
| `setValues(property, channel, values)` | 키프레임과 활성 표현식이 없는 시간 불변 프로퍼티의 정적 값을 편집한다. |
| `addKey(property, time, channel, values)` | 새 키를 추가한다. 최초의 키는 정적 값, 다음부터는 바로 앞 저장 키를 복사한 뒤 지정한 필드를 갱신한다. 가장 이른 키보다 앞에 삽입하면 가장 이른 키를 복사한다. |
| `setKeyValues(property, index, channel, values)` | 기존 키의 지정 필드를 편집하고 시간·보간 유형·다른 키를 보존한다. |

`time`은 컴포지션 내부 초다. 입력은 10µs 단위로 반올림한다. 새 키는 0 이상이고 컴포지션 길이 미만이어야 하며, 기존 키와 5µs 이내에 겹치는 입력은 거부한다. 결과 객체에는 `layout: "levels.le"`, `time`·`timeValue`·`timeScale`, `keyCount`, `keyIndex`, `channels`가 있다. `keyIndex`는 저장된 키에서만 숫자이며 나머지 호출에서는 `null`이다. `channels`는 다섯 채널 각각의 설정 객체를 담는다.

쓰기는 AE Undo 한 단계로 묶고, 적용된 값과 키 개수를 다시 읽어 확인한다. 같은 값을 정적 또는 기존 키에 쓰면 Undo 항목을 만들지 않는다. 동일 JSX 호출 안에서 AE 숫자 보조 컨트롤이 직전 값을 반환할 수 있다. 현재 설정을 즉시 확인하려면 위 API의 반환값이나 `get()`·`getKey()`를 사용한다. 타임라인 이동 후 Effect Controls에 새 Gamma와 히스토그램 표시가 갱신되는 것을 확인했다.

잘못된 입력은 `INVALID_ARGUMENT`, 중복 시각은 `KEY_ALREADY_EXISTS`, 없는 인덱스는 `KEY_NOT_FOUND`다. 쓰기 중 잠긴 레이어나 활성 표현식, 애니메이션 값에 대한 정적 쓰기와 렌더 큐 실행 중 접근은 `PRECONDITION_FAILED`다. 지원하지 않는 환경·효과 버전·레이아웃에는 `UNSUPPORTED_*` 오류가 발생한다. `WRITE_NOT_CONFIRMED`는 AE 쓰기 뒤 재조회가 기대와 다른 경우이며, 쓰기 자체가 적용됐을 수 있다.
