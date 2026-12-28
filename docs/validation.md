# 검증 기록 및 AE 검수 절차

## 자동 검증

2026-11-11, 이 Windows x64 작업공간에서 Visual Studio 2026 MSVC v145를 사용해 After Effects CC 2022 SDK와 로컬 AE 25.6 SDK 각각으로 Release 빌드 및 아래 검사를 통과했습니다. SDK 헤더 호환성 검증이며 실제 호스트 버전별 실행 검수는 아닙니다. 배포 폴더의 최종 바이너리는 CC 2022 SDK를 기준으로 빌드합니다.

2026-11-25, 0.3.0 Release를 CC 2022 SDK로 빌드해 같은 회귀 검사와 새 명령 사전 검사를 통과했습니다.

같은 날 0.4.0 Release에서 컴포지션 ID·타임라인 표시 회귀를 추가하고 전체 검사를 다시 통과했습니다.

2026-11-26, 0.5.0 Release에서 ARB 스트림·값·핸들의 오류 경로를 추가했다. SDK 모의 검사 957개, 코어 검사 143개와 JSX·실제 DLL ABI·PNG 회귀가 모두 통과했다.

같은 날 0.6.0 Release에서 Curves 코덱과 JSX·ABI 검사를 추가했다. 코어 151개, SDK 모의 957개, 기존 PNG·JSX·부트스트랩·명령 사전·실제 DLL ABI 검사와 Curves 오류 코드 검사 모두 통과했다.

2026-11-28, 0.8.0 Release에서 Hue/Saturation의 부호 있는 값, 순환 경계, 변경 대상 외 바이트 보존과 오류 처리 검사를 추가했다. 코어 161개, SDK 모의 957개 및 PNG·JSX·부트스트랩·명령 사전·실제 DLL ABI 검사가 통과했다.

| 검사 | 검증 내용 | 결과 |
| --- | --- | --- |
| CoreTests | ARGB/rowbytes, AE 16비트 32768 기준, float 범위/NaN, Base64, 파일명, drop-frame, Unicode 경로, 파일 교체 및 오류 | 143 checks 통과 |
| HostTests | 실제 어댑터 및 DLL + 모의 SDK, 렌더와 자원 해제, Idle Hook 초기화·오류 복구, 단일 DLL 격리, 최근 컴포지션 ID, 타임라인 상태 읽기·적용 확인과 SDK 오류 | 0.4.0 929 checks 통과 |
| verify_png.py | Python 표준 라이브러리로 독립 PNG 디코딩, CRC, RGBA8, 투명/반투명/완전 불투명 픽셀 비교 | 통과 |
| wrapper_tests.js | 실제 JSX를 JSON 없는 모의 ExtendScript 환경에서 실행, 인자 검증, 문자열 해석, 라이브러리 수명, 삭제·이전 프로젝트 객체 및 미지원 환경 거부 | 통과 |
| bootstrap_tests.js | 실제 DLL에서 생성한 내장 부트스트랩 실행, 외부 JSX/$.fileName 의존성 없음, API 연결 및 실패 롤백 | 통과 |
| app_command_tests.js | 22개 항목의 메타데이터·검색·방어적 복사, 미지원 빌드·UI 언어, 렌더 엔진·포커스·선택·CTI 거부, 실행 예외와 결과 형식 | 0.3.0 통과 |
| native_bridge_tests.py | 실제 `.aex`를 로드해 JSX 리소스 바이트, PiPL/진입점/ABI/문자열 해제/초기화 진단 확인 | 통과 |

모의 AEGP 100회 반복은 Suite/핸들의 획득-해제 균형을 확인합니다. 코어 100회 반복은 PNG 인코딩을 확인합니다. 실제 AE에서 100회 호출한 메모리/응답성 검수와는 구분합니다.

전체 재실행:

```powershell
.\tools\build.ps1
```

개별 실행:

```powershell
.\dist\Release\CoreTests.exe
.\dist\Release\HostTests.exe .\dist\Release\AExtendedScript.aex
python .\tests\verify_png.py .\out\test-output\rgba.png
node .\tests\wrapper_tests.js
node .\tests\bootstrap_tests.js
node .\tests\app_command_tests.js
python .\tests\native_bridge_tests.py .\dist\Release\AExtendedScript.aex
```

CoreTests는 프로젝트 루트에서 실행합니다. 테스트 산출물은 `out/test-output/`에 생성됩니다.

## 실제 After Effects 검수

### 2026-11-30 · 0.9.1 Gradient Undo 옵션

Windows ZIP에서 꺼낸 단일 `.aex`가 AE `26.5x89`의 `main`에 Startup JSX 없이 첫 시도에 등록됐다. 캡처 14건, 명령 27건, 타임라인 6건과 캡처 PNG 16장, 동봉 예제 6개씩 두 번을 검증했다. Gradient 테스트 10단계에서 기본 동작, 호출자 그룹, 단독 프리셋 Undo/Redo의 전후 픽셀을 대조했다. 시험 후 0.9.0 설치본을 복원했다. [0.9.1 검증](release/ko/VERIFICATION.md) · [Undo 결과](../out/release-0.9.1/undo-and-example-pixels.txt) · [설치 복원](../out/release-0.9.1/install-verification.txt)

### 2026-11-30 · 계획 F6 0.9.0 배포 준비

Windows ZIP에서 꺼낸 단일 `AExtendedScript.aex`의 SHA-256은 `CA64DC99858E3100E0FCDD96CA50DD07850E75C58550A5892D39068E534A1B1B`다. AE `26.5x89` `en_US`의 `main`에서 별도 Startup JSX 없이 Idle Hook 두 번째 시도에 `ready`였다. 시험 후 설치했던 0.8.0을 복원하고 해시를 대조했다. [시작 상태](../out/phase-f6/startup.txt) · [설치 복원](../out/phase-f6/install-verification.txt)

- 캡처 14건과 PNG 16장, 명령 27건, 컴포지션 6건, Property Manager 15건이 통과했다. [릴리스 검증](release/ko/VERIFICATION.md) · [속성 관리자 테스트](../out/phase-f6/source/out/phase-f2/property-host.txt)
- Curves·Levels·Hue/Saturation 37단계와 42장, Shape Fill·Stroke 31단계와 34장을 확인했다. 두 그룹 모두 쓰기, Undo/Redo, 저장 후 재열기를 실제 AE에서 다시 확인했다. [Custom Value 로그](../out/phase-f6/source/out/phase-f3/property-host.txt) · [Custom Value 렌더](../out/phase-f6/arb-verification.txt) · [Gradient 로그](../out/phase-f6/source/out/phase-f5/gradient-host.txt) · [Gradient 렌더와 AEP](../out/phase-f6/gradient-verification.txt)
- 추출한 JSX는 예제 6개를 두 번 실행했고 모두 통과했다. 새 PNG 두 장의 파란 배경과 빨간 견본을 독립적으로 비교했다. 코어 161건, AEGP 모의 968건과 ES3·부트스트랩·ABI·PNG 검사를 통과했다. [예제 로그](../out/phase-f6/packaged-examples.txt) · [배포 체크섬](../dist/public/0.9.0/SHA256SUMS.txt)

### 2026-11-30 · 계획 F5 Shape Gradient FFX

AE `26.5x89` `en_US`, ExtendScript `main`, Windows x64의 단일 개발 `.aex`에서 **31단계와 렌더 34장**을 검증했다. Linear Fill·Radial Stroke의 지정된 Colors에 정적 값, 0초·1초 두 키와 두 번째 키 수정을 각각 적용했다. 각 쓰기는 한 번의 Undo/Redo로 이전·적용 시점의 RGBA 전체 픽셀과 일치했다.

- 같은 레이어의 활성 형제 Gradient와 다른 레이어의 Gradient에서 저장 XML이 바이트 단위로 일치했다. 활성 형제의 픽셀도 모든 단계에서 같았고 비활성 복제에는 Colors 레코드가 추가되지 않았다. 선택한 레이어·속성·키와 CTI가 복원됐다.
- Fill의 HOLD와 Stroke의 사용자 지정 Bézier ease, 양쪽 키 라벨을 유지했다. 정적 값과 두 키의 Stop 값은 저장 AEP에서 읽었고, 저장·재열기 후 XML과 픽셀이 원본과 일치했다.
- 코어 161건, 모의 AEGP 968건, JSX·부트스트랩·명령 사전·ABI·PNG 검사와 F4 증거 재검사를 통과했다. 기존 배포 JSX 예제 4개도 후보에서 통과했다.

