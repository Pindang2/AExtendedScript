# AExtendScript 첫 공개 릴리스 개발 계획

2026-11-28 업데이트. Notion 기획서 §8의 단계 A–F를 현재 소스와 검증 기록에 맞춰 구체화했다. `AExtendScript`는 기획서의 프로젝트 표기이며, 현행 바이너리와 코드 문서에는 `AExtendedScript`를 사용한다. [Notion 기획서 사본](notion/AExtendScript.md) · [Custom Value 기술 평가서 사본](notion/custom-value-technical-assessment.md) · [초기 캡처 의뢰서](../aextendedscript.md)

0.8.0 이후의 다음 목표는 JSX 우선 `appx.propertyManager`와 Gradient Color Data다. [차기 개발 계획](next-development-plan.md)

## 범위와 현재 상태

첫 공개 릴리스는 기존 캡처 API를 유지하고, 검증된 이름 기반 명령 사전, 실제 도구에 필요한 AEGP 전용 기능, Curves·Levels·Hue/Saturation의 정적 값과 키프레임 편집을 제공한다. 자체 코드는 MIT로 공개하고 설치 방법, 지원표, API 문서와 예제를 함께 제공한다. 최초 검증 환경은 Windows 11 25H2, After Effects 2026 영문 UI, x64다. i7-14700K는 기준 시험 장비다. OS·AE·SDK·효과 빌드와 UI 언어는 시험마다 기록한다. [기획서 §1–3, §8](notion/AExtendScript.md#1-목표와-범위)

| 영역 | 현재 확인된 상태 | 남은 일 |
| --- | --- | --- |
| 캡처 | 두 API 구현 완료. 실제 Extension 활용 성공은 Notion에 기록된 사용자 확인 사항이다. | 실제 사용 환경과 바이너리 버전을 기록하고 출력·파일·오류 계약의 회귀 기준을 남긴다. |
| 배포·초기화 | 단일 `.aex` 0.4.0의 자동 초기화를 AE 26.5x89 영문 UI에서 확인했다. 0.2.0의 다중 인스턴스 검증도 기록되어 있다. | 기존 Extension 경로 재시험 및 실제 비ASCII 설치 경로를 검증한다. |
| 명령 및 기능별 API | `appx.appCommand` 명령 22개와 `appx.comp` 5개 함수를 0.4.0에서 검증했다. | F에서 기준 환경의 재현 절차와 지원표를 공개 묶음에 넣는다. |
| `effectManager` | 0.8.0 공개 빌드에서 세 효과의 정적 편집, 키 생성·수정, Undo/Redo와 재열기를 실제 AE에서 확인했다. [지원표](release/ko/SUPPORT.md) | 추가 환경과 효과는 독립 검증 후 지원표에 반영한다. |
| `eventManager` | 전체 보류. | 조사, 훅·폴링 실험, API 설계, 구현 및 릴리스 완료 조건에서 제외한다. |

0.1.1의 수동 래퍼 로드 기록과 0.2.0의 단일 파일 실제 검수, 사용자가 확인한 기존 Extension 활용을 각 버전과 환경으로 구분해 기록한다. [검증 기록](validation.md) · [기획서 §2](notion/AExtendScript.md#2-현재-개발-상태)

범위는 AEGP와 ExtendScript 브리지다. CEP UI와 UXP 이전, 스크립트 엔진·파서 교체, 실행 경로가 없는 내부 기능, 범용 Raw 쓰기 및 범용 AEP 편집기는 이번 릴리스 범위에서 제외한다. [기획서 §1, §7, §10](notion/AExtendScript.md#1-목표와-범위)

## A. 현행 브리지와 캡처 계약 확정

**2026-11-25 기준 확정.** Windows 11 25H2 x64와 AE 26.5 영문 UI에서 0.2.0 자동 초기화, 두 캡처 API, 8·16·32bpc, Full/Half/Quarter, CTI, 알파, Unicode 저장·덮어쓰기와 실패 동작을 확인했다. AE 검사 14개와 독립 이미지 검사 16개를 통과했다. B–D에서 사용할 브리지와 기존 캡처 계약이 문서화됐으며 추가 호스트 매트릭스는 F의 검수 목록에 남긴다. [캡처 API 계약](capture-api.md) · [실제 AE 검증](validation.md#2026-11-25--계획-a-기준-실행)

단일 `.aex`를 기준으로 삼는다. `EntryPointFunc`가 메인 스레드의 호스트 컨텍스트와 훅을 등록한다. Idle Hook은 스크립팅 준비 후 `AEGP_ExecuteScript`로 내장 JSX를 실행한다. JSX는 실제로 로드된 모듈을 `ExternalObject`로 열어 `appx`를 등록한다. 기존 Extension의 호출 방식과 캡처 시그니처를 유지한다. 새 API는 이 브리지를 공유하며 ES3 래퍼가 네이티브 직렬화 결과를 복원한다. UTF-8과 `ESFreeMem` 소유권 규칙을 적용한다. [초기화 코드](../src/bootstrap.cpp) · [AEGP 호스트](../src/ae_host.cpp) · [ExternalObject 진입점](../src/plugin.cpp)

| 현재 소스에서 확인한 계약 | 실제 AE에서 남길 증거 |
| --- | --- |
| `appx.getCurrentCompView(full = false)`는 접두사 없는 PNG Base64를 반환하고 실패 시 예외를 던진다. 캡처 대상은 `AEGP_GetActiveItem`이 반환한 Comp이며 그 Comp의 CTI를 쓴다. | Composition·Layer·Footage 창별 활성 항목, 비활성·빈 프로젝트에서 기존 호출이 받는 오류. |
| `false`는 Comp Downsample Factor를 사용해 동기 렌더를 요청한다. 호환 캐시 재사용 여부는 AE가 결정한다. `true`는 1:1을 요청한다. 전체 ROI와 가이드 레이어 포함을 요청한다. | Half·Quarter·Full 크기와 줌 영향, 캐시 유무별 응답, Active Camera·Custom View·PAR·오버레이의 실제 차이, 4K 이상 Base64 크기·시간·메모리. |
| 8·16·32bpc 렌더 월드를 행 간격에 맞춰 읽고 Straight Alpha를 요청한다. WIC로 RGBA8 PNG를 쓴다. float는 `[0,1]`로 제한되며 표시용/OCIO 변환과 ICC 삽입은 구현되어 있지 않다. | 홀수 너비, 투명·반투명 가장자리, 색 채널·작업 공간별 결과, 회귀용 PNG와 픽셀 기대값. |
| `appx.storeCurrentCompView(path, full = false)`는 `{success, path, err}`를 반환한다. 성공 경로는 절대 경로다. 기존 디렉터리가 우선이고 확장자 없는 경로나 끝 구분자가 있는 경로는 폴더로 해석한다. 명시적 파일은 대소문자 무관 `.png`가 필요하며 상위 폴더는 미리 존재해야 한다. 기존 파일은 저장 성공 시 교체한다. | 명시 파일·폴더·상대 경로(프로세스 작업 디렉터리 기준)·Unicode·긴 경로·권한·용량 부족에서의 실제 결과. 실패 후 원본 파일 보존. |
| 자동 이름은 Comp 이름과 표시 시작 시간을 반영한 타임코드로 만든다. 현재 코드는 세미콜론도 치환한다. Windows의 허용 문자라는 기획서 설명과 별도로 기존 이름 생성 계약을 기록한다. | 예약 이름, 한글·일본어, 특수 문자, drop-frame, 동명 파일 동작. 파일명 정책 변경은 호환성 영향을 확인한 뒤 결정한다. |

두 API의 시그니처·오류·설치·사용 예제와 자동 및 실제 AE 회귀 기록을 문서화했다. `getStartupStatus()`, 새 세션, 반복 초기화와 다중 인스턴스를 확인했다. 0.2.0의 기존 Extension 경로, 실제 비ASCII 설치 경로 및 추가 회귀 항목은 F까지 확인한다. [기획서 §3.3–4](notion/AExtendScript.md#33-로딩배포수명-주기-확인-항목) · [캡처 테스트](../tests/phase_a_capture.jsx) · [호스트 진단](../tests/diagnose_ae.jsx)

## B. `appx.appCommand` 명령 사전

**2026-11-25 완료.** 0.3.0 단일 `.aex`가 ES3 `search(query)`와 `run(alias)`를 자동 등록한다. AE `26.5x89`, `en_US`, Windows x64에 맞춰 명령 ID를 고정했다. 컴포지션, 레이어 생성·변형·시간, 마스크, 텍스트 윤곽, 키프레임 명령 22개가 설치된 플러그인의 실제 실행 및 결과 검사를 통과했다. [명령 사전 API](app-command-api.md) · [실제 AE 검증](validation.md#2026-11-25--계획-b-명령-사전)

1. ES3에서 동작하는 카탈로그와 `search(query)`·`run(alias)`를 설계한다. 각 항목에 안정적인 별칭, 표시명, 실행 백엔드·ID, 지원 AE 빌드·UI 언어, 선택 상태 등 전제조건과 실행 검증 증거를 남긴다.
2. 확인 가능한 명령부터 `app.executeCommand(id)`로 검증한다. 해당 경로가 부족할 때 공개 AEGP Command API를 후보로 검토한다. `findMenuCommandId`를 쓰는 경우 지원 언어에서 확인하고, 이름이나 ID를 미검증 환경으로 일반화하지 않는다.
3. 먼저 소수 명령으로 검색·실행·거부 경로를 검증하고, 실제 도구 작업에 걸쳐 실행 경로를 검증할 수 있는 명령을 폭넓게 등록한다. 릴리스의 카탈로그 범위는 검증된 목록과 사용 사례로 명시한다.

첫 릴리스의 범용 목록과 결과 스키마를 확정했다. 이름 검색과 별칭 실행, 알 수 없는 별칭과 전제조건 실패를 실제 AE에서 확인했다. 미지원 빌드·언어와 전달 예외는 자동 검사로 재현했다. `run()`은 `status: "dispatched"`를 반환하며 호출 후 상태로 작업 성공을 확인한다. 빈 프로젝트의 비활성 Split Layer와 Composition Settings 모달의 반환값 및 실제 상태를 따로 관찰했다. [기획서 §5.1–5.2](notion/AExtendScript.md#51-두-경로를-구분한다)

## C. 기능별 AEGP API 첫 묶음

**2026-11-25 완료.** 작업 대상을 되찾는 도구 패널과 레이어 검사 도구를 사용 사례로 삼았다. `app.project.activeItem`은 현재 선택을 제공한다. 최근 컴포지션에 별도 AEGP 조회를 쓰고, 반환된 ID를 기존 JSX `Project.itemByID()`로 해석한다. 타임라인의 Layer Name/Source Name 및 Mode 표시 상태는 AEGP로 조회·설정한다. [기획서 §5.3](notion/AExtendScript.md#53-aegp에는-있고-jsx에는-없는-기능의-추가) · [컴포지션 API](comp-api.md)

`appx.comp`의 다섯 함수가 기존 단일 `.aex` 브리지와 오류 객체 생성 경로를 공유한다. 최신 컴포지션은 `CompItem` 또는 `null`, 표시 API는 불리언을 반환한다. 기능 탐색에는 `appx.version`과 메서드 존재 여부를 사용한다. AE `26.5x89` 영문 UI의 실제 화면에서 닫힌 타임라인 열기, 두 열의 표시 전환, 프로젝트 패널 포커스에서의 최근 컴포지션 조회, Undo/Redo와 표시 상태를 확인했다. [실제 AE 검증](validation.md#2026-11-25--계획-c-컴포지션-api)

## D. Custom Value 읽기 기반과 코덱 등록

**2026-11-26 읽기 단계 완료.** 0.5.0의 `appx.effectManager.inspect`가 JSX `Property`를 정확한 효과 인스턴스와 파라미터 스트림으로 연결한다. 세 효과 모두 `CUSTOM_VALUE`와 `AEGP_StreamType_ARB` 및 `PF_Param_ARBITRARY_DATA`를 확인했다. `AEGP_GetNewStreamValue`가 준 라이브 `arbH`의 크기와 원본 복사본을 반환하며, 레지스트리는 기준 빌드에서 확인한 라이브 형식을 표시한다. [Inspector 계약](custom-value-inspector.md) · [실제 AE 검증](validation.md#2026-11-26--계획-d-custom-value-inspector)

기본값, UI와 표준 JSX 파라미터로 변경한 값, 0초·1초 키프레임, 저장 후 재열기 샘플을 수집했다. 파일의 `aRbp`와 라이브 `arbH`는 별도 표현으로 기록했다. 사용자 첨부에서 회수한 Curves PoC의 Python과 C++ 코덱으로 실제 AE 포인트 모드 샘플 6개의 무수정 왕복과 LUT 재생성 일치를 확인했다. E의 쓰기 허용 조건은 각 효과의 검증된 빌드·표현에서 읽기, 변경 없는 왕복과 실제 쓰기 검증을 차례로 통과하는 것이다. [PoC 재실행 결과](validation.md#2026-11-26--curves-poc-회수-및-재실행) · [기획서 §6.3, §6.5](notion/AExtendScript.md#63-공통-브리지와-효과별-코덱의-역할)

## E. 3종 코덱과 키프레임 편집

**2026-11-26 Curves 완료.** `appx.effectManager.curves`로 포인트 모드의 정적 값 조회·쓰기, 지정 시각 키 생성, 저장된 키 조회·수정을 구현했다. AE에서 제어점과 픽셀, UI에 표시된 키, Undo/Redo, 재열기 및 Pencil 쓰기 거부를 확인했다. [Curves API](curves-api.md) · [실제 AE 검증](validation.md#2026-11-26--계획-e-curves)

**2026-11-28 Levels 완료.** `appx.effectManager.levels`의 정적 값 조회·쓰기, 지정 시각 키 생성, 저장된 키 조회·수정에서 값과 렌더를 확인했다. 정적 및 키프레임 AEP를 각각 저장하고 다시 열어 ARB와 렌더의 동일성을 검증했다. [Levels API](levels-api.md) · [실제 AE 검증](validation.md#2026-11-28--계획-e2-levels)

**2026-11-28 Hue/Saturation 완료.** `appx.effectManager.hueSaturation`에서 Master와 여섯 색상 범위의 정적·키프레임 편집 및 순환 경계 입력을 제공한다. 실제 AE에서 렌더, Undo/Redo, Colorize 설정 보존, 정적 및 키프레임 저장·재열기를 확인했다. [Hue/Saturation API](hue-saturation-api.md) · [실제 AE 검증](validation.md#2026-11-28--계획-e3-huesaturation)

| 단계 | 검증 범위 |
| --- | --- |
| E1 Curves | 완료. `ADBE CurvesCustom-0001`의 1,644바이트 라이브 포인트 형식에서 대상 채널 제어점과 LUT를 함께 편집하고 미해석 필드를 보존한다. Pencil 모드 쓰기를 거부한다. |
| E2 Levels | 완료. `ADBE Easy Levels2-0002`의 108바이트 라이브 설정에서 대상 채널과 필드만 갱신한다. 검정 0·기준 흰색 1, Gamma 0–5를 사용한다. AE가 `sdat` 히스토그램 캐시를 관리한다. |
| E3 Hue/Saturation | 완료. `ADBE HUE SATURATION-0003`의 180바이트 라이브 형식에서 Master와 여섯 범위에 H/S/L을 쓰고 개별 범위의 순환 경계를 편집한다. Colorize는 기존 JSX 경로를 사용한다. |
| E4 세 효과의 키프레임 | 기준 환경에서 완료. 세 효과에서 `AEGP_StartAddKeyframes`부터 `AEGP_EndAddKeyframes`까지 묶어 새 키를 추가하고, `AEGP_GetNewKeyframeValue`와 `AEGP_SetKeyframeValue`로 저장된 키를 읽고 편집한다. 겹치는 시각은 거부하며 키 사이 삽입 시 앞선 저장 키를 기준으로 삼는다. |

각 효과의 관문은 **실제 AE Read → 무수정 코덱 왕복 → Static Write → 키 생성·기존 키 값 조회·수정**이다. 정적 편집은 키나 표현식을 지우지 않으며 지원하지 않는 상태는 거부한다. 복사한 시험 프로젝트에서 재조회, UI, 렌더, 대상 외 키 보존, Undo/Redo, 저장·재열기, 반복 호출과 지연 충돌을 검증한다. 잘못된 버전·형식·입력·수명의 경우 프로젝트 상태가 보존되는지 확인한다. 세 효과 모두 통과해야 3종 지원을 완료로 표시한다. 실패 항목은 재현 조건을 남기고, 릴리스 범위를 조정할 때 별도로 결정한다. [기획서 §6.2–6.5](notion/AExtendScript.md#62-1차-코덱-3종의-구조와-구현-경계)

## F. 첫 공개 릴리스

**2026-11-28 0.8.0 공개 릴리스 패키지 완성.** Windows x64 설치 ZIP, MIT 소스 ZIP, SHA-256 목록을 생성했다. [패키지 검증](validation.md#2026-11-28--계획-f-첫-공개-릴리스) · [사용자 안내](release/ko/README.md)

- [x] 기준 환경에서 기존 캡처 호환과 한글 폴더·파일명으로 `.aex` 단일 파일 자동 초기화를 검증했다.
- [x] 명령 22개와 컴포지션 메서드 5개, 세 효과의 Inspector·정적 쓰기·키 생성·수정·Undo/Redo·재열기를 실제 AE에서 검증했다.
- [x] 지원표와 API 시그니처·실패 동작, 설치법을 정리하고 공개 문서의 ES3 코드 세 블록을 실제 AE에서 실행했다.
- [x] 자체 코드에 MIT를 적용했다. 공개 묶음은 자체 배포 바이너리·문서와 재빌드 가능한 소스·테스트를 포함한다. [라이선스 및 기술 출처](release/ko/THIRD-PARTY.md)
- [x] 바이너리와 두 ZIP의 SHA-256, AE·SDK·OS·UI 언어·아키텍처·효과 식별자·검증 입력과 결과를 기록했다.

A–D에서 확정한 브리지와 실제 AE 읽기 데이터를 E의 코덱 검증에 사용한다. 다른 OS·AE 버전·언어·아키텍처와 추가 효과의 지원 범위는 실제 검증 결과에 따라 넓힌다. [기획서 §8–9](notion/AExtendScript.md#8-개발-순서와-단계별-완료-기준)
