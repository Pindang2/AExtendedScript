# 차기 개발 목표 · 통합 Property API와 Gradient Color Data

2026-11-30 검토. 다음 목표는 **호출자가 AE 프로퍼티의 값 접근 경로를 선택하지 않아도 되는 `appx.propertyManager`**다. 일반 연산은 ES3 ExtendScript에서 직접 처리한다. 정확한 효과 타입 확인과 검증된 특수 값 경로에만 AEGP를 쓴다. 신규 특수 값의 범위는 Gradient Color Data다. [현행 릴리스 계획](implementation-plan.md) · [0.8.0 API](release/ko/API.md)

## 검토한 기준선

- 첨부 `AExtendedScript_Development_References.zip`의 SHA-256은 `bda3e88b3cf3a83930c8849242486ef35d38b79ea6b1d54afa272ef952f6567e`다. 차기 범위와 순서는 루트의 `AExtendedScript_Next_Development_Instructions.md` §0–9를 참고했다. 01–03은 2026-11-25 당시의 파일 포맷과 타입 연구 자료다. 04와 upstream 발췌는 Gradient 파일 데이터와 라이브 탐색에 필요한 검증 항목을 제공한다.
- 첨부 `baseline/aextendedscript.zip`의 가이드와 JSX 17개는 현행 SKILL 디렉터리와 바이트 단위로 일치했다. 현행 JSX의 버전은 0.8.0이다. 로컬 Release 바이너리와 AE 2026 Plug-ins에 설치된 바이너리의 SHA-256은 모두 `60650D78F7D9F75102A2B83E56623E601982808A5BC45046E117DD7458F3935E`다. 실제 호스트 결과는 기존 릴리스 기록을 기준으로 삼고, 다음 구현을 시작할 때 별도 AE 세션에서 다시 확인한다. [현행 SKILL](../.agents/skills/aextendedscript/SKILL.md) · [0.8.0 검증](release/ko/VERIFICATION.md)
- 현행 `effectManager.inspect`는 등록된 ARB 속성을 조회한다. 네이티브 코드가 이미 `AEGP_GetEffectParamUnionByIndex`와 `AEGP_GetStreamType`을 별도로 조회하지만, 해당 코드는 대상 스트림의 ARB 형식을 확인하는 용도다. 범용 타입 조회는 SDK의 parameter index, 실제 스트림과 Match Name을 대조하는 별도 읽기 전용 경로로 설계한다. CC 2022 SDK의 `AEGP_EffectSuite4` 헤더에서 이 함수가 `PF_ParamType`을 반환하고, index 0이 효과 입력 레이어이며, 반환 union을 현재 값으로 사용할 수 없음을 확인했다. [현재 JSX 경로](../scripts/AExtendedScript.jsx) · [네이티브 경로](../src/ae_host.cpp)

## 첫 마일스톤 · F0–F1

