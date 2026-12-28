# AExtendedScript

[English](../en/README.md)

After Effects의 활성 컴포지션에서 CTI 프레임을 캡처하고, 검증된 메뉴 명령을 실행하며, 최근 컴포지션과 타임라인 표시를 다루는 Windows x64 AEGP + ExtendScript 플러그인입니다.

0.9.1의 Windows x64 배포판, MIT 소스 묶음, 독립 영어 SKILL은 `dist/public/0.9.1/`에 생성합니다. [설치 안내](../release/ko/README.md) · [지원표](../release/ko/SUPPORT.md) · [API 계약](../release/ko/API.md) · [사용 예제](../release/ko/EXAMPLES.md) · [릴리스 검증](../release/ko/VERIFICATION.md)

0.9.1부터 Shape Gradient Fill·Stroke의 FFX 쓰기에서 `undoGroup: false`를 사용할 수 있습니다. [속성 관리자](../release/ko/PROPERTY-MANAGER.md)

ExtendScript 통합과 테스트는 [개발자 가이드](../release/ko/DEVELOPER.md), 스크립트 작성 에이전트의 호출 규칙은 [LLM 에이전트 가이드](../release/ko/LLM-AGENTS.md)에 정리했습니다.

에이전트용 영어 SKILL은 저장소와 Windows ZIP에 포함합니다. [AExtendedScript SKILL](../../.agents/skills/aextendedscript/SKILL.md)

첫 공개 릴리스 범위와 단계별 검수 기준은 [개발 계획](../implementation-plan.md)에 정리했습니다. [Notion 기획서 사본](../notion/AExtendScript.md)

캡처의 초기화, 반환값, 경로와 오류 동작은 [캡처 API 계약](../capture-api.md)에 기록했습니다.

0.3.0의 `appx.appCommand`는 AE 26.5x89 영문 UI에서 검증한 명령 22개를 제공합니다. 명령 이름 검색, 별칭 실행, 지원 환경과 오류 코드는 [명령 사전 API](../app-command-api.md)에 정리했습니다.

0.4.0의 `appx.comp`는 최근 사용 컴포지션을 찾고, 레이어명·소스명과 블렌드 모드 열의 표시를 조회하거나 변경합니다. [컴포지션 API](../comp-api.md)

0.5.0의 `appx.effectManager.inspect(property[, time])`는 Curves, Levels, Hue/Saturation의 Custom Value를 읽습니다. [Custom Value Inspector](../custom-value-inspector.md)

0.6.0의 `appx.effectManager.curves`는 포인트 모드 Curves의 정적 제어점과 저장된 키를 읽고 변경하며 새 키를 추가합니다. [Curves API](../curves-api.md)

0.7.0의 `appx.effectManager.levels`는 Levels 다섯 채널의 설정을 읽고 정적 값과 키프레임을 편집합니다. [Levels API](../levels-api.md)

0.8.0의 `appx.effectManager.hueSaturation`는 Hue/Saturation의 Master와 여섯 색상 범위의 정적 값과 키프레임을 편집합니다. [Hue/Saturation API](../hue-saturation-api.md)

**0.2.0부터 `AExtendedScript.aex` 하나만 설치합니다.** JSX는 바이너리의 RCDATA 리소스에 내장되어 있으며, Idle Hook에서 `AEGP_ExecuteScript`로 전역 `appx`를 자동 등록합니다. Startup 폴더에 스크립트를 설치하거나 `$.evalFile()`을 호출할 필요가 없습니다.

## 사용

AE 시작 후 컴포지션을 활성화하고 다음처럼 호출합니다.

```javascript
var preview = appx.getCurrentCompView();
var full = appx.getCurrentCompView(true);
var result = appx.storeCurrentCompView("D:/captures/", true);
if (!result.success) { alert(result.err); }
```

- `getCurrentCompView(full)`은 접두사 없는 RGBA8 PNG Base64를 반환합니다. 실패 시 JSX `Error`를 발생시킵니다.
- `storeCurrentCompView(path, full)`은 `{ success, path, err }`를 반환합니다.
- `full` 생략/`false`는 컴포지션의 Downsample Factor, `true`는 1:1 해상도를 사용합니다.
- CTI, Straight Alpha, ARGB/rowbytes 및 AE의 8bpc / 16bpc(white=32768) / float32 버퍼를 처리합니다.
- 한글 경로, 안전한 자동 파일명, 표시 시작 시간 및 29.97/59.94 drop-frame 타임코드를 지원합니다.

Composition 뷰어가 활성화된 상태에서 명령을 검색하고 실행할 수 있습니다.

```javascript
var commands = appx.appCommand;
var matches = commands.search("shape layer");
var result = commands.run("layer.newShape"); // result.status === "dispatched"
```

## 빌드

필요 환경:

- Windows x64, Visual Studio 2019 이상, Desktop development with C++ 및 Windows SDK.
- After Effects C++ SDK의 `Headers` 부모 디렉터리. CC 2022 SDK와 로컬 AE 25.6 SDK를 사용합니다.
- 자동 테스트에는 Node.js와 Python 3가 필요합니다. 추가 패키지는 없습니다.

```powershell
.\tools\build.ps1
# 다른 SDK를 사용하려면:
.\tools\build.ps1 -AfterEffectsSDK 'B:\path\to\AfterEffectsSDK\Examples'
```