[API와 지원 범위](gradient-preset.md) · [AE 로그](../out/phase-f5/gradient-host.txt) · [독립 검증 결과](../out/phase-f5/verification.txt) · [예제 회귀](../out/phase-f5/packaged-examples.txt) · [설치 복원](../out/phase-f5/install-verification.txt)

### 2026-11-30 · 계획 F4 Gradient Color Data

Windows 11 26H2 x64 빌드 `26300.9974`, AE `26.5x89` `en_US`, ExtendScript `main`, CC 2022 SDK 및 MSVC v145 Release x64에서 확인했다. Linear Shape Fill, Radial Shape Stroke, Gradient Overlay, Gradient 모드의 Inner·Outer Glow를 각각 만들었다.

- 기본·활성 전후·정적·키·재열기·0.5초 요청에서 Live 상태 30건을 확인했다. 다섯 대상은 JSX `NO_VALUE`, AEGP `NO_DATA`였다. JSX와 AEGP에서 키 2개의 시각을 읽었고 JSX의 값·키 값 읽기는 오류를 반환했다. Shape의 별도 페인트 인스턴스는 8개 대조에서 영향이 없었다.
- AE에서 저장한 5개 정적 XML은 각 첫 키의 XML과 바이트 단위로 일치했다. 키 AEP를 재열어 저장하자 10개 키 XML 모두 원본과 일치했다. 활성 스타일과 미편집 Shape의 기본 Stop 레코드는 저장에서 생략됐다. Fill 정적 스냅샷의 색상·알파 Stop은 12개·3개였고, 두 번째 키는 12개·13개였다.
- AE 렌더 35장을 독립 디코딩해 기본·정적 변경·두 번째 키가 다른 결과를 만들고, 재열기의 정적 값과 두 키가 원래 픽셀을 보존함을 확인했다. XML 토큰 교체, 미해석 필드, 중복 위치, 손상된 XML/RIFX와 키 개수 불일치 거부는 복사본에서 검사했다.
- 코어 161건, 모의 AEGP 968건, JSX·부트스트랩·명령 사전·ABI 및 기존 문서 예제 3개가 통과했다. 후보 SHA-256은 `1D2FC20044646B34AC0DE3BD310834B00A22BFB2FFC310842131442B6928D74B`다. 기존 0.8.0 설치본을 복원했다.

[진단 API와 지원표](gradient-probe.md) · [호스트 로그](../out/phase-f4/gradient-host.txt) · [검증 로그](../out/phase-f4/verification.txt) · [예제 회귀](../out/phase-f4/candidate-regression/phase-f-examples.txt) · [설치 복원](../out/phase-f4/install-verification.txt)

### 2026-11-30 · 계획 F3 Property Manager

Windows 11 26H2 x64 빌드 `26300.9974`, AE `26.5x89` `en_US`, ExtendScript `main`, CC 2022 C++ SDK 및 MSVC v145 Release x64에서 단일 개발 `.aex`를 검증했다. Idle Hook 자동 등록은 두 번째 시도에 `ready`였다. 격리 프로젝트의 **호스트 검사 37건**과 **렌더 픽셀 비교 42장**이 통과했다. [호스트 로그](../out/phase-f3/property-host.txt) · [픽셀 비교](../out/phase-f3/pixel-checks.txt)

| 검사 | 실제 AE 결과 |
| --- | --- |
| 정적 record와 원자성 | Curves RGB·Red, Levels RGB Gamma·Red Output White, Hue/Saturation Master·Reds를 각각 한 번에 적용했다. AE Edit 메뉴에서 한 번 Undo와 한 번 Redo로 해당 ARB의 전체 바이트가 이전 상태와 적용 상태로 돌아왔다. |
| 키 생성·수정 | 세 효과마다 0초와 1초에 키를 만들고 두 번째 키를 수정했다. 새 키와 수정된 키의 Undo/Redo, 첫 번째 키의 바이트, 기존 키의 시각·보간, 같은 레이어의 두 번째 효과를 확인했다. |
| 렌더·저장·재열기 | 세 효과 모두 기본·정적 변경·키 추가·키 수정 렌더가 서로 달랐다. Undo/Redo 및 재열기 렌더를 각 원본과 RGBA 전체 픽셀 단위로 비교했다. 정적 AEP와 키 AEP에서 ARB 바이트와 값을 재조회했다. |
| 전제조건과 일반 타입 | Checkbox 서로 다른 효과 간 적용, Checkbox→Angle 거부, Opacity 범위와 시간 지정, Dropdown 항목 불일치, 미등록 Colorama ARB, 잘못된 레이아웃과 마지막 채널의 잘못된 값을 확인했다. 잠긴 레이어 거부 및 기존 키 upsert를 세 효과에서 추가 확인했다. |
| 회귀 | F2 15건과 기존 배포 예제 3개를 후보에서 실제 실행했다. 기존 효과별 정적 설정·키 생성·조회·수정, Inspector, 캡처, 명령, 타임라인 API를 확인했다. 코어 161건, 모의 AEGP 962건, ES3 문법, JSX·부트스트랩·명령 사전·ABI·PNG 검사가 통과했다. |

빈 AE 프로젝트에서 `phase_f3_property_manager.jsx`를 실행한다. 로그의 `NEXT`에 따라 같은 스크립트를 다시 실행한다. Undo/Redo 검사는 기록된 효과 작업을 AE Edit 메뉴에서 실행한 뒤 다음 단계로 진행한다. 전체 픽셀 비교는 `python -B tests/verify_phase_f3.py out/phase-f3`로 실행한다. [시험 JSX](../tests/phase_f3_property_manager.jsx) · [재열기 정적 AEP](../out/phase-f3/static.aep) · [재열기 키 AEP](../out/phase-f3/keyed.aep) · [upsert 재검증](../out/phase-f3/upsert-regression.txt) · [F2 회귀](../out/phase-f3/f2-regression.txt) · [예제 회귀](../out/phase-f3/candidate-regression/phase-f-examples.txt)

후보 SHA-256은 `413F116E791965947D93F0631AE0C300F9828260D0F168D1B15719A7F5A9D0E8`다. 시험을 마친 뒤 기존 0.8.0 설치본을 복원하고 SHA-256을 대조했다. [설치 복원 확인](../out/phase-f3/install-verification.txt) · [F3 API](property-manager-api.md)

### 2026-11-30 · 계획 F2 Property Manager

Windows 11 26H2 x64, AE `26.5x89` `en_US`, ExtendScript `main`, CC 2022 C++ SDK 및 MSVC v145 Release x64에서 **15건 통과, 0건 실패**를 확인했다. 시험은 빈 프로젝트와 단일 개발 `.aex`로 진행했다. Idle Hook 자동 등록은 첫 시도에 `ready`였다. [호스트 로그](../out/phase-f2/property-host.txt) · [재현 JSX](../tests/phase_f2_property_manager.jsx) · [부트스트랩 로그](../out/phase-f2/candidate-startup.txt)

| 대상 | 확인 결과 |
| --- | --- |
| 일반 속성 | Opacity와 Position의 값, 키 추가·수정, 표현식 적용 전후 값을 확인했다. 이 호스트에서 2D 레이어의 Position도 세 좌표를 반환했다. |
| Slider, Angle, Checkbox, Color, Point, 3D Point, Dropdown | 각각 정적 값과 두 키를 쓰고 다시 읽었다. 키를 수정한 뒤 시각과 보간을 확인했다. 표현식 설정·조회·평가·비활성화·삭제 및 typed record 왕복을 확인했다. |
| Layer Control과 Stroke 마스크 | 같은 컴포지션 레이어 참조와 Stroke의 소유 레이어 마스크 인덱스를 확인했다. 외부 컴포지션 레이어와 범위 밖 마스크를 거부했다. Layer Control의 키·표현식은 호스트에서 미지원이다. |
| Dropdown 메뉴 | 기본 항목 조회, 구분자를 포함한 목록 교체, 기존 인덱스 유지와 새 인덱스 선택을 확인했다. 구분자·범위 밖 선택, 중복 항목, 애니메이션이 적용된 속성의 목록 교체를 거부했다. |
| 추가 경로 | Gaussian Blur의 Checkbox를 쓰고 불리언 record로 읽었다. Curves Custom Value의 PF 타입을 조회하고 일반 JSX 쓰기를 거부했다. |