**2026-11-30 완료.** 격리 AE 세션에서 0.8.0 예제를 재실행하고, F1 개발 빌드가 Slider·Angle·Checkbox·Dropdown의 SDK 타입과 typed record를 보존하는지 확인했다. [F1 API 계약](property-manager-api.md) · [실제 AE 검증](validation.md#2026-11-30--계획-f0f1-property-manager)

1. Windows x64, AE `26.5x89`, `en_US`, `main`을 기준으로 SDK와 Suite 버전, 설치 해시, 자동 테스트와 기존 예제의 결과를 격리 프로젝트에서 기록한다. 기존 ARB 세 효과의 호출 결과와 오류를 회귀 기준으로 남긴다. [배포 검증 절차](release/ko/README.md#문서-예제-실행) · [호스트 테스트](../tests/phase_f_release.jsx)
2. 첫 구현은 읽기 전용 `describe(property)`, 일반 속성의 JSX 읽기와 샘플 하나의 `encode/decode`까지다. 같은 JSX `OneD`로 노출되는 후보인 Slider·Angle·Checkbox·Dropdown을 실제 AE에서 나란히 조회한다. `PropertyValueType`, `PF_ParamType`, `AEGP_StreamType`을 각각 기록하고, 같은 효과의 복수 인스턴스와 숨은 입력 index 0을 혼동하지 않는지 확인한다.
3. 일반 값 조회는 JSX의 CTI pre-expression 샘플을 사용한다. 일반 경로에서 네이티브 호출이 없음을 자동 테스트로 증명한다. `describe`나 엄격한 record 인코딩에서 원래 효과 타입이 필요할 때 메타데이터만 조회한다. 타입을 확인할 수 없는 효과는 `paramTypeStatus: "unknown"`, 효과 파라미터가 적용되지 않는 도메인은 `"notApplicable"`로 기록한다. `decode`는 AE 상태를 수정하지 않는다.
4. **첫 통과 기준**은 같은 `OneD` 후보에서 원래 효과 타입과 단위를 잃지 않는 결과, JSX 직접 읽기와의 일치, 타입 미확인·삭제된 대상·불일치한 locator의 거부다. 16종 표는 이 단계부터 만들고, 실제 fixture가 있는 행에만 호스트 관찰 결과를 붙인다.

## 후속 단계와 판정 기준

| 단계 | 작업 | 완료 증거 |
| --- | --- | --- |
| F2 · 2026-11-30 완료 | 일반 속성 및 Expression Controls 8종의 JSX 값·키·표현식 경로. Dropdown 선택값과 항목 목록을 별도 연산으로 검증하고 Layer/Mask 참조를 현재 컴포지션에서 해석한다. | 실제 AE 검사 15건 통과. Layer Control은 호스트가 허용하는 정적 참조를 검증했다. PF 타입 16종의 분류와 실물 검증 범위는 [API 지원표](property-manager-api.md#sdk-타입과-검증-범위)에 기록했다. |
| F3 · 2026-11-30 완료 | 기존 Curves·Levels·Hue/Saturation 어댑터를 연결하고 `apply`에서 대상 타입·단위·레이아웃과 상태를 검사한다. 키는 삽입·수정·upsert를 명시한다. | 실제 AE 검사 37건, 잠긴 레이어와 기존 키 upsert 추가 3건, 렌더 42장 비교, F2 15건과 기존 예제 3개 회귀를 통과했다. 세 효과의 다중 채널 단일 Undo/Redo, 대상 외 데이터 보존과 저장·재열기를 확인했다. [검증 기록](validation.md#2026-11-30--계획-f3-property-manager) |
| F4 · 2026-11-30 완료 | Shape Gradient Fill·Stroke와 Gradient Overlay·Inner Glow·Outer Glow의 기본·정적 변경·두 키를 각각 준비하고 Live 진단 및 AEP XML 코덱을 구현했다. | 다섯 대상에서 키 개수와 시각을 읽었다. Stop 값에는 AEP의 `GCst/GCky`가 필요했다. 실제 AE 진단 30건과 렌더 35장, 재열기 XML 일치 및 손상 입력 거부를 확인했다. [F4 지원표와 재현 절차](gradient-probe.md) |
| F5 · 2026-11-30 Shape 검증 완료 | Shape Gradient Fill·Stroke의 Colors에만 적용하는 FFX를 생성한다. 명시적 opt-in으로 정적 값 쓰기와 키 삽입·수정을 제공한다. | 실제 AE 31단계와 RGBA 렌더 34장, 저장 AEP의 Stop 값·재열기 일치, 대상 외 Gradient와 선택 상태 보존을 확인했다. Layer Style FFX는 후속 검증 범위다. [F5 API와 지원표](gradient-preset.md) |
| F6 · 2026-11-30 배포 준비 완료 | 0.9.0의 지원표와 공개 API 문서를 다섯 언어로 제공한다. 영어 SKILL에 Property Manager·Gradient 사전과 검증 JSX를 추가하고 Windows x64·소스·SKILL ZIP을 생성했다. | Windows ZIP에서 꺼낸 단일 `.aex`로 실제 AE 130단계, 렌더 92장, 동봉 예제 6개를 두 번 검증했다. [릴리스 검증](release/ko/VERIFICATION.md) · [지원표](release/ko/SUPPORT.md) |

## 구현에서 먼저 검증할 경계

- **정확한 타입과 안전한 적용.** `OneD`나 UI 이름으로 PF 타입을 확정하지 않는다. Checkbox의 `true`와 Angle의 `1`처럼 같은 수치로 변환되는 값도 `apply`에서 구분한다. 드롭다운 목록은 지원되는 JSX getter로 읽고, 항목 편집은 Dropdown Menu Control의 해당 속성에서만 확인한다. 오래된 레이어 인덱스를 다른 컴포지션의 참조로 해석하지 않는다. 쓰기 후 결과가 불확실하면 상태를 다시 읽고, 다른 경로로 자동 재시도하지 않는다.
- **PF 타입 표와 실제 기능.** 16종은 첨부 명세에 관찰된 집합이다. 설치 SDK에는 이 집합 밖의 enum도 있으므로 원래 번호·이름과 지원 여부를 별도로 기록한다. `PF_Param_PATH`는 마스크 참조다. Shape/Mask의 베지어 값, Marker, TextDocument 등은 JSX로 검증한 접근이나 직렬화 범위만 제공한다.
- **Gradient 파일 증거와 라이브 증거.** 공개 py-aep 명세는 다섯 대상의 AEP에 저장되는 `GCst/GCky`와 독립적인 색상·알파 Stop 목록을 설명한다. 라이브 어댑터는 AE에서 타입·표현·수명·쓰기 결과를 확인한 뒤 연결한다. 파일에 값 레코드가 생략된 기본 상태는 별도로 표시한다. XML 코덱은 중복 위치, 11개 이상 Stop의 순서, 버전과 카운트 불일치, 미해석 필드와 무수정 왕복을 검사한다. [고정 커밋의 py-aep 명세](https://github.com/forticheprod/py-aep/blob/c22246b3b4bcc8bed39954089680566d7d655eeb/docs/file_format.md#listgcst)
- **FFX의 적용 범위.** Atarabi 문서는 Shape Fill/Stroke와 Gradient Overlay의 프리셋 생성을 설명하고, AEUX는 Shape Fill/Stroke 적용 사례를 제공한다. 이 근거에서 출발해 파일에 저장한 시험용 프리셋으로 대상 한 곳에 적용되는지 확인한다. Inner/Outer Glow와 키 관련 연산은 독립적으로 판정한다. [Atarabi의 프리셋 API](https://atarabi.github.io/at_script/API/RIFX/index.html#rifx-makegradientpreset) · [AEUX 구현](https://github.com/google/AEUX/blob/main/Ae/AEUX/src/host/AEFT/host.ts)

새 지원을 열 때는 기준 AE에서의 검증 결과를 사용한다. Gradient의 직접 접근 가능성이 F1–F3 완료에 영향을 주지 않도록 별도 단계로 둔다. 차기 범위는 기존 3종과 Gradient로 유지하며, 시험용 프로젝트에서만 쓰기·프리셋·저장 검증을 수행한다.
