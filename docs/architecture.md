# 구조 및 구현 메모

## 호출 경로

```text
ExtendScript appx
  -> ExternalObject("lib:<설치된 AExtendedScript.aex>")
  -> native getCurrentCompView / storeCurrentCompView
  -> AEGP Item / Comp / RenderOptions / Render / World Suites
  -> ARGB + rowbytes -> straight RGBA8
  -> Windows WIC PNG
  -> Base64 문자열 또는 PNG 파일 + 결과 JSON
```

`EntryPointFunc`가 AE로부터 받은 SPBasicSuite, PluginID와 스레드 ID를 저장합니다. ExternalObject는 동일 모듈에 접근합니다. 단독 DLL 로드로 AE 컨텍스트를 만들어내지 않으며, 모듈이 준비되지 않았으면 오류를 반환합니다. `ESTerminate`는 AE 소유 컨텍스트를 해제하지 않습니다. 호스트 death hook이 컨텍스트를 무효화합니다.

`appx`는 JSX가 만드는 전역 객체입니다. `resources/AExtendedScript_Embedded.rc`가 개발용 JSX 원본을 RCDATA로 포함합니다. `EntryPointFunc`가 모듈 내부 리소스와 실제 로드 경로를 읽고 초기화 스크립트를 준비합니다. 호스트 초기화 중에는 스크립트를 실행하지 않습니다.

등록된 Idle Hook은 메인 스레드에서 `AEGP_IsScriptingAvailable`을 확인합니다. 준비되면 내장 JSX를 `AEGP_ExecuteScript(..., FALSE, ...)`로 한 번 실행합니다. JSX는 명시적으로 전달된 동일 모듈 경로를 사용하므로 `$.fileName`, 외부 JSX 파일, 고정 설치 경로에 의존하지 않습니다. 캡처 API, 명령 사전, 컴포지션 API 및 네이티브 연결을 확인한 뒤 성공 토큰을 반환합니다. 성공한 뒤 Idle Hook은 스크립트를 재실행하지 않습니다.

`appx.comp`도 같은 ExternalObject를 사용합니다. 최근 사용 컴포지션의 ID를 ExtendScript에서 `Project.itemByID()`로 해석합니다. 타임라인 표시 호출은 유효한 현재 프로젝트의 `CompItem`에서 ID를 받아 그 호출 안에서 AEGP 핸들을 찾습니다. 두 경로 모두 호스트 메인 스레드에서 SDK Suite를 획득하고 해제합니다. [컴포지션 API](comp-api.md)

Custom Value Inspector는 같은 컴포지션 조회를 사용하고 레이어·효과·파라미터를 추가로 식별합니다. ARB StreamValue에서 복사한 바이트를 Base64로 반환하고, JSX가 길이와 접두 바이트를 검사해 관측된 레이아웃을 표시합니다. [Custom Value Inspector](custom-value-inspector.md)

Curves 편집은 Inspector와 같은 스트림 식별을 사용합니다. `src/curves.cpp`가 호스트와 분리된 바이트 복사본에서 대상 채널의 제어점과 LUT를 갱신합니다. 호스트는 AE가 반환한 StreamValue의 소유 핸들에 수정본을 복사하고 잠금을 해제한 뒤, 정적 값 또는 키프레임 SDK 호출에 전달합니다. 한 번의 편집을 Undo 그룹으로 묶고 새 StreamValue로 결과를 확인합니다. [Curves API](curves-api.md)

재진입 중 Idle 호출은 건너뜁니다. SDK 호출 오류, 스크립트 오류 문자열, 잘못된 성공 결과를 구분하며 최대 3회 실패 후 중단합니다. ExecuteScript의 결과/오류 메모리는 잠금 해제 및 해제하고, `getStartupStatus()`로 상태를 조회할 수 있습니다. 실패한 JSX 초기화는 이전 `appx` 객체를 복원합니다. 별도 스크립트 엔진에서는 해당 엔진의 초기화가 추가로 필요합니다.

## 파일 구성

| 파일 | 역할 |
| --- | --- |
| `src/ae_host.cpp` | 활성 comp/CTI 확인, Suite 관리, 렌더 및 픽셀 복사 |
| `src/core.cpp` | 심도 변환, Base64, JSON, 파일명과 경로, 캡처 서비스 |
| `src/windows_image.cpp` | WIC PNG 인코딩, Unicode 파일 저장 및 교체 |
| `src/plugin.cpp` | AEGP 진입점 및 ExternalObject C ABI, 문자열 할당/해제 |
| `src/bootstrap.cpp` | 내장 JSX 읽기, 모듈 경로 확인, 초기화 스크립트 생성 |
| `scripts/AExtendedScript.jsx` | appx, 지연 로드, 오류 및 JSON 결과 해석 |
| `scripts/AppCommand.jsx` | ES3 명령 사전, 환경·선택 검사, `app.executeCommand` 호출 |
| `resources/AExtendedScript_PiPL.rc` | AE가 Windows 바이너리를 찾는 PiPL 리소스 |
| `resources/AExtendedScript_PiPL.r` | PiPL의 읽기 쉬운 SDK 형식 명세 |
| `resources/AExtendedScript_Embedded.rc` | JSX 원본을 포함하는 RCDATA 리소스 |
| `tests/` | 코어, 모의 AEGP, JSX, 실제 DLL ABI 및 독립 PNG 디코딩 검증 |