코어 161건, 실제 DLL을 포함한 모의 AEGP 962건, ES3 문법, JSX·부트스트랩·명령 사전·ABI·PNG 검사가 통과했다. 문서에 있는 Phase F JSX 3개를 후보 빌드에서 다시 실행해 캡처, 세 효과의 기존 API, 도형 추가와 타임라인 표시를 확인했다. [예제 회귀 로그](../out/phase-f2/candidate-regression/phase-f-examples.txt)

후보 SHA-256은 `C8F8E61FF43BD585D8207732E97C119DF7E486FECF3883324E3037F1F273F7F2`다. 기존 설치본은 시험 후 복원하고 0.8.0 기준 SHA-256을 대조했다. 개별 PF 타입의 실물 검증과 미확보 범위는 API 지원표에 기록했다. [F2 API](property-manager-api.md) · [설치 복원 확인](../out/phase-f2/install-verification.txt)

### 2026-11-30 · 계획 F0–F1 Property Manager

Windows 11 26H2 x64 빌드 `26300.9974`, AE `26.5x89` `en_US`, ExtendScript `main`, CC 2022 C++ SDK 및 MSVC v145 Release x64에서 확인했다. F0는 설치 바이너리와 기준 Release 바이너리의 SHA-256 `60650D78F7D9F75102A2B83E56623E601982808A5BC45046E117DD7458F3935E` 일치, 코어 161건·모의 AEGP 957건, 기존 JSX 3개 실제 실행을 통과했다. 기존 예제에서 192×96 RGBA PNG, 세 효과 편집, Shape 레이어 추가와 최근 컴포지션·타임라인 열을 확인했다. [F0 호스트 로그](../out/phase-f0-f1/phase-f-examples.txt)

F1 개발 바이너리 SHA-256은 `F756AEE697B40DC4F624F91B233C94AFF8E9D9D8A4DE30653C17E4FFA17319DA`다. 자동 등록은 첫 시도에 `ready`였다. 네 컨트롤의 JSX `PropertyValueType`과 AEGP `StreamType`은 모두 `OneD`였지만, SDK `PF_ParamType`은 Slider 10, Angle 3, Checkbox 4, Dropdown 7로 구분됐다. 각 실제 파라미터의 SDK index는 1이었다. Dropdown은 프로젝트의 `Pseudo/@@…` Match Name으로 식별했다.

typed record 왕복에서 Slider 12.5, Angle −450.25°, Checkbox `true`, Dropdown 선택값 2를 확인했다. 별도 Slider의 값 81.25, 표현식 적용 전 샘플, 비효과 Opacity, 잘못된 불리언 record와 삭제된 속성 거부도 확인했다. 모의 테스트는 일반 `getValue`의 네이티브 호출 0회와 AE 작업 없는 `decode`를 확인했다. 코어 161건·모의 AEGP 962건·JSX/ABI 검사 및 기존 JSX 3개의 후보 빌드 실제 실행을 통과했다. 시험 후 기존 설치본을 해시 대조해 복원했다. [F1 API 계약](property-manager-api.md) · [F1 호스트 로그](../out/phase-f0-f1/property-host.txt) · [기존 예제 회귀](../out/phase-f0-f1/candidate-regression/phase-f-examples.txt)

### 2026-11-28 · 계획 F 첫 공개 릴리스

배포용 0.8.0을 한글 폴더와 파일명에 단일 설치해 최종 검증했다. AE `26.5x89`, `en_US`, `main`, Windows 11 26H2 x64 `26300.9974`에서 Startup JSX 없이 첫 시도에 `ready`였다. 실제 로드 경로, 효과별 버전과 SHA-256은 검증 기록에 남겼다. [시작 로그](../out/phase-f-bootstrap.txt) · [공개 검증 기록](release/ko/VERIFICATION.md)

| 검사 | 결과 |
| --- | --- |
| A–C | 캡처 14건과 독립 PNG 비교 16건, 명령 사전 27건과 실제 등록 명령 22개, 컴포지션 API 6건 통과. |
| D | 저장한 AEP를 재열어 Inspector 8건과 원본 데이터 및 AEP `aRbp` 비교 7건 통과. |
| E | 세 효과 각각 정적 쓰기, 새 키 두 개, 기존 키 수정, 각 경로의 Undo/Redo와 재열기 통과. Curves 7장, Levels 10장, Hue/Saturation 20장에 대한 픽셀·바이트 검사를 다시 통과했다. |
| 공개 예제 | 배포 문서의 ES3 블록 3개를 그대로 실행했다. 세 효과 편집, 192×96 PNG 캡처, Shape 레이어 생성, 최근 Comp와 타임라인 표시를 확인했다. |
| 배포 무결성 | 두 ZIP을 풀고 내부 및 외부 SHA-256을 확인했다. 설치용 ZIP에서 `.aex`만 실행 대상이며, 추출한 바이너리의 내장 JSX·PiPL·ABI 검사를 통과했다. 추출한 소스는 CC 2022 SDK로 별도 빌드해 전체 자동 검사를 통과했다. |

[캡처 로그](../out/phase-a/1795846324715/host.txt) · [명령 로그](../out/phase-b/installed-1795846326120.txt) · [컴포지션 로그](../out/phase-c/api-1795846325598.txt) · [Inspector 로그](../out/phase-d/reopened-1795846379751.txt) · [Curves 재열기](../out/phase-e-curves/reopened-1795846412665.txt) · [Levels 재열기](../out/phase-e-levels/reopened-1795846481814.txt) · [Hue/Saturation 재열기](../out/phase-e-hue/reopened-1795846513372.txt) · [실행 순서](../out/phase-f-steps.txt) · [예제 확인](../out/phase-f-examples.txt)

공개 패키지 작성은 `python -B .\tools\package_release.py`로 재현한다. 이 도구는 확인한 바이너리 SHA-256과 명령 사전, 동봉 문서 경로를 검사하고 바이너리 ZIP, 소스 ZIP, 외부 SHA-256 목록을 만든다. [Windows x64 설치 ZIP](../dist/public/0.8.0/AExtendedScript-0.8.0-windows-x64.zip) · [MIT 소스 ZIP](../dist/public/0.8.0/AExtendedScript-0.8.0-source.zip) · [SHA-256 목록](../dist/public/0.8.0/SHA256SUMS.txt)

### 2026-11-28 · 개발자·LLM 에이전트 JSX 예제

Windows 11 26H2 x64 `26300.9974`, AE `26.5x89`, `en_US`, ExtendScript `main`에서 설치된 배포용 `AExtendedScript.aex` 0.8.0으로 4개 모두 통과했다. 두 가이드에서 JSX 블록을 바이트 그대로 추출해 설치 ZIP의 원문과 대조했다. 새 빈 AE 프로젝트에서 시험용 컴포지션과 효과를 만들고 각 함수에 전달했다.

| 예제 | 관찰 결과 |
| --- | --- |
| `requireAex` | 이미 자동 등록된 전역 `appx` 0.8.0과 동일한 객체를 반환했다. |
| `capturePng` | 대상 컴포지션을 활성화해 1.25초의 프레임을 Full 해상도 96×48 PNG로 저장하고 CTI를 0.25초로 복원했다. 기존 파일 경로는 거부했다. PNG의 4,608개 픽셀이 모두 해당 프레임의 RGBA `(0, 0, 255, 255)`로 확인됐다. |
| `editLevelsGammaAtKey` | 두 번째 Levels의 1초 키에서 RGB Gamma를 1.25에서 1.75로 바꿨다. 다시 읽은 키 개수·인덱스·시각이 동일했다. 첫 번째 키와 다른 Levels 인스턴스의 바이트를 보존했다. Hue/Saturation을 지정하면 거부했다. |
| `addVerifiedRedsKey` | 1.25초에 Reds 채도 −42의 두 번째 키가 생성됐다. 저장값을 다시 읽어 기존 Master 명도 −10을 상속한 것과 첫 키 바이트의 보존을 확인했다. 중복 시각에는 `KEY_ALREADY_EXISTS`를 반환했다. |