기본 SDK 위치는 `..\_SDK\AfterEffectsSDK_CC2022\Examples`입니다. Visual Studio에서는 `AExtendedScript.sln`의 `Release | x64`를 빌드합니다. Adobe SDK 원본은 재배포하지 않으며, PiPLtool 실행은 필요하지 않습니다.

설치할 산출물은 **`dist/Release/AExtendedScript.aex`**입니다. 같은 폴더의 `.jsx`와 테스트 실행 파일은 개발 및 수동 검증용입니다. Release 빌드는 MSVC DLL 런타임을 사용하므로 해당 도구 집합을 지원하는 Microsoft Visual C++ x64 Redistributable이 필요합니다.

## 설치

1. After Effects를 종료합니다.
2. `AExtendedScript.aex` 하나를 `Support Files/Plug-ins/AExtendedScript/`에 복사합니다.
3. After Effects를 시작합니다. 스크립팅이 준비된 첫 Idle Hook에서 `appx`가 자동 등록됩니다.

기존에 Plug-ins 바로 아래에 설치했다면 그 파일을 교체해도 됩니다. 플러그인이 자신의 로드 경로를 사용하므로 설치 디렉터리나 파일명에 의존하지 않습니다. 같은 플러그인 복사본을 두 곳에 중복 설치하지 않습니다.

설치 도구를 사용하려면 **관리자 PowerShell**에서:

```powershell
.\tools\install.ps1 -SupportFilesPath 'C:\Program Files\Adobe\Adobe After Effects 2026\Support Files'
```

이 도구는 `.aex` 하나만 설치하고 기존 바이너리는 프로젝트의 `out/install-backups/`에 백업합니다. 0.1.x에서 설치한 `Scripts/Startup/AExtendedScript.jsx`가 남아 있다면 제거합니다.

## 자동 초기화 및 진단

`EntryPointFunc`에서는 호스트 컨텍스트와 Idle Hook을 등록합니다. Idle Hook이 `AEGP_IsScriptingAvailable`을 확인한 뒤 내장 JSX를 UTF-8로 실행합니다. JSX는 정확히 같은 `.aex`를 `ExternalObject`로 열고 `appx`를 등록합니다. 성공 후에는 초기화 스크립트를 다시 실행하지 않습니다. 캡처는 사용자 호출 시 수행합니다.

초기화 실패는 최대 3회까지 재시도하고 오류를 보관합니다. `appx`가 보이지 않으면 설치한 파일을 직접 열어 진단 JSON을 확인할 수 있습니다.

```javascript
var bridge = new ExternalObject("lib:C:/path/to/installed/AExtendedScript.aex");
alert(bridge.getStartupStatus());
// {"state":"ready","attempts":1,"err":""}
bridge.unload();
```

상태는 `uninitialized`, `waiting`, `executing`, `ready`, `failed`입니다. `uninitialized`는 AE가 초기화하지 않은 다른 바이너리 복사본을 열었을 때도 표시됩니다.

기본 자동 등록 대상은 AE의 `main` ExtendScript 엔진입니다. 별도 `#targetengine`을 사용하는 도구는 해당 엔진의 초기화가 추가로 필요합니다. `scripts/AExtendedScript.jsx`와 `scripts/AppCommand.jsx`는 바이너리에 내장하는 개발용 소스입니다.

## 경로와 오류 계약

- 디렉터리는 미리 존재해야 합니다. 자동 생성하지 않습니다.
- 기존 디렉터리 또는 확장자가 없는 경로는 디렉터리로 해석합니다.
- 명시적 파일 경로는 `.png` / `.PNG`를 사용합니다. 같은 파일은 저장 성공 시 교체합니다.
- 자동 파일명은 `{CompName}_{HH-MM-SS-FF}.png`이며, 금지 문자와 제어 문자를 치환합니다.
- 성공 시 `path`는 절대 경로, `err`는 빈 문자열입니다. 실패 시 `success=false`, `path=""`, `err`에 원인이 들어갑니다.
- `getCurrentCompView`의 오류는 `try/catch`로 잡습니다. JSON이 없는 ExtendScript 엔진도 지원합니다.

## 검증 및 제한

AE 26.5x89 영문 UI와 Windows 11 25H2 x64에서 0.2.0의 단일 파일 자동 등록과 두 캡처 API를 확인했습니다. 실제 캡처 검수 범위와 나머지 시험 항목은 검증 기록에 있습니다. [검증 기록](../validation.md) · [구현 구조](../architecture.md)

PNG는 AE 렌더 채널값을 8비트로 양자화하며 float 값은 `[0,1]`로 제한합니다. HDR 톤 매핑, ICC 프로파일 삽입 및 디스플레이/OCIO 보기 변환은 구현하지 않았습니다. 선형 작업 공간 등의 화면 일치는 추가 검수가 필요합니다.

`full=false`는 AE가 호환 캐시를 재사용하도록 동일 downsample로 렌더를 요청합니다. 캐시 적중이나 즉시 반환을 보장하지 않으며, 캐시가 없으면 동기 렌더를 기다립니다. 뷰의 확대율, 격자, 노출 및 오버레이는 PNG에 포함하지 않습니다. macOS 바이너리는 제공하지 않습니다.
