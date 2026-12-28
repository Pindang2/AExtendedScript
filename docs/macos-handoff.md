# Mac에서 AExtendedScript 작업 이어가기

**첫 세션의 목표는 SDK 예제를 빌드하고 AE가 최소 AEGP를 로드하는지 확인하는 것이다.** 이 저장소에는 Windows 구현과 테스트가 있다. macOS용 Xcode 프로젝트, 서명된 `.plugin`, Mac AE 실행 결과는 아직 없다. 전체 순서와 통과 기준은 [macOS 포팅 계획](macos-porting-plan.md)에 있다.

## 에이전트에게 전달할 요청

> `docs/macos-handoff.md`와 `docs/macos-porting-plan.md`를 읽고 M0부터 진행해 줘. 현재 Mac과 AE의 버전 및 아키텍처를 확인하고, 로컬 Adobe SDK의 Commando 예제를 빌드한 뒤 M1의 최소 AEGP로 Idle Hook에서 JSX가 왕복하는지 확인해 줘. M2에서는 ExternalObject가 같은 호스트 상태를 보는지 먼저 검증해 줘. 기존 Windows 빌드와 지원 조건은 유지하고, 성공한 명령과 실제 AE에서 관찰한 결과, 막힌 지점과 다음 작업을 구분해 기록해 줘. 사용자 프로젝트와 기존 플러그인은 보존하고 공개 배포는 하지 마.

## 저장소와 기준선

비공개 저장소에 접근할 수 있는 GitHub 계정으로 처음 한 번 복제한다. 이미 작업본이 있다면 그 폴더에서 상태와 현재 커밋부터 확인한다.

```sh
git clone https://github.com/Pindang2/AExtendedScript.git
cd AExtendedScript
git status --short --branch
git log -1 --format='%h %s'
```

- 기준 브랜치는 `main`이다. 새 작업을 시작할 때 기준 커밋과 기존 변경을 기록한다. 새로운 포팅 작업용 브랜치 이름으로 `port/macos-arm64`를 권장한다.
- 현재 소스의 `appx.version`은 `0.9.1`, `ESGetVersion()`은 `0x000901`이다. [0.9.1 사용 문서](release/ko/README.md) 이후 개발한 [Gradient Overlay 쓰기](gradient-preset.md)가 이 트리에 포함돼 있다. 1.0 출시 전이고 문서의 0.9.1 바이너리 해시는 이 개발판의 해시가 아니다.
- 클라이언트 역할은 [AExtendedScript.jsx](../scripts/AExtendedScript.jsx)와 [AppCommand.jsx](../scripts/AppCommand.jsx)가 맡는다. 두 파일은 플러그인에 내장된다. 별도 데스크톱 앱이나 Startup JSX 설치 단계는 없다.
- Adobe SDK, AE, 테스트 AEP, 렌더 PNG, 개인별 설정, 이전 `out/` 로그와 `dist/` 배포물은 저장소에 없다. [Windows 검증 기록](validation.md)에 나오는 산출물 경로는 당시 실행 환경 기준이다. 공개 예제 검사용 JSX는 [패키저](../tools/package_release.py)가 [템플릿](../tests/release_examples_body.jsx.in)과 가이드에서 생성한다.

## 사전 점검