[AE 로그](../out/phase-f-doc-examples/host.txt) · [블록 SHA-256](../out/phase-f-doc-examples/examples.sha256.txt) · [PNG](../out/phase-f-doc-examples/capture.png) · [픽셀 검증](../out/phase-f-doc-examples/png-verification.txt)

### 2026-11-28 · 계획 E3 Hue/Saturation

Windows 11 26H2 x64 빌드 `26300`, AE `26.5x89` 영문 UI `en_US`에서 0.8.0을 확인했다. CC 2022 SDK로 빌드한 설치본 SHA-256은 `60650D78F7D9F75102A2B83E56623E601982808A5BC45046E117DD7458F3935E`다. `Hue_Sat.aex`는 `26.5.0.89`이며 SHA-256은 계획 D와 같다. [Hue/Saturation API](hue-saturation-api.md)

| 검사 | 실제 관찰 |
| --- | --- |
| 형식과 기존 값 | Channel Range의 라이브 180바이트에서 Master와 여섯 색상 범위의 H/S/L 및 기본 경계를 읽었다. AE 일반 숫자 프로퍼티로 해당 값을 각각 수정해 저장 위치를 확인했다. 기본값과 같은 정적 입력은 원본 바이트와 저장 상태를 유지했다. |
| 정적 렌더 | 192×96, 8bpc 여덟 견본에 Master Lightness −20을 적용하자 최고 색 성분이 255에서 204로 내려갔다. Reds Saturation −100에서 빨강 견본은 `(102,102,102)`가 됐고 다른 다섯 범위 중앙 견본은 동일했다. Reds 경계를 `[340,355,5,20]`으로 좁히자 약 25°의 주황은 `(135,96,69) → (204,85,0)`으로 돌아왔고, 0°의 빨강에는 조정이 유지됐다. |
| 여섯 범위 | 개별 범위에서 Saturation −100, Lightness −20을 설정했다. 매번 선택한 범위의 중앙 견본만 `(102,102,102)`가 됐고 다른 다섯 중앙 견본과 대상 외 원본 바이트가 유지됐다. |
| 키 생성과 수정 | 0초는 Master, 1초는 Reds를 바꿔 키를 생성했다. 1초 키의 Master Lightness를 −25로 바꾼 뒤 Reds Hue −60°, Saturation 0, Lightness +15를 썼다. 빨강 견본은 첫 생성 `(198,57,57)`, Master 수정 `(148,43,43)`, Reds 수정 `(191,29,191)`이었다. 0초 키의 전체 바이트, 1초 키의 시각과 입출력 보간 유형이 유지됐다. 13프레임에 추가한 Blues 키는 기존 두 키의 바이트를 유지했고 파랑 견본을 `(128,128,128)`로 바꿨다. |
| Undo/Redo | 정적 Master 명도, Reds 채도, Reds 경계를 각각 되돌리고 다시 적용했다. 키 생성 개수는 `2 → 1 → 2`였다. 기존 키에서 Master Lightness와 Reds Hue를 차례로 되돌리고 다시 적용해 `−25 → 0 → −25`와 `−60 → 0 → −60`을 확인했다. |
| Colorize와 무효 입력 | Colorize를 켜고 Hue 140°, Saturation 60, Lightness −10을 설정했다. Master를 편집해도 Colorize 값과 렌더는 같았다. 중복 시각, 존재하지 않는 키, 애니메이션된 스트림의 정적 쓰기, 잠긴 레이어, 범위 밖·소수·잘못된 순환 경계를 거부했다. |
| 저장·재열기 | 정적 AEP와 키프레임 AEP를 각각 다시 열었다. 독립 검사에서 PNG 20장, 정적 값과 키 두 개의 전체 렌더, 180바이트 라이브 값, AEP `aRbp`, 두 번째 Hue/Saturation 인스턴스 보존을 확인했다. 0.8.0에서 앞선 Curves와 Levels의 키프레임 AEP 재열기 검사도 통과했다. |

[정적 로그](../out/phase-e-hue/static-1795835391168.txt) · [여섯 범위 로그](../out/phase-e-hue/matrix-1795835499727.txt) · [키 생성 로그](../out/phase-e-hue/keys-1795835428194.txt) · [키 수정 로그](../out/phase-e-hue/modify-1795835430890.txt) · [중간 키 로그](../out/phase-e-hue/between-1795835471938.txt) · [Colorize 로그](../out/phase-e-hue/colorize-1795835499780.txt) · [정적 재열기 로그](../out/phase-e-hue/static-reopened-1795835547078.txt) · [키 재열기 로그](../out/phase-e-hue/reopened-1795835471918.txt)

[정적 Master Undo](../out/phase-e-hue/static-master-undo-1795835420443.txt) · [정적 Reds Redo](../out/phase-e-hue/static-reds-redo-1795835422818.txt) · [경계 Undo](../out/phase-e-hue/static-undo-1795835418977.txt) · [경계 Redo](../out/phase-e-hue/static-redo-1795835424017.txt) · [키 생성 Undo](../out/phase-e-hue/create-undo-1795835428568.txt) · [키 생성 Redo](../out/phase-e-hue/create-redo-1795835429807.txt) · [Master 키 Undo](../out/phase-e-hue/key-master-undo-1795835433336.txt) · [Master 키 Redo](../out/phase-e-hue/key-master-redo-1795835434497.txt) · [Reds 키 Undo](../out/phase-e-hue/key-undo-1795835432188.txt) · [Reds 키 Redo](../out/phase-e-hue/key-redo-1795835435667.txt)

빈 미저장 프로젝트에서 시험 JSX를 실행한 뒤 `aexPhaseEHueMode`로 `keys`, `modify`, `save`를 순서대로 실행한다. Undo와 Redo는 해당 편집 직후 AE 메뉴에서 실행하고 각 이름의 검사 모드를 실행한다. 키프레임 프로젝트를 다시 열고 `reopened`, `between`을 실행한다. 최초에 저장한 `hue-before-*.aep`를 다시 열고 `matrix`, `colorize`, `static-save`를 실행한다. 이 정적 AEP를 다시 열고 `static-reopened`를 실행한다. [시험 JSX](../tests/phase_e_hue_saturation.jsx) · [정적 AEP](../out/phase-e-hue/hue-static-1795835499800.aep) · [키프레임 AEP](../out/phase-e-hue/hue-edited-1795835436785.aep)

```powershell
python -B .\tests\verify_phase_e_hue_saturation.py .\out\phase-e-hue .\out\phase-e-hue\hue-static-1795835499800.aep .\out\phase-e-hue\hue-edited-1795835436785.aep
```

### 2026-11-28 · 계획 E2 Levels

Windows 11 25H2 x64, AE `26.5x89`, 영문 UI `en_US`에서 0.7.0의 내장 JSX 등록을 확인했다. CC 2022 SDK Release 설치본 SHA-256은 `5B9F02C565CBEE56CE4A4F902D6A3E6A57752BBDE0E195BBCD669E14AE38A8A3`다. `Levels2.aex` 파일 버전은 `26.5.0.89`이고 SHA-256은 계획 D와 같다. [Levels API](levels-api.md)

| 검사 | 실제 관찰 |
| --- | --- |
| 기본값과 정적 편집 | 160×96, 8bpc 회색 시험 장면에서 같은 값을 다시 썼을 때 ARB와 프로젝트의 저장 상태가 유지됐다. RGB Gamma `1 → 2`로 픽셀 `(128,128,128,255) → (181,181,181,255)`를 얻었다. Red Output White를 0.5로 바꾸자 `(128,181,181,255)`가 됐다. 두 번째 Levels의 ARB는 전체 바이트가 일치했다. |
| 키 생성·수정 | 0초 Gamma 1, 1초 Gamma 0.5의 키를 생성했다. 1초 키의 Gamma를 4로 수정하자 렌더가 `(16,64,64,255) → (180,215,215,255)`로 바뀌었다. 0초 키의 바이트, 1초 키의 시각과 입출력 보간 유형은 같았다. |
| 키 사이 삽입 | 13프레임에 Blue Gamma 3의 키를 추가했다. 새 키는 앞선 키의 RGB Gamma와 Red 설정을 물려받았고 양쪽 기존 키는 보존됐다. 새 시각은 약 0.541667초였으며 픽셀은 `(64,128,203,255)`였다. |
| Undo/Redo | Red Output White `0.5 → 1 → 0.5`, 생성된 키 개수 `2 → 1 → 2`, 수정한 1초 키의 Gamma `4 → 0.5 → 4`를 재조회했다. |
| UI | 정적 쓰기 직후 같은 JSX 호출에서 숫자 보조 컨트롤의 값이 이전 상태일 수 있었다. 타임라인을 1초로 옮기자 Effect Controls에서 Gamma 4.00과 이동한 히스토그램 중간점이 표시됐다. |
| 거부 | 중복 시각, 애니메이션된 스트림의 정적 쓰기, 없는 키, 허용 범위 밖 Gamma, 무한대 입력, 컴포지션 끝 시각, 잠긴 레이어를 거부했다. 거부 전후 대상 ARB 바이트가 일치했다. |
| 저장·재열기 | 정적 AEP와 키프레임 AEP를 각각 닫고 다시 열었다. 정적 설정 하나와 저장된 키 두 개의 108바이트 라이브 값, 렌더, AEP의 `aRbp`를 비교했다. 조회 뒤 프로젝트는 저장된 상태를 유지했다. 독립 검사는 PNG 10장과 필드 단위 변경 6건을 통과했다. |

