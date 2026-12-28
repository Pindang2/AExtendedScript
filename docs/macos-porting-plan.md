# AExtendedScript macOS 포팅 계획

[Mac 에이전트 인수인계](macos-handoff.md) · [현재 Windows 구현](architecture.md) · [기능별 검증 기록](validation.md)

첫 목표는 Apple Silicon Mac에서 After Effects가 `AExtendedScript.plugin` 하나를 로드하고, 사용자가 별도 Startup JSX를 설치하지 않아도 새 세션에서 `appx`를 쓸 수 있게 하는 것이다. 현재 저장소에서 빌드되는 대상은 Windows x64다. 아래 단계는 Mac에서 검증할 작업이며 macOS 지원 버전은 아직 확정하지 않았다.

## 가장 먼저 확인할 문제

Windows에서는 AE가 [EntryPointFunc](../src/plugin.cpp)를 호출해 호스트 상태를 초기화한다. [Idle Hook](../src/ae_host.cpp)이 스크립트 실행 가능 여부를 확인하고 `AEGP_ExecuteScript`를 호출한다. [내장 JSX](../src/bootstrap.cpp)가 등록한 `appx.init()`은 [ExternalObject](../scripts/AExtendedScript.jsx)로 같은 모듈을 다시 열고 `isReady()`를 확인한다. JSX가 참조하는 네이티브 코드가 AE의 초기화 상태를 공유해야 캡처와 속성 접근이 가능하다.

