# AExtendedScript 0.9.1

[Languages](../README.md)

After Effects용 Windows x64 플러그인입니다. ExtendScript에서 `appx`로 현재 프레임을 캡처하고, 검증된 메뉴 명령을 실행하고, 컴포지션 타임라인을 제어하고, Curves·Levels·Hue/Saturation의 설정과 키를 편집할 수 있습니다.
Property Manager로 값·키·표현식·Dropdown 메뉴와 타입이 검증된 Custom Value 레코드를 다룹니다. Shape Gradient Fill·Stroke는 명시적으로 FFX 적용을 선택해 편집할 수 있습니다. [속성 관리자와 Shape Gradient](PROPERTY-MANAGER.md)
0.9.1부터 Shape Gradient 프리셋 쓰기를 호출자 Undo 그룹으로 묶을 수 있습니다. 에이전트나 스크립트가 Undo를 관리한다면 `undoGroup: false`를 전달합니다.

## 설치

1. After Effects를 종료합니다.
2. ZIP을 풀고 `AExtendedScript.aex` 하나를 아래 경로에 복사합니다. 설치 위치가 다르면 `AfterFX.exe`가 들어 있는 `Support Files`에서 `Plug-ins`를 찾습니다.

   ```text
   C:\Program Files\Adobe\Adobe After Effects 2026\Support Files\Plug-ins\AExtendedScript\AExtendedScript.aex
   ```

3. After Effects를 다시 시작합니다. AE의 기본 ExtendScript 엔진 `main`에서 내장 JSX가 `appx`를 자동 등록합니다.

기존 `Plug-ins\AExtendedScript.aex` 설치는 그 위치에서 교체할 수 있습니다. 복사본 하나만 유지합니다. 0.1.x에서 `Scripts\Startup\AExtendedScript.jsx`를 설치했다면 업그레이드 전에 해당 파일을 Startup 폴더 밖으로 옮깁니다.

기준 호스트는 After Effects 2026 `26.5x89`, 영문 UI `en_US`, Windows x64입니다. MSVC DLL 런타임은 Microsoft Visual C++ v14 x64 Redistributable을 사용합니다. [Microsoft 공식 다운로드 안내](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist/) · [기능별 지원표](SUPPORT.md)

## 설치 확인

아래 코드를 UTF-8 `.jsx` 파일로 저장하고 AE의 **File → Scripts → Run Script File**에서 실행합니다. 정상 설치에서는 `0.9.1`이 표시됩니다.

```jsx
alert(typeof appx === "object" ? appx.version : "appx unavailable");
```

| 증상 | 확인할 항목 |
| --- | --- |
| `appx unavailable` | `.aex` 위치, 중복 설치, AE 재시작, x64 C++ 런타임, 기본 `main` 엔진 |
| 캡처에서 `No active composition` | Composition 뷰어를 열고 활성화 |
| `UNSUPPORTED_BUILD` 또는 `UNSUPPORTED_LANGUAGE` | AE 빌드와 UI 언어가 지원표와 일치하는지 확인 |
| `PRECONDITION_FAILED` | 명령의 포커스·선택 조건, 쓰기 대상의 잠금·키프레임·표현식 상태, Render Queue 상태 확인 |

설치본을 직접 진단하려면 실제 설치 경로로 `var lib = new ExternalObject("lib:C:/path/AExtendedScript.aex");`를 실행하고 `alert(lib.getStartupStatus()); lib.unload();`로 상태를 읽습니다. 정상 상태는 `ready`입니다. 진단 끝에 읽은 경로와 AE 빌드를 기록하면 같은 환경에서 재현할 수 있습니다.

## 문서 예제 실행

ZIP을 푼 뒤 AE의 **File → Scripts → Run Script File**에서 `AExtendedScript-VerifyExamples.jsx`를 선택합니다. 스크립트가 새 테스트 컴포지션과 효과를 만들고, 가이드의 예제 6개를 실행합니다. 결과 창에서 각 예제의 PASS/FAIL과 저장된 PNG 경로를 확인할 수 있습니다.

검사 후에는 현재 프로젝트에 `AEX Example Verification`으로 시작하는 컴포지션이 남아 키를 직접 확인할 수 있습니다. PNG는 실행마다 Windows 임시 폴더에 새 이름으로 저장됩니다. 검증용 JSX는 ZIP을 푼 위치에서 직접 실행합니다.

## 에이전트 스킬

Windows ZIP의 `skills/aextendedscript/`에 영어 SKILL을 포함합니다. `SKILL.md`에서 작업에 맞는 API 사전 항목(`references/`)과 JSX 예제(`scripts/`)를 찾을 수 있습니다. 각 항목에 호출 조건, 입력과 반환값, AE에서 확인할 결과를 정리했습니다. [에이전트 가이드](LLM-AGENTS.md)

## 파일 확인

`SHA256SUMS.txt`과 `Get-FileHash .\AExtendedScript.aex -Algorithm SHA256`의 결과를 비교합니다. 이 빌드는 Authenticode 서명 없이 배포합니다. 제거하려면 AE를 종료한 뒤 설치한 `AExtendedScript.aex`를 Plug-ins 폴더 밖으로 옮깁니다.

[사용 예제](EXAMPLES.md) · [API 계약](API.md) · [개발자 가이드](DEVELOPER.md) · [LLM 에이전트 가이드](LLM-AGENTS.md) · [명령 22개](COMMANDS.md) · [실제 AE 검증](VERIFICATION.md) · [라이선스 안내](THIRD-PARTY.md)