[정적 쓰기 로그](../out/phase-e-levels/static-1795834105642.txt) · [키 생성 로그](../out/phase-e-levels/keys-1795834123428.txt) · [키 수정과 거부 로그](../out/phase-e-levels/modify-1795834130352.txt) · [중간 키 로그](../out/phase-e-levels/between-1795834194165.txt) · [정적 재열기 로그](../out/phase-e-levels/static-reopened-1795834230499.txt) · [키프레임 재열기 로그](../out/phase-e-levels/reopened-1795834165855.txt)

[정적 Undo](../out/phase-e-levels/static-undo-1795834118670.txt) · [정적 Redo](../out/phase-e-levels/static-redo-1795834119052.txt) · [키 생성 Undo](../out/phase-e-levels/create-undo-1795834124340.txt) · [키 생성 Redo](../out/phase-e-levels/create-redo-1795834125780.txt) · [키 수정 Undo](../out/phase-e-levels/key-undo-1795834130756.txt) · [키 수정 Redo](../out/phase-e-levels/key-redo-1795834132078.txt)

새 AE 시험 프로젝트에서 `tests/phase_e_levels.jsx`를 실행하면 기본 장면을 저장하고 정적 편집을 시험한다. 이후 `aexPhaseELevelsMode`를 지정해 `$.evalFile()`로 `keys`, `modify`, `save`를 각각 실행한다. 해당 단계의 Undo/Redo는 AE에서 실행하고 `static-undo`·`static-redo`, `create-undo`·`create-redo`, `key-undo`·`key-redo`로 검증한다. 애니메이션 AEP를 다시 열고 별도 호출로 `reopened`, 이어서 `between`을 실행한다. 원본 `levels-before-*.aep`를 다시 열고 `static-save`를 실행한다. 저장된 정적 AEP를 열고 `static-reopened`를 실행한다. [AE 시험 스크립트](../tests/phase_e_levels.jsx) · [정적 AEP](../out/phase-e-levels/levels-static-1795834213301.aep) · [키프레임 AEP](../out/phase-e-levels/levels-edited-1795834133325.aep)

```powershell
python -B .\tests\verify_phase_e_levels.py .\out\phase-e-levels .\out\phase-e-levels\levels-static-1795834213301.aep .\out\phase-e-levels\levels-edited-1795834133325.aep
```

### 2026-11-26 · 계획 E Curves

Windows 11 25H2 x64, AE `26.5x89`, 영문 UI `en_US`, ExtendScript `main`에서 별도 Startup JSX 없이 0.6.0의 API가 등록됐다. CC 2022 SDK로 빌드한 설치본 SHA-256은 `CF9873903950437E7747DCFEB1EF732673FF4F511AC820900F0500EECA690D5C`다. 실제로 로드된 `Curves.aex`는 `26.5.0.89`이며 SHA-256은 계획 D와 동일하다. [Curves API 계약](curves-api.md)

| 검사 | 실제 관찰 |
| --- | --- |
| 정적 값 | RGB 채널에 `[128, 64]`를 추가하자 160×96 회색 시험 렌더의 중앙 픽셀이 `(128,128,128,255)`에서 `(64,64,64,255)`로 바뀌었다. 키는 0개였고 두 번째 Curves의 라이브 ARB는 바이트 전체가 같았다. |
| 키 생성·수정 | 0초와 1초에 키를 만들자 각각 회색 값 48과 176을 렌더했다. 1초 키의 중간 점을 224로 바꾸자 해당 렌더도 224가 됐다. 0초 키의 원본 바이트, 1초 키의 시간 및 입출력 보간 유형을 보존했다. |
| 키 사이 삽입 | AE는 13프레임에서 `01000000` 헤더의 보간 LUT를 반환했다. 13프레임에 새 Red 키를 넣자 약 0.541667초에 저장됐고 앞선 키의 RGB 점과 기존 두 키의 바이트를 보존했다. 타임라인에 키 3개, Effect Controls에 수정된 RGB 곡선이 표시됐다. |
| Undo/Redo | 정적 RGB 점, 키 추가 `2 → 1 → 2`, 1초 키 수정 `224 → 176 → 224`를 최종 설치본에서 확인했다. |
| 거부 | 잠긴 레이어, 애니메이션 스트림의 정적 쓰기, 없는 키, 중복 시각, 컴포지션 끝 시각, 중복 X를 예외로 거부했다. UI에서 Pencil 모드로 전환한 두 번째 Curves도 거부했으며 해당 ARB 바이트가 보존됐다. |
| 반복·저장·재열기 | Red 채널 30회 편집이 성공했다. 새 시험 AEP를 저장하고 재열어 키 2개의 원본 바이트, 화면 렌더, 프로젝트의 `dirty=false`를 확인했다. 독립 검사에서 PNG 7장의 픽셀, 쓰기 대상 외 바이트, 재열기 키 2개의 AEP `aRbp` 일치를 비교했다. |
| A–D 회귀 | 실제 호스트에서 캡처 14개와 이미지 16개, 명령 사전 27개, 컴포지션 API 6개, Inspector 재열기 8개를 통과했다. Inspector의 세 효과에 대한 라이브 및 AEP 비교 7개도 통과했다. |

[정적 로그](../out/phase-e-curves/static-1795675706174.txt) · [키 추가 로그](../out/phase-e-curves/keys-1795675706413.txt) · [키 수정과 거부 로그](../out/phase-e-curves/modify-1795675706432.txt) · [중간 키 로그](../out/phase-e-curves/inbetween-1795675746012.txt) · [Pencil 로그](../out/phase-e-curves/pencil-1795675787251.txt) · [재열기 로그](../out/phase-e-curves/reopened-1795675730257.txt) · [시험 AEP](../out/phase-e-curves/curves-edited-1795675706474.aep)

[정적 Undo](../out/phase-e-curves/static-undo-1795675850840.txt) · [정적 Redo](../out/phase-e-curves/static-redo-1795675852026.txt) · [키 생성 Undo](../out/phase-e-curves/create-undo-1795675857652.txt) · [키 생성 Redo](../out/phase-e-curves/create-redo-1795675858722.txt) · [키 수정 Undo](../out/phase-e-curves/key-undo-1795675863482.txt) · [키 수정 Redo](../out/phase-e-curves/key-redo-1795675864686.txt)

재현하려면 설치 후 빈 미저장 AE 프로젝트에서 시험 JSX를 실행한다. 이후에는 `aexPhaseECurvesMode`를 지정해 `$.evalFile()`로 `keys`, `modify`, `save`를 순서대로 실행한다. 저장 로그의 프로젝트를 다시 연 다음 `reopened`를 실행하고 독립 검사에 프로젝트 경로를 넘긴다. 보간과 거부를 보려면 이 시험 프로젝트에서 `inbetween`을 실행하고 두 번째 Curves를 Pencil 모드로 바꾼 뒤 `pencil`을 실행한다. Undo와 Redo는 새 시험 프로젝트에서 `static`, `keys`, `modify` 직후 각 AE 메뉴 동작과 해당 검사 모드를 번갈아 실행한다. [AE 시험 스크립트](../tests/phase_e_curves.jsx) · [독립 검사](../tests/verify_phase_e_curves.py)

