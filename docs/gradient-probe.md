# F4 Gradient Color Data 검증

Windows 11 26H2 x64, After Effects `26.5x89` `en_US`, ExtendScript `main`에서 확인했다. `appx.propertyManager.probeGradient`는 Live 스트림의 진단값을 읽는다. 저장한 AEP에서 실제 Stop을 읽는 도구는 `tools/gradient_snapshot.py`다.

## 라이브 접근과 파일 지원

| 대상 | JSX Colors | AEGP 스트림 | 저장된 키 개수·시각 | AEP Stop 읽기 |
| --- | --- | --- | --- | --- |
| Shape Gradient Fill | `NO_VALUE` | `NO_DATA` | 2개, 0초·1초 | 정적과 키 2개 |
| Shape Gradient Stroke | `NO_VALUE` | `NO_DATA` | 2개, 0초·1초 | 정적과 키 2개 |
| Gradient Overlay | `NO_VALUE` | `NO_DATA` | 2개, 0초·1초 | 정적과 키 2개 |
| Inner Glow | `NO_VALUE` | `NO_DATA` | 2개, 0초·1초 | 정적과 키 2개 |
| Outer Glow | `NO_VALUE` | `NO_DATA` | 2개, 0초·1초 | 정적과 키 2개 |

다섯 대상에서 JSX `valueAtTime`과 `keyValue`가 오류를 반환했다. Dynamic Stream은 타입과 키 메타데이터를 제공했다. SDK가 값 회수를 정의하지 않는 `NO_DATA`에서는 `AEGP_GetNewStreamValue`와 `AEGP_GetNewKeyframeValue`를 호출하지 않았다. 활성화 이전 Layer Style과 Glow의 Gradient 모드에서도 같은 타입을 확인했다. [SDK의 AEGP 스트림과 키프레임 Suite](https://ae-plugins.docsforadobe.dev/aegps/aegp-suites/) · [실제 호스트 로그](../out/phase-f4/gradient-host.txt)

F4에서는 AE의 Gradient Editor와 타임라인으로 테스트 입력을 만들어 AEP 파일 읽기와 XML 바이트 패치를 검증했다. F5는 Shape Fill·Stroke의 정적 값과 키 쓰기에 Colors 전용 FFX를 사용한다. [F5 지원 범위와 재현 절차](gradient-preset.md)

## 진단 API

```jsx
var colors = gradientGroup.property("ADBE Vector Grad Colors");
var evidence = appx.propertyManager.probeGradient(colors, 0.5);
$.writeln(evidence.streamTypeName + " | " + evidence.keyCount);
```

두 번째 인자를 생략하면 소유 컴포지션의 현재 시각을 사용한다. 대상은 실제 Shape Gradient Fill·Stroke 또는 세 Layer Style의 Colors 속성이다. 경로는 이름 그룹의 Match Name과 인덱스 그룹의 위치를 사용하고 각 단계에서 Match Name을 다시 확인한다. 색상과 알파의 Stop 배열은 결과에 포함되지 않는다.

결과에는 `domain`, `path`, `propertyValueType`, `paramTypeStatus: "notApplicable"`, `streamType`, `streamTypeName`, 각 SDK 조회의 오류 코드, `timeVarying`, `keyCount`, 처음 32개 키의 정확한 시간 분수와 값 API 상태가 들어 있다. `valueCall: "noData"`와 `valueError: null`은 값 API를 생략했다는 뜻이다. `"attempted"`는 해당 SDK 호출의 상태를 뜻하며 Stop 데이터의 형식을 보증하지 않는다.

## 저장 스냅샷 읽기

```powershell
python -B tools/gradient_snapshot.py out/phase-f4/keyed.aep
python -B tests/verify_phase_f4.py out/phase-f4
```

도구는 명시한 파일 안에서 알려진 대상의 `GCst`와 `GCky`를 찾아 XML, 샘플 순서, 타임베이스와 저장 키를 대조한다. 출력의 `tracks: []`는 저장된 레코드가 없다는 뜻이다. 기본 Fill·Stroke와 활성화 직후 Layer Style에서는 각 Colors의 `GCst`가 생략됐다. 픽셀 검증용 AE 렌더를 별도로 보관했다. XML은 색상·알파를 독립 배열로 읽고, `Stop-10`이 `Stop-2`보다 먼저 나오는 파일에서도 숫자 인덱스로 복원한다. [고정 커밋의 AEP 및 Gradient XML 명세](https://github.com/forticheprod/py-aep/blob/c22246b3b4bcc8bed39954089680566d7d655eeb/docs/file_format.md#listgcst)

무변경 왕복에서는 원래 XML 바이트를 보존한다. 검증용 XML 패치는 지정한 Stop의 알려진 수치 토큰만 교체한다. 실제 파일에서 컬러 배열의 여섯 번째 값은 보존하고 의미를 추정하지 않는다. 중복 위치 보존과 XML 패치는 격리된 복사본에서 확인했다. 손상되거나 승인된 포맷과 다른 데이터를 읽을 때는 명시적 예외를 반환한다.

## 실제 AE에서 재현

1. 빈 프로젝트에서 [F4 시험 JSX](../tests/phase_f4_gradient.jsx)를 실행한다. `default.aep`에는 Linear Fill, Radial Stroke, 비활성 Layer Style과 둘째 Shape 페인트 인스턴스가 있다.
2. 각 Layer Style 테스트 레이어에 해당 스타일을 AE의 **Layer → Layer Styles**에서 추가한다. `aexF4.configureStyleGradients()`로 두 Glow를 Gradient로 바꾼다. Fill을 먼저 편집한 뒤 `aexF4.snapshot("styles-default")`를 실행하면 스타일의 기본값과 이미 편집한 Fill을 비교할 수 있다.
3. `aexF4.select("fill", 0)`처럼 대상을 지정한다. 타임라인을 활성화해 `SS`로 선택한 Colors를 펼친 뒤 **Edit Gradient**로 편집한다. Fill에는 첫 색상을 바꾸고 색상 Stop 10개와 중간 알파 Stop 하나를 추가해 알파를 40%로 설정했다. 다섯 대상의 정적 변경을 끝내고 `aexF4.snapshot("static")`을 실행한다.
4. 각 Colors의 스톱워치를 0초에 켠다. 1초로 이동해 다시 색상을 바꿔 두 번째 키를 생성한다. `aexF4.snapshot("keyed")`로 저장한 뒤 다시 열고, 같은 세션에서 `aexF4.capture(id, label, time)`로 확인한다. 테스트 ID는 `fill`, `stroke`, `overlay`, `inner`, `outer`다. 파일과 픽셀의 검증 기준은 Python 시험 코드에 있다.

| 근거 | 파일 |
| --- | --- |
| AEP와 키 XML | [기본](../out/phase-f4/default.aep) · [활성 스타일 기본값](../out/phase-f4/styles-default.aep) · [정적](../out/phase-f4/static.aep) · [키](../out/phase-f4/keyed.aep) · [재열기 후 저장](../out/phase-f4/reopened-keyed.aep) |
| 라이브, 픽셀, 거부 경로 | [AE 로그](../out/phase-f4/gradient-host.txt) · [독립 검증 로그](../out/phase-f4/verification.txt) · [삭제·오류 거부](../out/phase-f4/negative.txt) |
| 기준 빌드 | [후보 바이너리 체크섬 및 설치 복원](../out/phase-f4/install-verification.txt) |