저장소 루트에서 실행한다. 아래 Mac 명령은 해당 기기에서 확인할 절차다. 먼저 [현재 Xcode와 macOS 호환성](https://developer.apple.com/xcode/system-requirements)과 [사용할 AE 버전의 요구 사항](https://helpx.adobe.com/after-effects/desktop/get-started/technical-requirements/2026.html)을 확인한다.

```sh
sw_vers
uname -m
sysctl -n hw.memsize
xcode-select -p
xcodebuild -version
xcrun --sdk macosx --show-sdk-path
xcrun --find clang++
xcrun --find Rez
node --version
python3 --version
```

`uname -m`은 현재 셸 결과다. ‘이 Mac에 관하여’의 칩과 활성 상태 보기에서 실행 중인 After Effects의 종류도 대조한다. `xcodebuild`가 Command Line Tools만 가리키거나 `Rez`가 없으면 SDK 예제의 PiPL 생성 단계와 설치된 Xcode를 먼저 확인한다. 이 단계에서 시스템 전역 개발자 경로나 보안 설정을 변경할 필요는 없다.

[Adobe 개발자 페이지](https://developer.adobe.com/after-effects/)에서 받은 AE C++ SDK를 저장소 밖에 둔다. 아래 첫 줄만 실제 위치에 맞춘다. 이 예시는 Windows에서 구조를 확인한 AE SDK 25.6의 `Commando` 프로젝트 기준이다. 다른 버전은 프로젝트 경로, 대상, 구성을 먼저 확인한다.

```sh
export AE_SDK_EXAMPLES="$HOME/SDK/AfterEffectsSDK/Examples"
SAMPLE="$AE_SDK_EXAMPLES/AEGP/Commando/Mac/Commando.xcodeproj"
test -f "$AE_SDK_EXAMPLES/Headers/AE_GeneralPlug.h" && test -d "$SAMPLE" &&
  xcodebuild -list -project "$SAMPLE"
```

`Commando`와 `Debug`가 목록에 있고 Apple Silicon 네이티브 환경이면 다음 명령으로 **SDK 예제만** 빌드한다.

```sh
xcodebuild -project "$SAMPLE" -target Commando -configuration Debug \
  -sdk macosx ARCHS=arm64 ONLY_ACTIVE_ARCH=YES \
  SYMROOT="$PWD/out/mac-sdk/products" OBJROOT="$PWD/out/mac-sdk/objects" build
```

산출물의 실제 위치는 해당 빌드 출력에서 확인한다. 서명 오류가 나면 [AE SDK의 Apple Silicon 및 디버그 서명 안내](https://ae-plugins.docsforadobe.dev/intro/apple-silicon-support/)를 확인한다. 같은 이름의 기존 설치본을 덮어쓰지 않는다. 실행 중인 AE나 사용자 작업을 임의로 종료하지 않는다.

## 먼저 실행할 테스트

Node.js가 있으면 AE 없이 다음 두 검사를 각각 실행할 수 있다. 내장 모듈만 사용한다.

```sh
node tests/wrapper_tests.js
node tests/app_command_tests.js
```

두 테스트는 Windows를 모사한다. Mac AE에서 동작하는지는 별도 확인이 필요하다. [bootstrap_tests.js](../tests/bootstrap_tests.js)는 Windows HostTests가 만든 `out/test-output/dll-bootstrap.jsx`를 읽는다. Mac에서 동등한 리소스 추출 경로를 만든 후 실행한다. [native_bridge_tests.py](../tests/native_bridge_tests.py)는 `kernel32`와 Windows ABI를 사용하며 [core_tests.cpp](../tests/core_tests.cpp)도 Windows 헤더를 포함한다.

**이번 소스 인수인계 시 확인한 Windows 결과** · Git에 추가한 소스만 별도 디렉터리에 꺼내 CC 2022 SDK와 [build.ps1](../tools/build.ps1)로 Release x64를 빌드했다. Core 161개, 모의 AEGP 968개 검사와 PNG 독립 디코드, JSX 래퍼, 부트스트랩, 명령 사전, 네이티브 브리지 테스트가 통과했다. 이 실행에는 실제 AE가 포함되지 않았다. [Windows 재현 절차](release/ko/SOURCE.md)

## 처음 열어 볼 코드

| 확인 순서 | 위치 | 확인할 내용 |
| --- | --- | --- |
| 1 | [plugin.cpp](../src/plugin.cpp) · [host.hpp](../include/aex/host.hpp) · [ae_host.cpp](../src/ae_host.cpp) | `EntryPointFunc` → `initialize_host` → `startup_idle_hook` → `AEGP_ExecuteScript`. 등록 스레드, 종료 Hook, 재진입, 실패 횟수 |
| 2 | [bootstrap.cpp](../src/bootstrap.cpp) · [JSX 리소스](../resources/AExtendedScript_Embedded.rc) | 로드된 모듈 경로, 두 JSX의 결합 순서, `make_startup_script`가 확인하는 API와 성공 토큰 |
| 3 | [external_object.hpp](../include/aex/external_object.hpp) · [AExtendedScript.jsx](../scripts/AExtendedScript.jsx) | ABI, `findBinary`, `init`, 기존 전역 객체 재사용, `compProject`의 Windows 제한 |
| 4 | [core.cpp](../src/core.cpp) · [windows_image.cpp](../src/windows_image.cpp) | RGBA 변환과 PNG 인코딩, 임시 파일을 이용한 저장의 경계 |
| 5 | [명령 카탈로그](../scripts/AppCommand.jsx) · [API 가이드](release/ko/API.md) · [JSX 예제 사전](../.agents/skills/aextendedscript/SKILL.md) | 지원 대상 판정, 에러 형식, 사용자가 복사해 쓸 실제 호출 형태 |

### 실제 AE에서 처음 확인할 것

M1 전에는 아래 코드를 AE의 **파일 → 스크립트 → 스크립트 파일 실행**으로 실행해 기준 상태를 기록할 수 있다. M2 후에는 설치된 개발판만으로 AE를 완전히 다시 시작하고 초기화가 끝난 뒤 같은 코드를 실행한다. 첫 실행부터 `appx`가 보이면 다른 설치본이나 Startup 스크립트가 있는지 조사한다. `appx.init()`을 수동 호출하면 자동 등록 실패를 놓칠 수 있다.

```jsx
(function () {
    var api = $.global.appx;
    alert([
        app.version, app.isoLanguage, $.engineName, $.os,
        "appx=" + typeof api,
        "version=" + (api ? api.version : "-"),
        "capture=" + (api ? typeof api.getCurrentCompView : "-"),
        "commands=" + (api && api.appCommand ? typeof api.appCommand.search : "-")
    ].join("\n"));
}());
```

이 코드는 전역 객체와 함수의 존재만 확인한다. `isReady()`와 `getStartupStatus()`는 **네이티브 ExternalObject**의 함수다. [진단 JSX](../tests/diagnose_ae.jsx)는 `.aex` 경로를 찾으므로 Mac에서 실제로 성공한 로더 경로에 맞춰 별도 진단한다. `isReady() === true`, 등록 후 `ready` 상태, 같은 세션의 읽기 전용 AEGP 결과까지 확인한다.

| 증상 | 다음 확인 |
| --- | --- |
| AE가 플러그인을 찾지 못함 | 실제 설치 위치, 중복 설치, PiPL, 번들의 실행 파일 경로, `file`로 확인한 아키텍처, 서명과 로더 로그 |
| 진입점은 호출됐지만 `appx`가 없음 | Idle Hook, 스크립팅 가능 상태, 내장 리소스, 실행 오류 문자열, 엔진, 실패 시 이전 객체 복원 여부 |
| 경로는 존재하지만 로드가 안 됨 | JSX의 `File`과 `Folder` 판정, 번들·실행 파일 경로별 로더 오류, `nm -gU`로 확인한 외부 심볼 |
| 로드가 되지만 `isReady()`가 거짓 | 호스트 상태가 복제됐는지, 등록한 스레드에서 호출했는지 점검 |
| `UNSUPPORTED_BUILD` 또는 `UNSUPPORTED_EFFECT_BUILD` | 해당 기능의 허용 조건과 실제 호스트·모듈을 대조. [M4 검증](macos-porting-plan.md#m4-기능별-지원-범위-확정) 전에는 제한 유지 |

## 후속 실제 AE 시험

`tests/phase_*.jsx` 중 일부는 프로젝트를 저장하거나 변경 사항을 버리고 닫는다. 먼저 사용자의 작업을 보존하고, **시험용 빈 프로젝트와 전용 출력 폴더**에서 해당 단계만 실행한다. 이전 실행의 전역 함수와 결과가 남지 않도록 세션과 출력 경로를 구분한다.

- 캡처는 [phase_a_capture.jsx](../tests/phase_a_capture.jsx)의 `.aex` 탐색을 수정한 후 실행한다. 렌더 검증 스크립트 중 일부에는 Python의 Pillow가 필요하다.
- Gradient Overlay 시험에는 `out/layer-style-gradient/donor-static.aep`가 필요하다. [F4 재현 절차](gradient-probe.md)대로 [시험 JSX](../tests/phase_f4_gradient.jsx)를 실행하고 AE에서 스타일을 추가한 후 `aexF4.configureStyleGradients()`와 편집 단계를 거쳐 `aexF4.snapshot("static")`으로 저장한다. 생성한 `out/phase-f4/static.aep`를 새 시험 폴더에 위 이름으로 복사한다. 원본은 보존한다.
- [Overlay 시험](../tests/phase_layer_style_gradient.jsx)은 `F4 overlay` 컴포지션과 하나의 레이어를 기대한다. `host.txt`의 `NEXT` 지시에 따라 각 단계를 실행한다. [F5 검증기](../tests/verify_phase_f5.py)와 [Overlay 검증기](../tests/verify_layer_style_gradient.py)는 Windows 로그 머리말을 검사한다. Mac에서도 실제 환경을 명시적으로 대조하고 픽셀·Stop·비대상 불변 검사는 유지한다.

## 작업을 넘길 때

기준 커밋, 변경 파일, 환경과 재현 명령, 성공한 마지막 단계, 첫 실패의 오류와 다음 실험을 남긴다. 빌드 성공, AE 로드, JSX 호출, 실제 결과 검증은 따로 적는다. 원본 로그와 AEP는 `out/`에 보관하고 공유할 기록에는 개인 경로나 서명 정보를 넣지 않는다.
