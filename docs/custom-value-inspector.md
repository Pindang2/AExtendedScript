# 읽기 전용 Custom Value Inspector

의미 값과 키프레임 편집은 0.6.0부터 `appx.effectManager.curves`, 0.7.0부터 `appx.effectManager.levels`, 0.8.0부터 `appx.effectManager.hueSaturation`에서 제공한다. [Curves API](curves-api.md) · [Levels API](levels-api.md) · [Hue/Saturation API](hue-saturation-api.md)

AExtendedScript 0.5.0의 `appx.effectManager.inspect(property[, time])`는 AE 효과의 Custom Value를 읽어 메타데이터와 원본 바이트의 Base64 복사본을 반환한다. 단일 `.aex`가 ES3 API를 자동 등록한다. 기준 환경은 Windows 11 25H2 x64, AE `26.5x89`, 영문 UI `en_US`, ExtendScript `main`이다. [실제 AE 검증](validation.md#2026-11-26--계획-d-custom-value-inspector)

## 호출

Curves가 적용된 레이어에서 효과 인스턴스와 파라미터를 지정한다.

```javascript
var effects = layer.property("ADBE Effect Parade");
var curves = effects.property(1); // 이 예제에서 첫 번째 효과는 Curves
var property = curves.property("ADBE CurvesCustom-0001");
var sample = appx.effectManager.inspect(property);
$.writeln(sample.layout + " | " + sample.byteLength + " bytes");
```

입력은 현재 프로젝트의 레이어에 속한 유효한 직접 효과 `Property`다. 동일 효과가 여러 개면 원하는 인스턴스를 레이어의 효과 순서로 선택한다. `time`은 컴포지션 내부 시간(초)이며, 생략 시 대상 컴포지션의 CTI를 SDK 시간 그대로 사용한다. 명시적 시각은 10µs 단위로 반올림한다. 키프레임 시각을 샘플링할 때도 같은 `inspect`를 사용한다. 결과는 해당 시간에 AE가 평가한 표현식 적용 전 스트림 값이다.

| 결과 필드 | 의미 |
| --- | --- |
| `effectMatchName`, `propertyMatchName` | 효과와 파라미터의 식별자 |
| `compId`, `layerId`, `effectIndex`, `paramIndex` | 호출 대상 ID와 네이티브 효과·파라미터 인덱스. 효과 인덱스는 0부터 시작하고 파라미터 인덱스 0은 효과 입력 레이어 슬롯이다. |
| `propertyValueType`, `streamType`, `paramType` | 확인된 JSX `CUSTOM_VALUE`, SDK `ARB`, SDK `PF_Param_ARBITRARY_DATA`(11) |
| `keyCount`, `time`, `timeValue`, `timeScale` | 키프레임 개수, 실제 샘플 시간(초), SDK 시간의 분자와 분모 |
| `build`, `language` | 호스트 AE 빌드와 UI 언어 |
| `representation`, `layout` | 라이브 `AEGP arbH`와 관측된 레이아웃 ID. 길이 또는 시그니처가 다르면 `layout`은 `null`이고 원본은 그대로 반환한다. |
| `byteLength`, `prefixHex`, `base64` | 복사한 바이트 수, 처음 최대 12바이트의 16진수, 전체 원본 바이트의 Base64 |

## 검증된 읽기 범위

| 효과 | 파라미터 Match Name | 라이브 크기 | `layout`과 확인 조건 |
| --- | --- | ---: | --- |
| Curves | `ADBE CurvesCustom-0001` | 1,644 B | `curves.points.le`, 헤더 `01 00 01 00`의 포인트 모드 |
| Levels | `ADBE Easy Levels2-0002` | 108 B | `levels.le`, 헤더 `a7 10 0f 00 01 00 00 00` |
| Hue/Saturation | `ADBE HUE SATURATION-0003` | 180 B | `hue-saturation.le`, 효과·파라미터 쌍과 크기. 처음 세 정수는 가변 Master 값이다. |

레지스트리는 위 세 효과의 라이브 원본 읽기와 관측 형식 식별을 제공한다. 의미 디코딩 API, 정적 쓰기, 키 생성 및 키프레임 수정의 검증은 E 단계에서 진행한다. `inspect`는 프로젝트나 효과 값을 쓰지 않는다. 같은 프로젝트에서 두 시각을 읽고, 저장 후 읽은 바이트를 독립 검사에서 비교했다. Windows 라이브 값의 수치 필드를 빅엔디언으로 변환하면 생성한 AEP의 `LIST:aRbs` 아래 `aRbp`와 일치했다. Curves의 LUT 바이트는 순서를 유지했다. Levels의 대상은 108바이트 설정값이다. 별도 `sdat`의 히스토그램 캐시는 Inspector의 범위 밖이다. [py-aep 저장 형식 분석](https://github.com/forticheprod/py-aep/blob/c22246b3b4bcc8bed39954089680566d7d655eeb/docs/file_format.md#L4742-L5214)

## 오류와 수명

| 코드 | 발생 조건 |
| --- | --- |
| `INVALID_ARGUMENT` | 인수 개수·형식 오류, 유한하지 않거나 SDK 시간 범위를 벗어난 명시적 시간 |
| `PROPERTY_NOT_FOUND` | 파라미터가 삭제됐거나 열린 프로젝트에 속한 유효한 객체로 확인되지 않음 |
| `UNSUPPORTED_PROPERTY` | 일반 프로퍼티, 직접 효과 파라미터가 아닌 값, 검증 범위 밖의 효과·파라미터 쌍 |
| `UNSUPPORTED_BUILD`, `UNSUPPORTED_LANGUAGE` | 기준 호스트 또는 UI 언어 범위 밖 |
| `PRECONDITION_FAILED` | Render Queue가 렌더링 중 |
| `BRIDGE_UNAVAILABLE` | 설치된 네이티브 모듈이 초기화되지 않았거나 Inspector 함수가 없음 |
| `NATIVE_OPERATION_FAILED` | SDK 오류, 타입이나 식별자 불일치, 유효하지 않은 핸들 또는 읽기 결과 |

기존 브리지가 설치된 AE의 메인 스레드에서 ID로 컴포지션과 레이어를 찾고, EffectSuite와 DynamicStreamSuite에서 두 Match Name을 대조한다. `AEGP_GetNewStreamValue`로 받은 복사본의 `arbH`를 PF Handle Suite로 잠가 플러그인 소유 버퍼에 복사한다. 잠금을 해제한 뒤 StreamValue, StreamRef, EffectRef를 순서대로 해제한다. AE 프로젝트를 닫고 여는 과정에서 SDK에 단일 프로젝트가 나타날 때까지는 읽기를 거부할 수 있다. 프로젝트 전환이 끝난 다음 호출에서 새 `Property`를 조회한다. [호스트 구현](../src/ae_host.cpp) · [Adobe SDK](https://developer.adobe.com/after-effects/)

## Curves PoC 출처

2026-11-26 사용자 첨부로 2026-11-10 Curves PoC 원본 ZIP을 확보했다. ZIP의 Python·C++ 소스 및 분석 보고서가 개별 첨부와 바이트 단위로 일치한다. 원본 ZIP과 테스트용 추출본은 `out/curves-poc-recovery/`에 보관했다. PoC의 합성 시험을 다시 실행하고 계획 D의 AE 샘플 6개와 대조했다. 배포용 소스 편입 여부는 PoC의 재사용 조건을 확인한 뒤 결정한다. [원 PoC 대화](https://chatgpt.com/c/6af2c2a0-8cf0-83e8-b530-018d9238d1f2) · [복구된 ZIP](../out/curves-poc-recovery/curves_codec_poc.zip) · [재실행 결과](validation.md#2026-11-26--curves-poc-회수-및-재실행)

공개 py-aep은 AEP 저장 형식과 Curves 읽기 시험의 출처다. 고정 커밋의 라이선스는 MIT다. [py-aep 공개 시험](https://github.com/forticheprod/py-aep/blob/c22246b3b4bcc8bed39954089680566d7d655eeb/tests/unit/test_curves.py) · [py-aep 라이선스](https://github.com/forticheprod/py-aep/blob/c22246b3b4bcc8bed39954089680566d7d655eeb/LICENSE)
