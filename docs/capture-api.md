# 캡처 API와 설치 계약

이 문서는 Windows x64용 `AExtendedScript.aex` 0.2.0의 캡처 API를 설명한다. 지원을 확인한 AE 환경과 남은 호스트 시험은 [검증 기록](validation.md)에 기록한다.

## 설치와 초기화

After Effects를 종료한 뒤 `.aex` 하나를 `Support Files/Plug-ins/AExtendedScript/`에 놓고 AE를 시작한다. 기존 `Support Files/Plug-ins/AExtendedScript.aex` 설치를 갱신할 때는 그 파일을 교체한다. 설치 위치를 옮길 때 동일 플러그인의 복사본은 하나만 남긴다. 0.1.x의 `Scripts/Startup/AExtendedScript.jsx`는 이전 설치에서 사용한 파일이다. [설치 가이드](../README.md#설치)

메인 ExtendScript 엔진은 AE가 플러그인을 로드하고 스크립팅이 준비된 뒤 `appx`를 사용할 수 있다. AEGP 진입점은 Idle Hook을 등록한다. Idle Hook은 내장 JSX를 `AEGP_ExecuteScript`로 실행한다. JSX는 로드된 `.aex`의 절대 경로로 `ExternalObject`를 열고 두 캡처 함수를 등록한다. 메인 엔진의 정상 호출에는 `$.evalFile()`을 호출하거나 래퍼 파일을 설치할 필요가 없다. 별도 스크립트 엔진에서는 해당 엔진에서 초기화가 필요하다. [초기화 구조](architecture.md) · [AE의 스크립트 실행 방식](https://helpx.adobe.com/after-effects/desktop/automate-in-after-effects/automate-animation/scripts.html)

```javascript
if (typeof appx === "undefined") {
    throw new Error("AExtendedScript is unavailable in this script engine");
}

var pngBase64 = appx.getCurrentCompView();
var saved = appx.storeCurrentCompView("D:/captures/frame.png", true);
if (!saved.success) {
    throw new Error(saved.err);
}
```

`appx.version`은 래퍼 버전이다. `appx.init([binaryPath])`를 명시적으로 호출하면 `appx` 객체를 반환하며, 기본값은 내장 JSX가 받은 로드 경로다. 다른 경로를 명시할 때는 AE가 로드한 동일 바이너리를 사용한다. 네이티브 `isReady()`는 호스트 초기화와 호출 스레드 상태를 확인하고, `getStartupStatus()`는 `{state, attempts, err}`를 JSON 문자열로 반환한다. `state`는 `uninitialized`, `wrong-thread`, `waiting`, `executing`, `ready`, `failed` 중 하나다. `attempts`는 실제 스크립트 실행 시도 횟수다. 스크립팅이 준비되지 않은 동안에는 대기하며, 오류가 세 번 발생하면 자동 재시도를 끝낸다. [래퍼](../scripts/AExtendedScript.jsx) · [호스트 초기화 코드](../src/ae_host.cpp)

## `appx.getCurrentCompView([full])`

`full`은 선택적 Boolean이고 기본값은 `false`다. 성공 시 `data:` 접두사 없는 PNG Base64 문자열을 반환한다. 활성 컴포지션이 없으면 `No active composition` 예외를 던진다. 초기화 실패, 잘못된 인수 및 렌더·인코딩 실패도 예외로 전달한다.

캡처 대상과 시각은 AEGP 활성 항목과 해당 컴포지션의 CTI로 정한다. `false`는 Comp Downsample Factor를 적용한다. `true`는 1:1로 렌더를 요청한다. 두 호출 모두 동기식이며, 호환 렌더 캐시의 재사용은 AE가 결정한다. 렌더는 컴포지션 전체 ROI, 가이드 레이어 포함 및 Straight Alpha를 요청한다. 화면에 보이는 줌·격자·노출·UI 오버레이를 저장하는 기능으로 취급하지 않는다. [렌더 구현](../src/ae_host.cpp)

최종 PNG는 RGBA8이다. Native 코드가 렌더 월드의 행 간격과 채널 타입을 확인하고, 8bpc·16bpc·32bpc 픽셀을 변환한다. AE의 16bpc 입력은 32768을 흰색으로 취급하며, float는 `[0, 1]` 범위로 제한한다. 출력에는 표시용 또는 OCIO 변환과 ICC 프로파일 삽입이 적용되지 않는다. 큰 프레임은 렌더, 인코딩 및 Base64 변환 동안 메모리와 CPU를 사용한다. [픽셀 변환](../src/core.cpp) · [PNG 인코더](../src/windows_image.cpp)

## `appx.storeCurrentCompView(path[, full])`

렌더 조건은 `getCurrentCompView`와 같다. `path`는 빈 문자열과 NUL을 제외한 문자열이어야 한다. 성공은 `{success: true, path: "<절대 경로>", err: ""}`, 실패는 `{success: false, path: "", err: "<실패 사유>"}` 형식으로 반환한다.

| 입력 | 현재 동작 |
| --- | --- |
| 이미 존재하는 디렉터리 | `.png`로 끝나는 이름도 폴더로 인식한다. 자동 파일명을 사용한다. |
| 확장자가 없거나 뒤에 `/` 또는 `\`가 있는 경로 | 폴더로 해석하며 이미 존재해야 한다. |
| 명시적 파일 경로 | `.png` 확장자를 대소문자 구분 없이 허용한다. 부모 디렉터리가 필요하다. |
| 상대 경로 | AE 프로세스의 작업 디렉터리를 기준으로 절대 경로로 정규화한다. |
| 기존 파일과 같은 경로 | 같은 디렉터리에 임시 파일을 완성한 뒤 대상 파일을 교체한다. |

자동 파일명은 `{CompName}_{HH-MM-SS-FF}.png`다. 표시 시작 시간을 반영하고 지원하는 29.97/59.94 drop-frame 값을 처리한다. Windows 금지 문자와 제어문자, 예약 이름에 더해 세미콜론도 기존 정책으로 치환한다. 상위 디렉터리는 자동 생성하지 않는다. 자동 이름 생성과 명시 파일 경로는 서로 다른 처리 경로를 따른다. [경로·파일명 코드](../src/core.cpp) · [파일 교체 코드](../src/windows_image.cpp)