Mac의 AE 플러그인 번들과 ExtendScript가 외부 라이브러리로 인식하는 경로가 일치할지는 실험이 필요하다. [ExtendScript 문서](https://extendscript.docsforadobe.dev/integrating-external-libraries/externalobject-object/)는 Mac에서 Mach-O 기반 `.bundle`과 `.framework`를 설명한다. `.plugin` 경로나 그 안의 실행 파일을 직접 넘기는 방식은 검증되지 않았다. 이 문제를 M2에서 판정한 뒤 기능 이식을 진행한다.

## M0. 대상 환경 확정

- [인수인계 문서의 사전 점검](macos-handoff.md#사전-점검)을 실행한다. MacBook Air의 칩, 프로세스 아키텍처, macOS, Xcode, Mac SDK, AE 빌드·언어·엔진, AE C++ SDK 버전을 한 묶음으로 기록한다.
- 첫 대상은 Apple Silicon 네이티브 `arm64`를 권장한다. Intel 기기이거나 AE가 번역 실행 중이면 대상부터 다시 정한다. Universal 빌드와 Intel 지원 여부는 별도로 결정한다.
- Adobe SDK의 `Examples/AEGP/Commando`를 먼저 빌드해 로컬 툴체인과 PiPL 생성 방법을 확인한다. Windows 기준은 AE `26.5x89`, `en_US`, `main`이다. Mac의 버전이 같아도 지원 판정은 따로 한다.

**완료 조건** · SDK 예제의 실제 빌드 명령, 산출물 아키텍처, 서명과 AE 로드 결과를 남긴다. SDK 예제에서 막히면 원인을 AE 환경과 프로젝트 코드로 나누어 기록한다.

## M1. AE가 인식하는 최소 플러그인

1. 기존 [Visual Studio 프로젝트](../build/AExtendedScript.vcxproj)를 유지하고 Mac 전용 빌드 대상을 추가한다. C++17, SDK 경로 외부 지정, 번들 식별자, `Info.plist`, PiPL 생성, 서명, 출력 경로를 저장소에서 재현할 수 있게 한다. SDK 파일과 개인별 Xcode 설정은 제외한다.
2. [현재 PiPL](../resources/AExtendedScript_PiPL.r)의 `Kind { AEGP }`와 `EntryPointFunc`를 유지한다. SDK의 `Commando_PiPL.r` 및 [Apple Silicon 안내](https://ae-plugins.docsforadobe.dev/intro/apple-silicon-support/)를 따라 `CodeMacARM64`와 실제 심볼을 맞춘다. Windows용 [RC](../resources/AExtendedScript_PiPL.rc)는 그대로 둔다.
3. [host.hpp](../include/aex/host.hpp)와 [ae_host.cpp](../src/ae_host.cpp)의 Windows 헤더, 스레드 ID, 디버그 출력, 버전 조회를 격리한다. 호스트 등록 스레드를 기억하고 종료 시 해제한다. 다른 스레드에서는 AEGP 호출을 거부한다.
4. 우선 진단용 대상에서 진입점, Idle Hook, Death Hook만 검증한다. 스크립팅이 가능해지면 부작용 없는 JSX를 한 번 실행해 토큰을 돌려받고 결과와 오류 핸들을 해제한다. 실제 제품 API의 성공을 흉내 내지 않는다.

**완료 조건** · Mac용 번들을 AE가 발견하고 진입한다. 빈 프로젝트에서 Idle Hook의 스크립트 왕복을 확인하고 AE 종료·재시작 시 충돌이나 중복 초기화가 없다.

## M2. ExtendScript 브리지와 자동 등록

| 확인할 사항 | 구현과 판정 방법 |
| --- | --- |
| 호출 규약 | [external_object.hpp](../include/aex/external_object.hpp)는 Windows의 4바이트 `long`, 16바이트 `TaggedData`, `type` 오프셋 8을 단언한다. [macOS LP64](https://developer.apple.com/library/archive/documentation/Cocoa/Conceptual/Cocoa64BitGuide/MovingTo64Bit/MovingTo64Bit.html)에서는 `long`이 8바이트다. 대상 ExtendScript의 `SoSharedLibDefs.h` 또는 동등한 Adobe 정의로 필드 폭·정렬·함수 원형을 확인한 뒤 플랫폼별 단언과 독립 테스트를 추가한다. 기존 단언만 제거하지 않는다. |
| 심볼과 수명 | [plugin.cpp](../src/plugin.cpp)의 C 심볼 공개 방식을 분리한다. `ESInitialize`, `ESGetVersion`, `ESFreeMem`, `ESTerminate`와 등록 함수 목록을 확인한다. 문자열 할당·해제, 불리언, 잘못된 인자, 반복 호출, 종료 이후 호출을 점검한다. C++ 예외가 ABI 경계를 넘지 않게 한다. |
| 경로와 공유 상태 | `findBinary()`가 `File.exists`로 거르는 단계와 `new ExternalObject("lib:" + path)` 자체의 오류를 구분한다. 번들 경로 및 실제 Mach-O 경로를 각각 시험한다. 등록 때 만든 세션 식별자를 두 경로에서 대조하고, `isReady()`와 읽기 전용 AEGP 호출로 같은 초기화 상태인지 확인한다. |
| 리소스 | [RCDATA](../resources/AExtendedScript_Embedded.rc)를 대체해 제품 번들 안에서 `AppCommand.jsx` 다음에 `AExtendedScript.jsx`를 읽는다. UTF-8, 경로 인용, 한글과 공백, 누락·손상 오류를 시험한다. 현재 작업 디렉터리나 `$.fileName`에 의존하지 않는다. |
| 재진입과 실패 | `waiting → executing → ready` 전이, 스크립팅 대기, 실제 실패 3회 제한, 이전 `$.global.appx` 복구를 보존한다. 스크립트 실행 중 네이티브 재진입이 일어나므로 잠금을 잡고 호출하지 않는다. 등록 도중에는 `executing`, 완료 뒤에는 `ready`를 기대한다. |

직접 로드가 실패하면 바깥 `.plugin` 안에 별도 `.bundle` 브리지를 두는 실험을 한다. 이때 한 곳에서만 호스트 상태를 소유하고, 두 모듈이 같은 인스턴스를 참조하는 방식과 종료 순서를 먼저 증명한다. 각각에 같은 전역 변수를 컴파일하면 초기화 상태가 갈릴 수 있다. 두 방법 모두 실패하면 로더 오류와 ABI 확인 결과를 남기고 배포 구조 결정을 보류한다.

**완료 조건** · AE를 완전히 종료한 뒤 시작한 두 세션에서 수동 JSX 설치·초기화 없이 `$.global.appx`를 확인한다. 네이티브 `getStartupStatus()`와 실제 읽기 호출을 모두 관찰한다. 실패 주입 시 부분 등록이나 무한 재시도가 없어야 한다.

## M3. 캡처와 파일 저장

- [core.cpp](../src/core.cpp)의 픽셀 변환, Base64, 파일명과 타임코드를 재사용한다. [windows_image.cpp](../src/windows_image.cpp)의 WIC·COM·Win32 처리를 분리해 Mac용 `encode_png`와 `write_file_atomically`를 구현한다. ImageIO와 CoreGraphics를 우선 검토한다.
- 같은 합성 컴포지션을 8·16·32 bpc와 Quarter·Full에서 캡처한다. 예를 들어 1920×1080의 Quarter는 480×270, `getCurrentCompView(true)`는 1920×1080이어야 한다. PNG를 독립적으로 디코딩해 RGBA 채널 순서, 반투명 픽셀의 straight alpha, 프레임 시점, Base64와 파일 결과를 비교한다.
- 한글·공백 경로, 기존 파일 교체, 쓰기 불가 위치, 취소와 반복 실패를 검사한다. 실패해도 원본 파일은 보존하고 임시 파일과 렌더 핸들을 해제한다. [캡처 계약](capture-api.md)과 [테스트](../tests/phase_a_capture.jsx)를 기준으로 삼는다.

**완료 조건** · 실제 Mac AE 렌더와 독립 디코드 결과가 일치하고, 이전 파일 보존과 실패 반환 형식을 확인한다.

## M4. 기능별 지원 범위 확정

[JSX의 compProject()](../scripts/AExtendedScript.jsx), [명령 사전의 verifiedHost](../scripts/AppCommand.jsx), 네이티브의 `verified_effect_module()`은 서로 다른 검증을 한다. Windows 조건을 일괄 해제하면 검증하지 않은 쓰기까지 허용된다. 진단용 경로에서 기능별로 검증한 뒤 확인한 조합만 허용한다.

| 순서 | Mac에서 확인할 항목 | 시작할 테스트 |
| --- | --- | --- |
| 1 | 최근 컴포지션 조회와 타임라인 표시, 일반 속성과 Expression Controls 8종의 원래 타입, 키·표현식과 Dropdown 항목 | [C](../tests/phase_c_comp.jsx) · [F1](../tests/phase_f1_property_manager.jsx) · [F2](../tests/phase_f2_property_manager.jsx) · [F3](../tests/phase_f3_property_manager.jsx) |
| 2 | 명령 이름 검색과 별칭 실행. Windows 22개를 후보로 두고 빌드·언어별로 호출 성공, 비활성·모달 거부, 실제 편집 결과를 분리해 기록 | [B](../tests/phase_b_commands.jsx) |
| 3 | Inspector로 원본을 먼저 읽고 크기·바이트 순서·채널 구조를 확인. Mac에서 실제 로드한 효과와 버전을 확인한 뒤 Curves, Levels, Hue/Saturation 순으로 쓰기 허용 | [D](../tests/phase_d_inspector.jsx) · [Curves](../tests/phase_e_curves.jsx) · [Levels](../tests/phase_e_levels.jsx) · [Hue/Saturation](../tests/phase_e_hue_saturation.jsx) |
| 4 | Shape Gradient Fill·Stroke 후 활성 Gradient Overlay. 선택 복구, 다른 대상 불변, 임시 FFX 정리, `allowPreset: true`와 호출자 그룹 `undoGroup: false` 검증 | [F4](../tests/phase_f4_gradient.jsx) · [F5](../tests/phase_f5_gradient.jsx) · [Undo](../tests/phase_gradient_undo.jsx) · [Overlay](../tests/phase_layer_style_gradient.jsx) |

쓰기 시험은 정적 값, 키 생성·수정, 인접 키 보존, 렌더, Undo/Redo, 저장 후 재열기를 분리한다. Gradient의 실제 Stop은 [저장한 AEP에서 읽는다](../tools/gradient_snapshot.py). Inner Glow와 Outer Glow 쓰기는 현재 범위에서 제외한다. [Gradient 동작과 제한](gradient-preset.md)을 참조한다.

**완료 조건** · 지원표에 기능별로 AE 빌드, UI 언어, 아키텍처, 통과한 시나리오와 미검증 범위를 남긴다. 확인하지 못한 효과 빌드와 명령은 명시적인 오류로 거부한다.

## M5. 배포 전 검증

- Windows에서 기존 `tools/build.ps1` 전체 검사를 다시 실행한다. Mac에서는 깨끗한 체크아웃에서 빌드하고 실제 AE에서 [최종 통합 시험](../tests/phase_f_release.jsx)을 대상 환경에 맞게 실행한다.
- [Windows 패키저](../tools/package_release.py)는 PE x64 및 기존 릴리스의 SHA-256을 확인한다. Mac 패키지 검사는 별도로 작성하고 번들 내부 리소스·아키텍처·서명을 검증한다. 개발 서명과 외부 배포용 서명·[공증](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution)을 구분한다. 보안 설정을 끄지 않는다.
- 배포용 파일을 별도의 깨끗한 Mac 환경에 설치해 첫 실행과 제거까지 확인한다. 단일 번들 설치법, 지원표, 예제, 버전, 체크섬을 맞춘 뒤 공개 범위를 결정한다.

**완료 조건** · Mac용 빌드 재현 절차와 호스트 검증 근거, Windows 회귀 결과가 갖춰져야 한다. 1.0 버전 변경과 GitHub 릴리스 발행은 별도 작업이다.