## 렌더 및 수명

- `AEGP_GetActiveItem`으로 얻은 항목이 COMP일 때만 캡처합니다. 과거 사용 comp로 대체하지 않습니다.
- `AEGP_NewFromItem`의 기본 렌더 심도를 유지합니다. 반환 world의 실제 타입을 확인해 8/16/float 버퍼를 읽습니다.
- `AEGP_SetMatteMode(...STRAIGHT)`와 ARGB 채널 순서를 명시합니다. 이미 straight인 픽셀을 다시 unpremultiply하지 않습니다.
- `full=true`는 렌더 옵션에만 downsample `(1,1)`을 설정합니다. 프로젝트/뷰의 설정 자체는 변경하지 않습니다.
- 기본 ROI 영향을 피하도록 전체 프레임을 지정하고 가이드 레이어를 포함합니다.
- receipt가 유효한 동안 독립 RGBA 벡터로 복사한 후 프레임을 check-in합니다. PNG 인코딩과 디스크 쓰기는 AE 프레임을 보유하지 않은 상태에서 진행합니다.
- render options는 `AEGP_RenderOptionsSuite4::AEGP_Dispose`로 해제합니다. 의뢰서에 적힌 `AEGP_DisposeRenderOptions`에 해당하는 실제 SDK API입니다.
- Suite 획득 도중 실패하거나 SDK가 오류와 함께 핸들을 전달하는 경우도 RAII 범위에서 정리합니다.
- PNG 인코더의 COM 초기화는 성공한 호출만 대응 해제합니다. AE 스레드가 다른 apartment로 이미 초기화된 경우 기존 COM 상태를 사용합니다.
- `ESFreeMem`은 반환 문자열의 `new[]`와 대응하는 `delete[]`를 사용합니다. C ABI 밖으로 C++ 예외를 전파하지 않습니다.

## 경계 및 후속 작업

1. **실제 AE 검증:** SDK 모의 객체는 호스트 동작이나 렌더러별 차이의 증명이 아닙니다. CC 2022와 최신 버전에서 동일 픽셀 기준 이미지와 비교해야 합니다.
2. **색 관리:** 현재는 작업 공간 채널값을 그대로 8비트로 제한합니다. 선형/광색역/OCIO 프로젝트의 디스플레이 변환과 ICC 정책을 추가 결정해야 합니다.
3. **캐시/응답성:** RenderSuite5 동기 호출을 사용합니다. 캐시가 없으면 렌더 시간이 그대로 발생합니다. 프리뷰 성능 검수 후 비동기 API 확장은 별도 인터페이스로 검토합니다.
4. **픽셀 의미:** PNG는 렌더 픽셀 기준입니다. 비정방 픽셀의 화면 비율 보정과 컴포지션 패널 보기 옵션은 적용하지 않습니다.
5. **크기:** WIC의 한 번 쓰기 버퍼 제한 때문에 RGBA 버퍼가 UINT_MAX 바이트를 넘는 프레임은 오류를 반환합니다. 큰 프레임의 PNG/Base64는 여러 버퍼를 동시에 사용하므로 peak memory 측정이 필요합니다.
6. **macOS:** 코어의 일부는 재사용할 수 있으나 PNG/파일 계층과 ABI, Universal Binary 빌드 및 리소스 구성이 추가로 필요합니다. 이번 기초 구현 범위에는 포함하지 않았습니다.

## 참조

우선 참고한 로컬 자료는 `../_AEFX_PLUGIN_DOCS/docs/aegps/aegp-suites.md`, `../_AEFX_SCRIPTING_GUIDE`, CC 2022 SDK의 `Headers/AE_GeneralPlug.h`, `Resources/AE_General.r`, AEGP Grabba 예제, ExtendScript Toolkit의 `SoSharedLibDefs.h` 및 BasicExternalObject 예제입니다. Adobe SDK와 예제 소스는 재배포하지 않습니다.

ExternalObject ABI는 [Adobe CEP의 ExtendScript Toolkit 자료](https://github.com/Adobe-CEP/CEP-Resources/tree/master/ExtendScript-Toolkit)를 참조했습니다. WIC PNG는 Microsoft의 [PNG 코덱 설명](https://learn.microsoft.com/en-us/windows/win32/wic/png-format-overview)과 [네이티브 픽셀 형식 설명](https://learn.microsoft.com/en-us/windows/win32/wic/-wic-codec-native-pixel-formats)을 기준으로 구현했습니다.
