# Curves API

AExtendedScript 0.6.0의 `appx.effectManager.curves`는 After Effects 내장 Curves의 포인트 모드 제어점을 읽고 편집한다. 단일 `.aex`가 ES3 API를 자동 등록한다. 기준 환경은 Windows x64, AE `26.5x89`, 영문 UI `en_US`, Curves 효과 `26.5.0.89`다. [실제 AE 검증](validation.md#2026-11-26--계획-e-curves)

## 대상과 사용 예

`property`에는 현재 프로젝트의 레이어에 있는 `ADBE CurvesCustom` 효과에서 `ADBE CurvesCustom-0001`을 전달한다. 같은 레이어에 Curves가 여러 개면 원하는 효과 인스턴스에서 프로퍼티를 얻는다. 아래 예는 대상 레이어에 추가된 첫 번째 Curves에서 실행한다.

```jsx
var layer = app.project.activeItem.selectedLayers[0];
var effect = layer.property("ADBE Effect Parade").property("ADBE CurvesCustom");
var property = effect.property("ADBE CurvesCustom-0001");
var curves = appx.effectManager.curves;

// Start with a Curves property that has no keyframes.
curves.setPoints(property, "rgb", [[0, 0], [128, 64], [255, 255]]);
curves.addKey(property, 0, "rgb", [[0, 0], [128, 48], [255, 255]]);
curves.addKey(property, 1, "rgb", [[0, 0], [128, 176], [255, 255]]);
curves.setKeyPoints(property, 2, "rgb", [[0, 0], [128, 224], [255, 255]]);

var first = curves.getKey(property, 1);
var second = curves.getKey(property, 2);
```

채널은 `rgb`, `red`, `green`, `blue`, `alpha` 중 하나다. 한 번에 지정한 채널의 곡선 전체를 바꾼다. 제어점은 `[x, y]` 배열 2–16개이며, 좌표는 0–255의 정수다. X는 오름차순이어야 하며 같은 X를 두 번 지정할 수 없다.

## 호출과 반환값

| 메서드 | 동작 |
| --- | --- |
| `get(property[, time])` | 컴포지션의 현재 시간 또는 지정 시각에서 표현식 적용 전 값을 읽는다. 키 사이에서 AE가 보간 LUT만 제공하면 `UNSUPPORTED_LAYOUT`을 던진다. 그 시각의 원본 바이트는 `effectManager.inspect`로 읽을 수 있다. |
| `getKey(property, index)` | 1부터 시작하는 인덱스로 저장된 키를 읽는다. |
| `setPoints(property, channel, points)` | 키프레임과 활성 표현식이 없는 시간 불변 프로퍼티에서 정적 값을 편집한다. |
| `addKey(property, time, channel, points)` | 지정한 컴포지션 시각에 키를 추가하고 새 인덱스를 반환한다. 키가 처음이면 정적 값을 복사한다. 그다음부터는 바로 앞에 저장된 키를 복사한다. 첫 키보다 이른 삽입은 첫 키를 복사한다. 복사한 값에서 지정한 채널만 편집한다. |
| `setKeyPoints(property, index, channel, points)` | 기존 키의 시간을 유지한 채 지정한 채널의 제어점을 편집한다. 다른 키와 기존 보간 설정을 보존한다. |

`time`은 컴포지션 내부 시각을 초로 받으며 표시 시작 시간과 무관하게 컴포지션 시작은 0이다. 입력은 10µs 단위로 반올림하고 절댓값 최대 `21474.83647`초를 받는다. 새 키는 반올림 후 0초 이상, 컴포지션 길이 미만이어야 한다. 이미 키가 있는 시각과 5µs 이내인 입력은 거부한다. 키 생성 결과의 `time`은 AE가 저장한 실제 시각이다.

모든 메서드는 같은 객체 형식을 반환한다.

| 필드 | 값 |
| --- | --- |
| `layout` | `"curves.points.le"` |
| `time`, `timeValue`, `timeScale` | 조회 또는 편집 시각. 초 값 `time`은 `timeValue / timeScale`이다. |
| `keyCount` | 결과의 전체 키 개수 |
| `keyIndex` | 해당 키를 직접 읽거나 쓰면 1부터 시작하는 인덱스. 평가값 조회와 정적 쓰기는 `null`이다. |
| `channels` | `rgb`, `red`, `green`, `blue`, `alpha` 각각의 좌표 배열 |

변경 시 지정한 채널의 활성 제어점과 개수, 256개 항목의 LUT를 갱신한다. 해당 쓰기에서 비활성화된 슬롯을 비롯한 나머지 바이트는 그대로 보존한다. 쓰기 한 번은 AE Undo 한 단계이며 기존과 같은 값으로 정적 또는 키 편집을 요청하면 Undo 항목을 만들지 않는다.

## 오류 코드

| `error.code` | 조건 |
| --- | --- |
| `INVALID_ARGUMENT` | 인수, 시각 범위, 채널, 제어점 좌표 또는 X 순서 오류 |
| `UNSUPPORTED_PROPERTY`, `PROPERTY_NOT_FOUND` | 대상과 다른 종류의 프로퍼티 또는 유효하지 않은 프로젝트·레이어·효과의 프로퍼티 |
| `UNSUPPORTED_BUILD`, `UNSUPPORTED_LANGUAGE`, `UNSUPPORTED_EFFECT_BUILD` | 지원 환경 밖에서 호출하거나 쓰기에 필요한 Curves 효과 버전을 확인할 수 없음 |
| `UNSUPPORTED_LAYOUT` | Pencil 모드, 평가된 보간 LUT 또는 코덱이 검증한 포인트 형식과 일치하지 않는 바이트 |
| `PRECONDITION_FAILED` | 렌더 큐 실행 중 접근, 잠긴 레이어나 활성 표현식에 쓰기, 또는 애니메이션된 프로퍼티에 정적 쓰기 |
| `KEY_ALREADY_EXISTS`, `KEY_NOT_FOUND` | 이미 점유된 시각에 키 추가 또는 존재하지 않는 키 인덱스 |
| `WRITE_NOT_CONFIRMED` | 쓰기 요청 뒤 AE의 키 개수·시각·바이트가 기대값과 다름. 변경이 적용됐을 수 있으며 AE의 Undo로 되돌릴 수 있다. |
| `BRIDGE_UNAVAILABLE`, `NATIVE_OPERATION_FAILED` | 네이티브 브리지 연결 또는 AE SDK 호출 실패 |

원본 Curves PoC의 포인트 및 LUT 분석을 바탕으로 코덱을 구현했다. 읽기·쓰기는 AE가 반환한 실제 ARB 스트림에 AEGP의 공개 Stream 및 Keyframe Suite를 사용한다. [Inspector](custom-value-inspector.md) · [PoC 대조 기록](validation.md#2026-11-26--curves-poc-회수-및-재실행) · [Adobe After Effects SDK](https://developer.adobe.com/after-effects/)