```powershell
python -B .\tests\verify_phase_e_curves.py .\out\phase-e-curves .\out\phase-e-curves\curves-edited-1795675706474.aep
```

### 2026-11-26 · 계획 D Custom Value Inspector

Windows 11 25H2 x64, AE `26.5x89`, 영문 UI `en_US`, ExtendScript `main`에서 0.5.0 Release를 설치해 확인했다. CC 2022 SDK 빌드의 SHA-256은 `AAA2FFC2942C815CD33C377FE6798DAEA6BA9D3D446552F0AC49B0309339E3CC`다. 세 효과의 파일 버전은 모두 `26.5.0.89`다. 원 PoC의 생성 샘플 시험과 별개로 AE에서 시험 데이터를 새로 만들었다. [Inspector와 출처](custom-value-inspector.md)

| 효과 파일 | SHA-256 |
| --- | --- |
| `Curves.aex` | `2EF6660D06EE5990C1C7410E077611229AA614378D8C24FCDB064C24E298CD11` |
| `Levels2.aex` | `BCA296CFB9CE9E1A9B1E875953826BD3E72E72CEF764D8272450C145DB8F2409` |
| `Hue_Sat.aex` | `8947B6BDFEB7378F1429057609B7EF23DFEA597B6C55D3612A01F9B10A80DFA0` |

| 검사 | 실제 관찰 |
| --- | --- |
| 정확한 스트림 | 세 값 모두 JSX `CUSTOM_VALUE`, AEGP `ARB`, PF 타입 11이었다. 세 파라미터는 모두 SDK 슬롯 2였고 Curves의 Match Name 접미사는 `-0001`이었다. 같은 레이어의 두 Curves 인스턴스를 효과 순서로 분리했다. |
| Curves | 1,644 B. RGB 점 수가 기본값 2에서 첫 키 3, 둘째 키 4로 바뀌었고 LUT도 달라졌다. 두 번째 Curves 인스턴스는 기본값을 유지했다. |
| Levels | 108 B. Gamma `1.0 → 2.0`과 둘째 키에서 Input Black `64/255`를 읽었다. |
| Hue/Saturation | 180 B. Master Saturation `−100`, 둘째 키에서 Master Hue `−35`, Reds 기본 범위 `315, 345, 15, 45`를 읽었다. |
| 저장과 재열기 | 각 효과에서 0초·1초 키를 읽고 저장 후 다시 읽은 원본 바이트가 일치했다. 수치 필드의 바이트 순서를 변환한 샘플 7개가 AEP의 `LIST:aRbs` 아래 `aRbp`와 일치했다. Inspector 호출 전후 저장된 프로젝트의 `dirty`는 `false`였다. |
| 검증 실패와 반복 | 일반 스칼라·잘못된 인수·삭제된 프로퍼티를 명시적으로 거부했다. 대상 CTI 1.25초에서 50회 읽은 바이트가 같았다. 프로젝트를 닫고 여는 동일 스크립트에서 즉시 읽으면 단일 프로젝트 확보가 실패할 수 있었다. 전환 후 별도 호출에서 통과했다. |
| 이전 단계 회귀 | 0.5.0 설치본에서 C API 검사 6개, B 명령 검사 27개, A 호스트 검사 14개와 독립 이미지 검사 16개를 통과했다. |

[기본값 로그](../out/phase-d/defaults-1795668675891.txt) · [변경값 로그](../out/phase-d/edited-1795668320005.txt) · [키프레임 로그](../out/phase-d/keys-1795668413599.txt) · [재열기 로그](../out/phase-d/reopened-1795668700904.txt) · [AE 시험 프로젝트](../out/phase-d/inspector-1795668429750.aep)

재현하려면 0.5.0을 설치한 AE의 빈 미저장 프로젝트에서 `tests/phase_d_inspector.jsx`를 실행한다. 기본 모드가 시험 레이어와 네 효과 인스턴스를 생성한다. 단계별로 `aexPhaseDMode`를 지정한 JSX에서 검사 파일을 `$.evalFile()`한다. `scalar-edits`를 실행하고 첫 번째 Curves의 RGB 그래프에 점 하나를 추가한 뒤 `edited`를 실행한다. 0초에서 Curves, Levels Histogram, Hue/Saturation Channel Range의 스톱워치를 켠다. 1초에서 첫 Curves의 RGB 점을 하나 더 추가하고 Input Black을 64, Master Hue를 −35로 바꾼다. `keys`를 실행하고 `save-reopen`으로 시험 프로젝트를 저장해 연다. 다음 스크립트 호출에서 `reopened`를 실행한다. 아래 명령은 관측값과 라이브·파일 바이트 대응을 검사한다. [AE 시험 스크립트](../tests/phase_d_inspector.jsx) · [독립 비교 코드](../tests/verify_phase_d.py)

```powershell
python .\tests\verify_phase_d.py .\out\phase-d .\out\phase-d\inspector-1795668429750.aep
```

### 2026-11-26 · Curves PoC 회수 및 재실행

사용자 첨부 `curves_codec_poc.zip`을 로컬에 복사하고 아카이브 검사와 개별 첨부 3개의 바이트 일치를 확인했다. 원본 ZIP의 SHA-256은 `D0ABED5A33E00007870FD0C6F7ECEEE5641D40773F55A5FAF6BCF7E060BCE4AF`다. ZIP의 매니페스트에 기재된 `Curves.aex` SHA-256은 계획 D에서 사용한 설치본과 일치한다. [원본 ZIP](../out/curves-poc-recovery/curves_codec_poc.zip)

| 검사 | 결과 |
| --- | --- |
| Python 원본 시험 | CLI selftest와 단위 테스트 4개 통과. 합성 곡선 250개 왕복 포함. SciPy 대조 1개는 로컬에 SciPy가 없어 건너뜀. |
| C++ 원본 시험 | MSVC C++17 빌드와 selftest 통과. 출력한 S-curve 1,644바이트가 ZIP의 Python 생성 샘플과 일치. |
| 실제 AE 값 대조 | 기본값, 정적 편집, 키 2개와 재열기 후의 키 2개에서 양쪽 코덱이 바이트를 보존하며 live → flat → live로 왕복했다. Python이 변환한 flat 바이트는 시험 AEP의 `aRbp`에 있었다. |
| LUT 재생성 | 6개 값에서 각 5채널의 제어점으로 재생성한 LUT가 실제 저장 LUT와 Python·C++ 모두 일치했다. |

원본 PoC의 검증 범위는 계획 D의 포인트 모드 샘플 6개다. AE에 새 값을 적용하고 Pencil 거부 및 바이트 보존을 확인한 결과는 계획 E에 기록했다. ZIP에 배포 라이선스가 기재되어 있지 않아 현재는 로컬 연구 자료로 보관한다. [계획 E 검증](#2026-11-26--계획-e-curves)

### 2026-11-25 · 계획 C 컴포지션 API

Windows 11 25H2 x64 빌드 `26200.9974`, After Effects `26.5x89` 영문 UI(`en_US`), ExtendScript `main`에서 확인했다. 0.4.0 Release는 CC 2022 SDK로 빌드했다. 설치본과 작업공간 바이너리의 SHA-256이 같았고, 새 AE 세션에서 별도 Startup JSX 없이 `appx.comp`가 등록됐다.

```text
1092C2CC1A2A77CC696E220D3047DC88C40E7FC211895C402FC483C82FDC339A
```

| 검사 | 실제 관찰 |
| --- | --- |
| 최근 사용과 활성 항목 | 빈 프로젝트에서 `null`. 같은 이름의 컴포지션을 번갈아 열자 ID 1과 13을 각각 반환했다. 별도 UI 장면에서 Project 패널의 활성 항목은 폴더 #449였고 최근 컴포지션은 #425였다. |
| 대상 수명 | 삭제된 컴포지션의 표시 조회를 `COMP_NOT_FOUND`로 거부했다. 최근 조회는 남아 있는 컴포지션 #1을 반환했다. 인수 개수, 숫자 ID, 폴더, 문자열 플래그도 거부했다. |
| 조회의 UI 효과 | 타임라인 탭이 닫힌 #437에 대해 두 조회 함수를 각각 실행했다. AE가 매번 해당 컴포지션 타임라인을 열었다. |
| 설정의 실제 UI | 표시를 켰을 때 `Layer Name`에 `AEX C Inspection Label`이 보이고 Mode 열이 나타났다. 끄면 `Source Name`에 `AEX C Source Comp`가 보이고 Mode 열이 숨겨졌다. 두 컴포지션에 서로 다른 설정이 유지됐고 레이어 이름, 소스 및 Multiply 값은 그대로였다. |
| Undo/Redo | Opacity를 100에서 63으로 바꾼 뒤 두 표시를 켰다. Edit 메뉴의 Undo 대상이 Opacity 편집이었다. Undo/Redo에서 Opacity가 100과 63으로 왕복했고 두 표시 값은 계속 `true`였다. |
| 반복과 기존 기능 | 최근 조회와 표시 조회 각 100회 성공. 같은 설치본에서 B 검사 27개, A 호스트 검사 14개 및 독립 이미지 검사 16개를 통과했다. |

[API 로그](../out/phase-c/api-1795568632321.txt) · [프로젝트 포커스 로그](../out/phase-c/project-focus-1795568758937.txt) · [Undo 로그](../out/phase-c/undo-verify-1795568708782.txt) · [Redo 로그](../out/phase-c/redo-verify-1795568731091.txt) · [B 회귀 로그](../out/phase-b/installed-1795568633187.txt) · [A 회귀 로그](../out/phase-a/1795568637255/host.txt)

재현하려면 0.4.0을 설치하고 새 AE 세션의 빈 미저장 프로젝트에서 `tests/phase_c_comp.jsx`를 실행한다. 기본 모드는 실제 API 검사 6개를 수행한다. UI 실험은 `aexPhaseCMode`를 설정한 JSX로 검사 파일을 `$.evalFile()`해 단계별로 실행한다. `prepare`로 장면을 만든 뒤 `project-focus`는 Project 패널의 `AEX C Project Focus` 폴더 선택 후 실행한다. 대상 타임라인을 닫은 상태에서 `open-names`와 `open-modes`를 각각 실행한다. `show`와 `hide`로 실제 열을 비교한다. `undo-prepare` 이후 Undo 및 Redo를 하나씩 적용하고 `undo-verify`와 `redo-verify`로 확인한다. 결과는 `out/phase-c/`에 기록한다. [실제 AE 검사](../tests/phase_c_comp.jsx)

### 2026-11-25 · 계획 B 명령 사전

Windows 11 25H2 x64 빌드 `26200.9974`, After Effects `26.5x89`, 영문 UI `en_US`, ExtendScript `main`에서 검사했다. CC 2022 SDK로 빌드한 0.3.0 Release 바이너리와 설치본의 SHA-256이 일치했다. 새 AE 세션에서 별도 Startup JSX 없이 `appx.appCommand`가 자동 등록됐고 네이티브 초기화가 첫 시도에 `ready`를 반환했다.

```text
3DEF26C44023681155ADDE4D20DB071AD08DAEDF49BAB86626BAB86B9433C017
```

| 검사 | 실제 관찰 |
| --- | --- |
| 정상 전달과 작업 결과 | 22개 명령의 영문 이름별 ID를 `app.findMenuCommandId`로 조회했다. `search`에서 같은 항목을 찾고 `run`의 `dispatched`와 실행 뒤 상태를 각각 확인했다. 예를 들어 Split Layer는 CTI 1.5초에서 두 구간을 만들었고, Easy Ease는 선택한 Opacity 키 양방향에 약 33.33% 영향도를 적용했다. |
| 비활성 | 빈 프로젝트의 Edit 메뉴에서 Split Layer가 비활성으로 표시됐다. 직접 `app.executeCommand(2158)`는 `undefined`를 반환했고 프로젝트 항목은 0개로 유지됐다. 사전은 `PRECONDITION_FAILED`로 전달을 차단했다. 선택 없음과 레이어 잠금도 같은 코드로 거부됐다. |
| 모달 | `app.executeCommand(2007)`에서 Composition Settings 모달이 열렸다. Escape로 닫은 뒤 `undefined`가 반환됐고 컴포지션 폭 320과 길이 4초가 유지됐다. 이 명령은 카탈로그에서 제외했다. |
| 오류 | 등록되지 않은 별칭에 `UNKNOWN_COMMAND`, 잘못된 검색 인수에 `INVALID_ARGUMENT`가 발생했다. 미지원 빌드, 플랫폼, UI 언어와 AE 실행 예외는 모의 호스트 검사로 재현했다. |
| 캡처 회귀 | 같은 설치본으로 계획 A의 호스트 검사 14개와 독립 이미지 검사 16개를 다시 통과했다. |

명령 검사 27개가 통과했다. 전체 명령 ID, 전제조건과 항목별 결과는 [명령 사전 API](app-command-api.md)에 기록했다. 실행 기록은 [명령 로그](../out/phase-b/installed-1795567792077.txt), [모달 로그](../out/phase-b/modal-1795567808627.txt), [캡처 회귀 로그](../out/phase-a/1795567796692/host.txt)에 있다.

재현하려면 0.3.0 단일 `.aex`를 설치하고 새 AE 세션의 빈 미저장 프로젝트에서 File → Scripts → Run Script File로 `tests/phase_b_commands.jsx`를 실행한다. 설치된 API를 기본으로 검사하며 로그는 `out/phase-b/`에 남긴다. 모달을 재현할 때는 별도 JSX에서 `aexPhaseBMode`를 `"modal"`로 설정한 뒤 `$.evalFile()`로 해당 검사 파일을 실행하고, 열린 Composition Settings를 Escape로 닫는다. [실제 AE 검사](../tests/phase_b_commands.jsx)

### 2026-11-25 · 계획 A 기준 실행

Windows 11 25H2 x64 빌드 `26200.9974`, i7-14700K, After Effects `26.5x89` 영문 UI(`en_US`), ExtendScript `main` 엔진에서 확인했다. 사용한 Release `.aex`는 CC 2022 SDK로 빌드한 0.2.0이다. 로컬과 AE 설치 디렉터리의 SHA-256이 일치했고, 구버전 `Scripts/Startup/AExtendedScript.jsx`는 설치되어 있지 않았다.

```text
97BD8BF5502587CB82EDE40E3ADBB32F8856EA8AF564C41CB663BD4C6F9C0A0A
```

| 항목 | 실제 결과 |
| --- | --- |
| 새 AE 세션의 초기화 | 외부 JSX를 실행하기 전에 `appx.version === "0.2.0"`과 두 메서드가 등록됐고, 네이티브 버전 `512`, 초기화 상태 `ready`, 실행 시도 1회를 확인했다. `appx.init()` 두 번 호출 후에도 동일 객체와 캡처 호출이 동작했다. |
| 다중 인스턴스와 종료 | 첫 AE가 실행 중일 때 `AfterFX.exe -m`으로 별도 인스턴스를 열었다. 두 번째 프로세스에서도 외부 래퍼 로드 없이 `appx` 0.2.0과 `ready`, 실행 시도 1회를 확인했다. 두 번째 빈 인스턴스를 `app.quit()`으로 정상 종료한 뒤 첫 인스턴스가 계속 응답했다. |
| 해상도와 CTI | 129×65 Comp에서 Full 129×65, Half 65×33, Quarter 33×17을 확인했다. CTI 0초의 빨강과 1초의 파랑이 각각 출력됐다. |
| 8·16·32bpc 및 알파 | PNG와 Base64를 독립 디코딩한 결과는 RGBA8이었다. 투명 픽셀 `(0,0,0,0)`, 반투명 빨강 `(255,0,0,128)`, 불투명 파랑 `(0,0,255,255)`을 확인했다. |
| 저장과 오류 | 한글·일본어 폴더, `.PNG` 명시 경로, `.png`로 끝나는 기존 디렉터리, 자동 파일명 `한글：テスト-Comp_00-00-02-00.png`, 기존 파일 덮어쓰기를 확인했다. 빈 프로젝트, 잘못된 인수, 없는 상위 폴더, `.jpg` 확장자는 각 함수 계약에 맞게 실패했다. |
| 반복 및 4K | 작은 Quarter 프레임에서 연속 100회 성공(49 ms). 단순한 3840×2160 테스트 프레임은 Base64 43,172자, 연속 두 호출 133 ms와 92 ms였다. 두 호출의 출력 문자열이 일치했다. |

2026-11-25 기준 실행은 AE 안에서 14개 검사, 독립 디코딩에서 16개 이미지 검사를 통과했다. 이 수치는 합성 장면에서의 관측값이다. 실제 캐시 적중, 프로덕션 장면의 성능, 최대 메모리와 장시간 누수는 측정 범위에 포함되지 않았다. CC 2022·AE 25.6 SDK 빌드 통과는 이 표에서 검증한 호스트 버전 범위를 넓히지 않는다. Notion의 실제 Extension 활용 기록은 유지하며, 당시 플러그인 해시와 이번 0.2.0의 Extension 경로 재시험은 확인할 항목으로 남겨 둔다. [Notion 기획서 §2](notion/AExtendScript.md#2-현재-개발-상태)

재현할 때는 단일 `.aex`로 AE를 새로 시작한 뒤 빈 미저장 프로젝트에서 `tests/phase_a_capture.jsx`를 실행한다. 스크립트는 저장된 프로젝트나 기존 항목이 있는 프로젝트에서 fixture를 만들지 않는다. 검사 종료 시 fixture를 제거하고 `out/phase-a/<run-id>/`에 로그와 출력을 남긴다. Pillow가 설치된 Python으로 다음을 실행한다.

```powershell
python .\tests\verify_phase_a.py .\out\phase-a\1795566734196
```

자동 회귀도 같은 날 `tools/build.ps1`로 다시 실행했다. CoreTests 143개, 모의 AEGP 905개와 PNG·JSX·부트스트랩·실제 DLL ABI 검사를 모두 통과했다.

### 0.2.0 내장 JSX 및 Idle Hook 자동 등록

빌드된 `.aex`의 실제 진입점을 모의 SDK로 호출해 다음을 검증했습니다.

- 바이너리를 `out/single-file-한글/renamed plugin.aex`로 복사하고 옆에 JSX 파일 없이 로드합니다.
- `EntryPointFunc`에서 스크립트를 실행하지 않고 Idle Hook을 등록합니다.
- 스크립팅이 준비되지 않은 동안 실행하지 않으며, 준비되면 UTF-8 내장 스크립트를 실행합니다.
- 실행 중 중첩 Idle 호출 및 `getStartupStatus()` 조회가 재실행이나 교착을 일으키지 않습니다.
- 성공 후 100회 Idle 호출에도 초기화는 한 번입니다.
- SDK 오류, AE 스크립트 오류 문자열, 잘못된 성공 토큰 및 메모리 잠금 오류에서 결과/오류 핸들을 정리합니다.
- 실패는 최대 3회로 제한하고, 일시 실패 후 재시도가 성공하면 정상 상태로 복구합니다.
- 실제 리소스로 생성한 스크립트를 Node에서 실행해 두 API, 네이티브 경로, 이전 네임스페이스 복원을 확인합니다.
- 종료 후 Idle Hook에서는 스크립트를 실행하지 않습니다.

이 절의 검증은 모의 SDK에서 수행했다. 이후 2026-11-25 기준 실행에서 실제 AE의 단일 파일 자동 등록을 확인했다. `tests/diagnose_ae.jsx`는 자동 생성된 `appx`와 버전 및 네이티브 초기화 상태를 조회한다.

### 0.1.1 선언 오류 수정 및 실호스트 확인

AE 26.5x89의 `main` ExtendScript 엔진에서 직접 확인했습니다.

- 기존 `.aex`의 `isReady()`는 true이고 `getCurrentCompView`는 함수로 노출됩니다.
- 기존 래퍼는 JSON escape 해석용 정규식 리터럴의 문자 클래스 안 `/` 때문에 `SyntaxError: Expected: )`로 중단됐습니다. Node.js의 문법 검사는 이 ExtendScript lexer 차이를 검출하지 못했습니다.
- 정규식을 문자열 기반 `RegExp` 생성자로 바꾸고 `native` 변수명을 `nativeBridge`로 정리했습니다.
- 수정 래퍼 실행 후 `appx`는 object, `appx.getCurrentCompView`는 function이며, 설치된 바이너리에 연결됩니다.
- 현재 AE가 빈 프로젝트인 상태에서 두 메서드가 `No active composition`을 보고합니다. 실제 comp 픽셀 캡처의 검증 결과는 아닙니다.
- 0.1.1 당시 Startup 래퍼 설치를 시도했으나 Program Files 쓰기 권한 거부로 완료하지 못했습니다. 이 설치 방식은 0.2.0에서 내장 리소스로 대체했습니다.

0.1.1의 수동 래퍼 로드 검증은 이전 진단 스크립트로 수행했습니다. 현재 `tests/diagnose_ae.jsx`는 0.2.0 자동 등록 검수용으로 바뀌었습니다. 결과는 `out/ae-diagnostic.txt`에 기록합니다. 활성 comp가 있으면 두 캡처 API도 확인하고 `out/live-capture.png`를 저장합니다. 프로젝트 항목이나 설정은 변경하지 않습니다.

### 남은 전체 캡처 검수

각 AE 버전(CC 2022, 현재 사용 중인 최신 버전)에서 다음을 반복합니다. 통과 여부는 실제 결과를 확인한 뒤 기록합니다.

| 항목 | 방법 | 상태 |
| --- | --- | --- |
| 초기 로드 | `.aex` 하나로 새 세션, 둘 이상의 AE 인스턴스, 종료, 비ASCII 설치 경로 | AE 26.5 새 세션·중복 `init()`·두 인스턴스·두 번째 정상 종료 통과. 실제 비ASCII 설치 경로는 별도 검수 |
| 8bpc | 색 채널과 투명 영역 테스트 comp를 캡처해 기준 PNG와 비교 | AE 26.5 단색·픽셀 비교 통과. 그라데이션 등 추가 사례 남음 |
| 16bpc | 같은 comp를 16bpc로 변경해 비교. 반투명 가장자리와 채널 확인 | AE 26.5 단색·픽셀 비교 통과. 그라데이션 등 추가 사례 남음 |
| 32bpc | float 프로젝트에서 비교. SDR 범위 및 초과값 clamp 정책 확인 | AE 26.5 `[0,1]` 샘플 통과. 실제 HDR 초과값은 별도 검수 |
| 작업 색 공간 | 색 관리 없음/작업 공간/선형/OCIO별 화면 및 기준 렌더 비교 | 미검수 — 보기 변환 미구현 |
| Alpha | 투명·반투명 픽셀과 합성 시 가장자리 확인 | 투명·반투명 RGBA 값 통과. 복수 배경 합성은 별도 검수 |
| Rowbytes | 홀수 너비 comp와 여러 심도에서 행 밀림 확인 | 129×65에서 8·16·32bpc 샘플 픽셀 비교 통과 |
| Quarter / Half / Full | Comp 해상도별 크기와 뷰어 상태 영향 확인 | 129×65에서 33×17 / 65×33 / 129×65 통과. 줌·PAR·Custom View·가이드/오버레이 비교 남음 |
| CTI / 시작 시간 | 위치 변경과 표시 시작 시간, 음수 시작 및 drop-frame 파일명 확인 | CTI 0·1초, +1초 표시 시작 통과. 실호스트 음수·drop-frame 남음 |
| 경로 | 유니코드, 명시 경로, 자동 파일명, 덮어쓰기 | 한글·일본어와 자동 파일명·덮어쓰기 통과. 상대 경로와 매우 긴 경로 남음 |
| 오류 | 활성 없음, Footage·Layer 창, 쓰기 불가와 디스크 오류 | 활성 없음·잘못된 인수·없는 경로·확장자 거부 통과. 다른 창의 활성 항목 의미와 권한·용량 오류 남음 |
| 반복 안정성 | 메모리/핸들 수와 UI 반응 관찰, 여러 차례 반복 | 실제 AE 100회 완료. 장시간 관찰 및 누수 추적 남음 |
| 성능 | 4K 이상 Preview/Full의 응답과 캐시별 시간·최대 메모리 | 단순 4K Full 첫 호출·반복 호출 기록. 캐시 판정과 최대 메모리 남음 |

처음에는 작은 테스트 프로젝트로 `test_capture.jsx`를 실행합니다. 테스트 스크립트는 현재 comp를 읽고 사용자가 선택한 폴더에 PNG 두 개를 저장합니다. 그중 `AExtendedScript_full.png`는 재실행 시 교체됩니다.
