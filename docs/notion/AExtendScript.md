# AExtendScript

<!-- Notion 원문 스냅샷. 마지막 편집 시각 2026-11-24T10:26:10.561Z. -->

[Notion 원본](https://app.notion.com/p/pindang2-scripts/AExtendScript-414d69860bfe80d1a297f9d85f9f052d?source=copy_link)

AExtendScript는 After Effects의 ExtendScript에서 접근하기 어렵거나 불가능한 기능을 네이티브 API로 연결하기 위한 <b>AEGP 기반 확장 프로젝트</b>다. 기존 JSX 스크립트의 한계를 보완하는 것이 목적이며, 독립적인 스크립팅 엔진을 새로 만드는 프로젝트는 아니다.

<b>프로젝트 성격:</b> AEGP(C/C++) + ExtendScript/ExternalObject 기반. <b>CEP 패널 프로젝트가 아니며, CEP→UXP 전환 대상도 아니다.</b> 실제 바이너리 구성 및 로딩 방식은 구현 코드와 대조하여 확정한다.

<b>문서 상태: 첫 릴리스 범위 확정.</b> 먼저 본인의 여러 도구에서 재사용할 공통 API를 만들고, 자체 코드는 MIT 라이선스로 공개하며 API 문서도 함께 공개한다. <b>캡처는 구현 및 실제 Extension 활용 완료</b> 상태를 유지한다. 새 개발 범위는 검증 가능한 명령의 범용 사전, 선별한 AEGP 기능의 JSX 노출, Curves·Levels·Hue/Saturation 3종의 정적 값 및 키프레임 편집이다. <b>eventManager는 전체 보류</b>한다. 확정된 완료 기준과 실제 구현·검증 상태는 구분한다.

## 1. 목표와 범위

<b>주 사용자와 목적:</b> After Effects용 도구를 만드는 개발자 본인이 여러 도구에서 재사용할 공통 라이브러리. 이후 다른 개발자도 사용할 수 있도록 설치 방법·지원 환경·API 문서·예제를 함께 공개한다.

1. <b>프레임 캡처:</b> 현재 컴포지션의 PNG/Base64 또는 PNG 파일 획득 기능은 이미 구현했고 실제 Extension에서 활용했다. 재개발이 아니라 현행 동작의 명세 보강과 회귀 테스트가 남은 일이다.
2. <b>이름 기반 명령:</b> 첫 릴리스에 실행 경로를 확인할 수 있는 명령을 폭넓게 등록한 범용 사전을 제공한다. 공개 API 또는 검증된 명령 ID를 사용하는 명령을 이름으로 검색·실행할 수 있게 하며, 모든 메뉴 동작을 지원한다고 약속하지 않는다.
3. <b>네이티브 API 확장:</b> 공개 AEGP SDK에 있고 ExtendScript에는 직접 노출되지 않은 기능 중 실제 도구에 필요한 것을 후보 검토 후 선정한다. 기존 JSX API로 되는 기능은 재사용한다.
4. <b>1차 Custom Value 지원:</b> Curves·Levels·Hue/Saturation 세 효과 모두 정적 값 읽기·쓰기, 지정 시각에 키프레임 생성, 기존 키 값 조회·수정을 지원해야 한다. 정적 값 검증은 중간 단계이며, 세 효과가 각각 실제 AE에서 완료 기준을 통과해야 한다.
5. <b>효과 확장:</b> 다른 효과는 데이터 구조를 분석하고 코덱과 호스트 검증을 마친 뒤 하나씩 추가한다. 임의의 CUSTOM\_VALUE 전체를 한 번에 지원하지 않는다.

<b>이번 범위 밖:</b> eventManager 전체(조사·실험·API 설계·구현 포함), CEP UI 개발, ExtendScript 문법/파서 교체, 실행 API가 없는 AE 내부 기능에 대한 무조건적 접근, 임의 Raw 바이트 쓰기, 범용 AEP 파일 편집기.

## 2. 현재 개발 상태

| 기능 | 상태 | 이번 계획에서 할 일 |
| --- | --- | --- |
| <code>appx.getCurrentCompView(full)</code> | <b>구현 완료·실제 Extension 활용 성공</b> | 현행 시그니처·출력·실패 조건·검증한 환경을 명세로 확정 |
| <code>appx.storeCurrentCompView(path, full)</code> | <b>구현 완료·실제 활용 기능군</b> | PNG 저장의 경로·덮어쓰기·반환값 등 기존 계약 확인 및 보강 |
| <code>appx.appCommand</code> | <b>개발 예정</b> | 검증 가능한 명령을 폭넓게 등록한 범용 사전과 이름 기반 검색·실행 |
| AEGP 전용 기능의 JSX API | <b>개발 예정·지원 목록 미정</b> | 후보 검토 후 실제 도구에 필요한 기능부터 추가 |
| <code>effectManager</code> | <b>3종 ARB 지원 범위 확정·실제 AE Write 미검증</b> | Curves·Levels·Hue/Saturation의 정적 편집과 키 생성·기존 키 값 조회·수정. 독립 Curves PoC와 실제 AE 검증은 구분 |
| <code>eventManager</code> | <b>전체 보류</b> | 현행 개발 순서·실험·지원 API에서 제외 |

<b>상태 해석:</b> 캡처 완료와 실제 Extension 활용은 사용자 확인 사실이다. 아래의 ‘확인 필요’는 기능이 존재하는지 다시 증명하라는 뜻이 아니라, 아직 문서에 기록되지 않은 세부 동작과 호환 범위를 확정한다는 뜻이다. 새 기능의 API 예시는 설계안이며 구현 완료를 뜻하지 않는다. 이 문서 정리 과정에서 소스 빌드나 실제 AE 실행을 대신 수행한 것은 아니다.

## 3. 아키텍처 및 공통 API 규약

### 3.1 역할 분리 (제안)

```txt
JSX 스크립트 / 기존 Extension의 JSX 호출부
  └─ appx (캡처 / appCommand / 기능별 네이티브 API / effectManager)
       └─ ExtendScript ExternalObject 어댑터
            └─ AEGP 네이티브 코어 및 Adobe SDK
                 └─ Codec Registry + Curves / Levels / Hue-Saturation 코덱
```

- <b>JS 공개 API:</b> 사용하기 쉬운 함수, 결과 객체 변환, 검색, 호환성 확인, 일관된 오류 처리. ES3 호환성을 고려한다.
- <b>ExternalObject:</b> JSX와 네이티브 라이브러리의 경계. 기본형/문자열 전송, 오류 전달, 초기화·해제 처리.
- <b>AEGP 코어:</b> AE SDK 호출, 렌더링·뷰 상태 조회, 스트림/핸들 수명, 스레드·Undo 규칙 처리.
- <b>코덱:</b> 효과별 바이너리 형식의 의미 분석·검증·직렬화. 1차 3종은 같은 브리지와 레지스트리를 공유하되, 각 효과의 형식·지원 빌드·Write 허용 여부는 독립 관리한다. 코어와 분리해 독립 테스트한다.
- <b>미결정:</b> AEGP와 ExternalObject가 한 바이너리인지 별도 파일인지, 초기화 순서와 suite 포인터의 안전한 공유 방식. <b>이미 동작하는 캡처 기능의 실제 로딩·호출 구조를 먼저 기록하고 재사용</b>한다. 새 기능을 위해 기존 Extension 연동을 불필요하게 교체하지 않는다.

ExternalObject 네이티브 함수의 직접 반환값은 임의의 JS 객체가 아니라 기본형 또는 문자열/Script 등으로 제한된다. 따라서 <code>{success, path, err}</code> 같은 객체는 필요한 경우 JS 래퍼가 직렬화된 문자열을 복원해 제공한다. 문자열은 UTF-8 및 <code>ESFreeMem</code> 등 ExternalObject의 메모리 소유권 규칙을 준수한다. 직렬화 형식 및 JSON 파서 의존성은 ES3 환경에서 검증한다.

### 3.2 공개 API 계약과 설계 원칙

- <b>기존 캡처 호환성:</b> <code>getCurrentCompView</code>/<code>storeCurrentCompView</code>는 재개발하지 않는다. 실제 호출 방식·기본값·반환값·실패 동작을 기록하고 기존 호출과의 호환성을 유지한다. 새 API의 오류 규약은 기존 캡처에 소급 적용하지 않는다.
- <b>새 API의 반환과 실패:</b> 성공 시 정상 값을 직접 반환하고 실패 시 예외를 던진다. 예외의 코드·필드 구조는 구현과 함께 구체화한다.
- <b>기능 탐색:</b> <code>appx.version</code>, <code>appx.capabilities()</code> 등 버전/기능 확인 수단을 검토한다. 미지원 기능은 명시적으로 거부하며 조용히 다른 동작으로 대체하지 않는다.
- <b>최초 검증 환경:</b> Windows 11 25H2 · After Effects 2026 영문 UI · Intel Core i7-14700K. CPU 모델은 기준 테스트 장비이며 최소 요구 사양이 아니다. 기능별로 실제 AE 빌드·SDK 버전·아키텍처·효과 빌드와 테스트 결과를 기록한다. 다른 OS·AE 버전·언어·아키텍처는 검증 후 지원 범위를 확대한다.
- <b>리소스/스레드:</b> AEGP SDK 작업은 명시적으로 안전하다고 확인된 경로를 제외하고 메인 스레드 제약을 따른다. 네이티브 핸들·문자열 메모리와 실패 경로의 해제를 점검한다.
- <b>결과 보존:</b> 렌더/저장/변경 기능은 프로젝트 상태, Undo/Redo, 예외 처리와 충돌 가능성을 테스트한다. 장시간 실행이나 대용량 Base64 전송의 비용을 기록한다.

오류 코드 예시(미확정): <code>NO_ACTIVE_COMP</code>, <code>FRAME_NOT_AVAILABLE</code>, <code>INVALID_PATH</code>, <code>BRIDGE_UNAVAILABLE</code>, <code>UNSUPPORTED_VERSION</code>, <code>UNSUPPORTED_WRITE</code>, <code>INVALID_RAW_DATA</code>. 실제 명칭과 반환 형식은 구현 시 확정한다.

### 3.3 로딩·배포·수명 주기 확인 항목

- [ ] <code>appx</code> 생성 경로(Startup JSX, <code>ExternalObject</code> 생성, JS 래퍼 로드)를 기록한다.
- [ ] 네이티브 모듈 파일명·설치 위치·로드 실패 메시지·지원 버전 확인 방식을 기록한다.
- [ ] 초기화/종료 순서, 중복 로드, 스크립트 재실행, AE 재시작, 다중 AE 인스턴스 동작을 검증한다.
- [ ] Windows 경로·비ASCII 파일명 및 장래 macOS 경로/코드 서명 조건을 기록한다.
- [ ] 개발용 로그, 사용자용 오류, 재현용 호스트 빌드 정보를 구분한다.

## 4. 프레임 캡처 API — 구현 완료 기능의 명세 보강

<b>완료 범위:</b> PNG/Base64 캡처 기능은 구현했고 실제 Extension에서 활용하는 데 성공했다. 아래는 재개발 요구사항이 아니라 기존 문서의 주장과 실제 동작을 맞추기 위한 명세 체크리스트다. 이미 사용하는 호출 방식은 보존한다.

### 4.1 <code>appx.getCurrentCompView(full:boolean = false)</code>

<b>기존 문서가 주장하는 계약 — 현행 구현과 대조해 확정</b>

- <code>full</code> 생략 또는 <code>false</code>: 활성 Composition View에서 이미 렌더된 프레임이 있으면 가져온다.
- <code>full === true</code>: 해당 시점 프레임을 풀사이즈로 렌더링해 가져온다(시간 소요 가능).
- 반환: <code>data:</code> 접두어를 제외한 PNG 이미지의 순수 Base64 문자열.

<b>실제 구현과 대조할 계약</b>

| 항목 | 확인할 내용 |
| --- | --- |
| 대상 | 활성 뷰어가 Composition / Layer / Footage일 때, 활성 컴포지션 없음 |
| 캐시 | 프레임이 캐시되지 않았을 때 오류·빈 결과·자동 렌더 중 실제 동작 |
| 화질 | <code>full:false</code>의 뷰어 Resolution(Half 등)·줌 영향, <code>full:true</code>의 픽셀 크기와 렌더 품질 |
| 출력 | 8/16/32bpc → PNG 변환, 컬러 관리, 알파 보존 여부 및 straight/premultiplied 처리 |
| 화면 상태 | PAR(픽셀 종횡비), Active Camera/Custom View, 가이드·마스크 등 UI 오버레이 포함 여부 |
| 성능 | 4K 이상 Base64 크기, 호출 시간, 메모리와 JSX 문자열 처리 한계 |

<b>운용 가이드(제안):</b> 작은 결과를 스크립트에서 즉시 사용하려면 <code>get</code>, 고해상도/대용량 이미지를 전달하거나 저장하려면 <code>store</code>를 우선 고려한다. 실패 형태는 새로 정하기 전에 현행 구현을 확인해 기록한다.

### 4.2 <code>appx.storeCurrentCompView(path:string, full:boolean = false)</code>

<b>기존 기획의 의도:</b> 4.1과 동일한 프레임을 PNG로 저장한다. <code>path</code>에 파일명이 있으면 그대로 사용하고, 폴더만 지정하면 컴포지션 이름과 타임코드를 조합한다. 반환 형식 계획은 <code>{success:boolean, path:string, err:string}</code>이다. 알파 채널은 가능하면 보존한다.

<b>정의/검증이 필요한 파일 규칙</b>

- <code>path</code>가 디렉터리인지 파일인지 판정하는 규칙: 실제 디렉터리 존재 여부, 구분자, 확장자와의 충돌.
- 파일명에 사용할 컴포지션 이름 및 타임코드의 금지 문자 치환(Windows의 콜론·슬래시·물음표 등. 세미콜론은 허용됨), 중복 이름 처리. 프레임 번호 기반 파일명은 <b>대안</b>이지 기존 규칙의 확정 변경이 아니다.
- <code>.png</code> 자동 추가, 기존 파일 덮어쓰기/실패 정책, 상위 폴더 자동 생성 여부, 상대 경로 기준.
- 한국어·일본어·유니코드 경로, 매우 긴 경로, 파일 쓰기 권한, 용량 부족 시 오류.
- 저장 완료 후 반환하는 경로의 절대/상대 여부, PNG의 알파·색상 변환 방식.

<b>주의:</b> 이 페이지는 현재 구현을 재검증한 테스트 보고서가 아니다. 위 내용은 기존 기획과 점검 항목의 구분이며, 현행 동작과 다른 설계 변경은 적용 전 결정한다.

## 5. 이름 기반 명령과 AEGP 전용 API

### 5.1 두 경로를 구분한다

- <b>명령 실행:</b> 명령 ID로 실행하는 동작은 <code>appx.appCommand</code>로 검색·실행한다. 기본 경로는 JSX의 <code>app.executeCommand(id)</code>이고, 필요한 경우 공개 AEGP Command API를 검토한다.
- <b>값 조회·설정:</b> 인수와 반환값이 있는 AEGP 기능은 <code>appx.comp.*</code> 같은 기능별 API로 노출한다. 모든 기능을 명령 ID 실행으로 억지로 바꾸지 않는다.
- <b>지원하지 않는 것:</b> 공개 API나 검증된 실행 경로가 없는 기능을 UI 자동 조작으로 몰래 대체하지 않는다. AEGP도 AE 내부 기능 전체를 공개하는 상위 집합은 아니다.[\[1\]](https://ae-plugins.docsforadobe.dev/intro/other-integration-possibilities/)

### 5.2 <code>appx.appCommand</code> 범용 명령 사전과 검색·실행 API (미구현 설계안)

```javascript
// 등록된 명령 사전에서만 검색한다.
var matches = appx.appCommand.search("purge");
// 결과 형식 제안: [{ path, name, id, available }]

// 라이브러리가 정의하고 해당 환경에서 검증한 별칭으로 실행한다.
appx.appCommand.run("edit.purge.allMemory");
```

위 경로는 <b>별칭 예시</b>이지 검증된 명령 매핑이 아니다. 실행 API·ID·지원 환경이 확인되기 전에는 실제 사전에 등록하지 않는다. <code>search</code>는 AE의 모든 내부 기능을 자동 발견하는 함수가 아니며, 결과가 여러 개면 호출자가 선택한다.

<b>등록·실행 규칙</b>

1. 각 항목에 별칭, 표시 이름, 실행 백엔드, ID, 검증한 AE 빌드·언어, 선택 상태 등의 전제조건을 기록한다.
2. <code>findMenuCommandId</code>는 언어에 민감하고, 명령 ID는 버전 간 불변이 아니다. 지원한 환경에서 확인한 매핑을 사용하며, 알 수 없는 버전·언어는 명시적으로 미지원 처리한다.[\[2\]](https://ae-scripting.docsforadobe.dev/general/application/)[\[3\]](https://ae-plugins.docsforadobe.dev/aegps/aegp-suites/)
3. API 호출 성공, 메뉴 비활성 상태, 모달 창 표시, 실제 작업 성공을 구분한다. 실행 함수의 반환만으로 작업 완료를 보장하지 않는다. 임의의 메뉴 명령에 구조화된 인수·결과를 전달할 수 있다고 약속하지 않는다.
4. 소수 명령으로 <code>search</code>/<code>run</code>을 먼저 검증할 수 있지만, 샘플 사전은 첫 릴리스 완료 기준이 아니다. 최초 검증 환경에서 실행 경로를 확인한 명령을 폭넓게 등록한다. 중첩 함수 트리, 별칭 확장, <code>$list()</code>는 필수 조건이 아니다. ES3에서는 Proxy에 의존하지 않는다.

### 5.3 AEGP에는 있고 JSX에는 없는 기능의 추가

<b>추가 원칙:</b> ‘SDK에 있다’만으로 전부 구현하지 않는다. <b>직접 대응하는 JSX API 없음 → 실제 도구에서 필요 → 지원 SDK와 호출 컨텍스트 확보 → 자원/Undo/UI 부작용 확인 → 실제 AE 테스트</b> 순으로 지원 여부를 결정한다.

| 우선 검토 후보 | 공개 AEGP 경로 | 명세에 반드시 적을 점 |
| --- | --- | --- |
| 가장 최근 사용한 컴포지션 조회 | <code>AEGP_GetMostRecentlyUsedComp</code> | 활성 Project Item과 의미가 다름. JSX의 컴포지션 참조로 안전하게 연결하는 방법과 대상 없음 처리 |
| 타임라인의 레이어명/소스명 표시 조회·변경 | <code>AEGP_Get/SetShowLayerNameOrSourceName</code> | 조회도 컴포지션을 여는 부작용이 있으므로 순수 조회로 설명하면 안 됨 |
| 타임라인의 블렌드 모드 열 표시 조회·변경 | <code>AEGP_Get/SetShowBlendModes</code> | 컴포지션을 여는 부작용과 실제 UI 변경 범위 확인 |

이 표는 검토 출발점이다. 실제 도구에서 필요한 기능을 후보 검토 후 선정하며, 표에 나열된 기능을 모두 지원한다고 약속하지 않는다. 해당 함수와 UI 부작용은 AEGP Suite 문서를 근거로 하며, 실제 구현에는 사용하는 SDK 헤더의 정확한 버전과 시그니처를 대조한다.[\[3\]](https://ae-plugins.docsforadobe.dev/aegps/aegp-suites/)

```javascript
// 기능별 네임스페이스 예시 — 모두 아직 미구현이다.
var comp = appx.comp.getMostRecentlyUsed(); // CompItem 또는 null 제안
if (comp) {
    var shown = appx.comp.getShowBlendModes(comp);
    appx.comp.setShowBlendModes(comp, true);
}
```

공개 이름·반환 형식은 첫 구현과 함께 확정한다. 서로 다른 함수의 유사한 이름을 자동 노출하는 방식보다, JSX에서 안정적으로 사용할 작은 래퍼를 만든다.

## 6. effectManager — 3종 ARB 직접 지원

<b>첫 릴리스 완료 기준:</b> Curves·Levels·Hue/Saturation 세 효과 모두 정적 값 읽기·쓰기, 지정 시각의 키프레임 생성, 기존 키 값 조회·수정을 지원한다. 데이터 구조 분석과 정적 쓰기 검증은 중간 단계다. 파일 형식에 대한 근거, 실제 AE 읽기, 정적 쓰기, 키프레임 편집은 각각 검증하며 통과 전에는 완료로 표시하지 않는다.

이전 기술 평가서는 Curves 독립 코덱 PoC와 브리지 위험을 정리한 자료다. 당시의 Curves 단독 연구 범위보다 <b>현재 계획의 1차 지원 범위가 3종으로 넓어졌다.</b>

<page url="https://app.notion.com/p/415d69860bfe80158506daa4e8303b4d">
Custom Value를 읽고 쓸 수 있도록 하는 방법에 대한 기술 평가서
</page>

### 6.1 첨부 분석서와 py-aep 원문의 사용 범위

첨부 <code>py-aep-custom-value-diag.md</code>는 다른 에이전트의 2차 분석 자료이며, 그중 3종 ARB 구조를 py-aep 개발자의 공개 문서와 대조했다. py-aep는 AEP 파일 분석 프로젝트이고 해당 형식 설명은 <b>Adobe의 공식 ARB 메모리 명세가 아니라 역공학 결과</b>다. Curves API도 읽기 전용이라고 명시한다. 따라서 이 자료를 ‘3종의 라이브 Write 코드가 이미 있다’는 근거로 쓰지 않는다.[\[4\]](https://forticheprod.github.io/py-aep/file_format/#arbp)[\[5\]](https://forticheprod.github.io/py-aep/api/properties/curves/)

<b>가장 중요한 구분:</b> AEP의 <code>aRbp</code>는 파일에 저장된 데이터이고, 실행 중의 <code>arbH</code>는 효과가 관리하는 라이브 값이다. 아래 크기와 배치는 <b>AEP 직렬화 형식의 참조값</b>이지, 실제 AE 핸들의 메모리 크기·구조가 같다는 보증이 아니다. ARB의 복사·해제·Flatten/Unflatten 책임을 고려해 실제 대상을 대조한다. 파일 바이트를 핸들에 그대로 덮어쓰는 구현으로 출발하지 않는다.[\[6\]](https://ae-plugins.docsforadobe.dev/effect-details/arbitrary-data-parameters/)

### 6.2 1차 코덱 3종의 구조와 구현 경계

아래 배치는 py-aep의 AEP 형식 문서 기준이다. 해당 <code>aRbp</code> 구조의 다중 바이트 수는 big-endian으로 해석하고, 별도 <code>sdat</code>는 독립 형식으로 취급한다.[\[4\]](https://forticheprod.github.io/py-aep/file_format/#arbp)

| 대상 / Property Match Name | 알려진 AEP 저장 구조 | 직접 지원할 의미 값과 주의점 |
| --- | --- | --- |
| Curves / <code>ADBE CurvesCustom-0001</code> | <b>1,644바이트</b>. 4바이트 헤더 + RGB·R·G·B·A 5채널의 256바이트 LUT + 채널당 72바이트 제어점 레코드 | 채널별 곡선·제어점과 LUT. 레코드당 최대 16개 점, 점 수, 미해석 필드가 있음. 제어점과 LUT를 함께 일관되게 갱신할 방법을 검증하며, UI 모드와 미해석 필드를 임의로 초기화하지 않음 |
| Levels / <code>ADBE Easy Levels2-0002</code> | <b>108바이트</b>. 8바이트 헤더 + RGB·R·G·B·A 5채널 × 5개의 float32 | 각 채널의 Input Black / Input White / Gamma / Output Black / Output White. UI 이름이 Histogram이어도 실제 레벨 설정을 담는 ARB임. 헤더의 의미와 유효 범위는 실제 샘플로 검증 |
| Hue/Saturation / <code>ADBE HUE SATURATION-0003</code> | <b>180바이트</b>. signed int32 45개: Master H/S/L + 6개 색상 범위 × 7개 값 | Master 및 Reds·Yellows·Greens·Cyans·Blues·Magentas의 H/S/L과 각 범위의 4개 색상 경계점. 360°를 가로지르는 구간을 단순 정렬하지 않음 |

<b>효과별 추가 주의</b>

- <b>Curves:</b> 기존 독립 코덱 PoC의 소스·테스트를 확보해 재사용 가능성을 확인한다. 점을 바꾸는 것과 AE가 동일한 LUT·렌더 결과를 만드는 것은 별도 검증이다. 펜슬 곡선 등 읽은 상태를 재현하지 못하는 경우에는 쓰기를 거부하고 지원 범위를 명시한다.
- <b>Levels:</b> 모든 float를 일괄적으로 0–1로 제한하지 않는다. 특히 Gamma는 별도의 의미와 허용 범위를 확인한다. 별도 <code>sdat</code>의 <b>8,208바이트 히스토그램/표시 데이터</b>를 108바이트 설정 ARB와 혼동하거나 캐시를 직접 편집하지 않는다.[\[7\]](https://forticheprod.github.io/py-aep/file_format/#sdat)
- <b>Hue/Saturation:</b> Hue는 도 단위 및 순환 구간을 고려하고, Saturation/Lightness의 범위는 UI와 샘플을 대조한다. Colorize 등 다른 파라미터까지 이 180바이트에 포함된다고 가정하지 않는다. 일반 숫자·체크박스 파라미터는 기존 JSX 경로를 재사용한다.
- 위 크기 하나만으로 코덱을 고르지 않는다. Effect/Property Match Name, 헤더·시그니처, 지원 빌드, 실제 데이터 표현을 함께 검사한다. py-aep가 읽은 AE 버전 범위를 그대로 이 플러그인의 지원 범위로 가져오지 않는다.

### 6.3 공통 브리지와 효과별 코덱의 역할

1. <b>Inspector:</b> 선택 효과의 스트림 타입, 식별자, 크기, 시간, 읽기 가능한 Raw와 버전 정보를 진단한다. <code>CUSTOM_VALUE</code>가 항상 동일한 ARB 레이아웃이라는 전제를 두지 않는다.
2. <b>Core Bridge:</b> JSX Property를 실제 AEGP 스트림으로 연결하고, 시간 변환·메인 스레드·StreamValue/Handle 소유권·Undo를 처리한다. 단순형 전용 편의 조회 함수가 아니라 복합 스트림을 다룰 수 있는 SDK 경로를 사용한다.[\[3\]](https://ae-plugins.docsforadobe.dev/aegps/aegp-suites/)
3. <b>Codec Registry:</b> 3종 코덱 중 일치하는 것을 선택하며, 읽기·디코딩·정적 쓰기·키 생성·기존 키 값 조회 및 수정의 지원 상태를 개별 기록한다.
4. <b>Codec:</b> 해당 효과의 의미 객체와 검증된 데이터 표현을 변환한다. 새 값을 쓰기 직전에 원본을 다시 확보하고, 알려진 필드만 갱신하면서 미해석 부분을 보존한다. 라이브 할당이 필요한 구조라면 바이트 덤프가 아니라 그에 맞는 수명 관리부터 해결한다.
5. <b>JS 래퍼:</b> 사용자는 오프셋과 핸들 대신 채널·제어점·Gamma·Hue 같은 의미 값을 다룬다. Raw 패킷을 노출할 때는 라이브/파일/Flatten 등 표현 종류를 구분하며, 진단용 조회를 범용 복원 형식으로 약속하지 않는다.

AEP 샘플은 분석·테스트용 fixture로 활용한다. 실행 중인 AE를 제어하기 위해 AEP 전체 파서나 파일 재저장 파이프라인을 새로 만드는 것은 현재 목표가 아니다.

### 6.4 완성 시 사용할 문법의 제안

<b>아래는 미구현 API 설계안이다.</b> <code>curvesProperty</code>, <code>levelsProperty</code>, <code>hueSatProperty</code>는 각각 위 표의 ARB Property를 가리킨다고 가정한다. 예제는 키프레임과 표현식이 없는 값의 편집이며, 읽기 시각은 컴포지션 기준 초로 제안한다.

```javascript
var em = appx.effectManager;
var t = app.project.activeItem.time;

// Curves: 0..255 좌표의 제어점. LUT 정합성 검증을 통과한 형식만 쓴다.
var curve = em.curves.getValue(curvesProperty, t);
curve.channels.rgb.points = [[0, 0], [128, 144], [255, 255]];
em.curves.setValue(curvesProperty, curve);

// Levels: RGB 채널의 Gamma 변경
var levels = em.levels.getValue(levelsProperty, t);
levels.channels.rgb.gamma = 1.1;
em.levels.setValue(levelsProperty, levels);

// Hue/Saturation: Master Hue를 15도로 설정
var hueSat = em.hueSaturation.getValue(hueSatProperty, t);
hueSat.master.hue = 15;
em.hueSaturation.setValue(hueSatProperty, hueSat);
```

- <b>조회:</b> 요청한 시각의 지원 값을 의미 객체로 반환한다. 지원하지 않는 형식은 명시적 오류로 돌려준다. 채널 이름·단위·전/후 표현식 값의 의미는 구현 시 고정하고 예제로 문서화한다.
- <b>정적 설정:</b> 첫 Write 검증은 세 효과 모두 정적 값부터 진행한다. 위 예제의 <code>setValue</code>로 키프레임이나 표현식이 있는 스트림을 평탄화하거나 기존 키를 삭제하지 않는다. 검증되지 않은 편집 상태는 명시적으로 거부한다.
- <b>키프레임 편집:</b> 지정한 시각에 새 키를 생성하고 기존 키에 저장된 값을 조회·수정한다. 시각에 따라 평가된 값의 조회와 기존 키 값 조회를 구분한다. 키프레임 경로를 정적 설정과 별도로 검증하고, 공개 함수명·시간 기준·기존 키와 시각이 겹칠 때의 동작은 구현과 함께 명세한다.[\[3\]](https://ae-plugins.docsforadobe.dev/aegps/aegp-suites/)
- <b>진단 API 후보:</b> <code>inspectProperty(property, time)</code>, <code>getRawPropertyValue(property, time)</code>, <code>getCodecs(effectMatchName, propertyMatchName)</code>. 범용 <code>setRawPropertyValue</code>는 공개 API에 넣지 않는다.
- <b>네임스페이스:</b> 위의 <code>appx.effectManager</code>와 필드명은 제안이다. 기존 단독 <code>effectManager</code> 표기와의 정리는 실제 래퍼·예제 코드를 확인해 확정한다.

### 6.5 효과별 완료 조건과 확장 규칙

세 효과 각각 다음 관문을 통과한다. 한 효과의 성공을 다른 효과의 Write 성공으로 간주하지 않는다.

1. <b>샘플:</b> 기본값, 채널별 변경, 경계값, 저장·재열기 샘플을 수집하고 실제 스트림 타입/크기를 기록한다. Curves는 제어점·펜슬 곡선, Hue/Saturation은 색상 범위 경계, Levels는 Gamma를 별도 사례로 넣는다.
2. <b>Read:</b> 실제 AE에서 읽은 값이 UI 및 원본 프로젝트의 값과 일치한다. 파일 구조와 라이브 구조의 차이를 기록한다.
3. <b>Codec:</b> 값 수정 없는 디코드→인코드에서 보존할 원본 필드가 유지되고, 범위·개수·헤더 검증이 작동한다. 미해석 필드를 기본값으로 덮지 않는다.
4. <b>Static Write:</b> 복사한 테스트 프로젝트에서 한 의미 값만 바꿔 재조회 → 효과 UI → 렌더 → Undo/Redo → 저장·재열기를 확인한다. 지연 충돌과 반복 실행도 점검한다.
5. <b>거부 경로:</b> 잘못된 효과·형식·크기·버전·값·수명, 아직 지원하지 않는 편집 상태에서 실패를 명확히 알리고 프로젝트를 손상시키지 않는다.
6. <b>키프레임 편집:</b> 각 효과에서 지정 시각에 키를 생성하고, 기존 키 값을 조회·수정한 뒤 다시 읽어 기대값과 대조한다. 대상이 아닌 키의 시각과 값이 보존되는지, 효과 UI·렌더·Undo/Redo·저장 후 재열기에서 변경이 올바르게 반영되는지 검증한다.
7. <b>효과 확장:</b> 새로운 효과는 구조 분석 → fixture → 코덱 → 같은 호스트 검증을 반복해 등록한다. 분석 전 효과명을 먼저 ‘지원’으로 광고하지 않는다.

결과는 <b>Raw 조회 / 의미 디코딩 / 정적 쓰기 / 키 생성 / 기존 키 값 조회 / 기존 키 값 수정</b>으로 나눠 공개한다. 세 효과 모두 정적 값과 키프레임의 완료 기준을 통과해야 첫 릴리스의 3종 지원을 완료로 표시한다. 통과하지 못한 경우에는 원인과 재현 사례를 기록하고, 릴리스 범위를 바꾸려면 별도로 결정한다.

## 7. eventManager — 전체 보류

<b>현행 개발 범위에서 완전히 제외한다.</b> 이벤트 훅, 상태 폴링, 타임 인디케이터·재생 감시, JSX 콜백 전달, 이벤트 API 설계와 PoC를 진행하지 않는다. 개발 일정과 완료 조건에도 넣지 않으며, 다른 기능의 선행 의존성으로 두지 않는다.

네이티브 코드가 있다는 이유만으로 나중에 자동 활성화하는 기능도 아니다. 재개는 사용자가 명시적으로 범위를 다시 정할 때 별도로 결정한다. 아래 개발 순서의 ‘후순위 작업’이 아니라 <b>현재 계획에 포함되지 않는 항목</b>이다.

## 8. 개발 순서와 단계별 완료 기준

<b>원칙:</b> 이미 동작하는 캡처·Extension 연동은 기반으로 재사용한다. 다음 표는 작업 순서이지 날짜 약속이 아니다. eventManager는 이 순서에 포함되지 않는다.

- [x] <b>기존 성과:</b> 컴포지션 프레임의 PNG/Base64 및 PNG 저장 기능 구현, 실제 Extension 활용 성공
- [ ] <b>A — 현행 구현과 명세 고정:</b> 로딩/ABI, 실제 호출 예제, 지원한 AE·OS·아키텍처, 4장 출력·오류·경로 계약을 기록한다. 새 설계를 강요하는 대신 기존 기능의 회귀 기준을 만든다.
- [ ] <b>B — 범용 명령 사전:</b> 최초 검증 환경에서 실행 경로가 확인된 명령을 폭넓게 등록하고 이름 기반 검색·실행을 구현한다. 버전·언어·선택 상태 및 미지원 오류를 시험한다. 미검증 ID는 지원 항목으로 등록하지 않는다.
- [ ] <b>C — AEGP 전용 API 첫 묶음:</b> 실제 본인 도구에 필요한 기능을 5.3 후보에서 선별한다. 기존 JSX와의 중복, 인수·반환값, UI 부작용·Undo를 검증하고 도메인별 래퍼를 추가한다. B와 공유하는 브리지는 중복 구현하지 않는다.
- [ ] <b>D — 3종 ARB 공통 기반:</b> Inspector, 대상 식별, 메모리/스트림 수명, 코덱 선택·거부 경로를 만든다. 세 효과의 기본/변경 fixture를 확보하고 AEP 저장 구조와 실제 라이브 값을 각각 비교한다.
- [ ] <b>E1 — Curves:</b> 기존 독립 PoC를 검토·재사용하고, 실제 AE Read → 무수정 왕복 → 한 값의 Static Write → UI/렌더/Undo/재열기를 검증한다. 제어점과 LUT의 정합성을 통과 조건으로 둔다.
- [ ] <b>E2 — Levels:</b> 108바이트 저장 구조의 의미 값을 실제 ARB와 연결한다. RGB·개별 채널·Gamma를 검증하며, 8,208바이트 히스토그램 캐시는 설정 API로 취급하지 않는다.
- [ ] <b>E3 — Hue/Saturation:</b> Master와 6개 색상 범위의 H/S/L 및 경계점을 검증한다. Hue 순환 구간과 별도 Colorize 파라미터를 구분한다.
- [ ] <b>E4 — 3종 ARB 키프레임 편집:</b> 각 효과의 정적 쓰기 검증에 이어, 지정 시각의 키 생성과 기존 키 값 조회·수정을 6.5의 기준에 따라 실제 AE에서 검증한다.
- [ ] <b>F — 공개 가능한 첫 릴리스:</b> 확정 범위의 검증을 마치고, 기능별 지원표·설치/초기화·ES3 사용 예제·실패 사례·실제 검증 환경을 문서화한다. 자체 코드에 MIT 라이선스를 적용하고 API 문서를 함께 공개한다. Adobe SDK와 참고·재사용 코드/문서의 재배포 조건은 별도로 확인한다.

<b>E1→E2→E3은 각 효과의 코덱·정적 쓰기에 대한 권장 순서다. E4는 세 효과 모두의 첫 릴리스 완료 조건이다.</b> A는 기존 캡처를 재개발하는 단계가 아니며, 모든 플랫폼을 검증할 때까지 나머지 개발을 막는 절차도 아니다.

<b>각 단계의 증거:</b> 소스 커밋·빌드, AE/SDK·OS·아키텍처, 효과/파라미터 식별자, 입력 샘플, 기대값·실제 결과, 지원하지 않는 조건을 남긴다. API 예시나 파일 파싱 성공만으로 실제 AE Write를 완료 처리하지 않는다.

<b>이후 확장:</b> 현재 3종의 지원 경계가 정리되면, 실제 도구에서 필요한 다음 효과를 골라 데이터 구조 분석과 같은 검증 절차를 반복한다. 첨부 자료에 후보가 있다는 이유만으로 Gradient·Text·Path 등 전체를 이번 릴리스에 추가하지 않는다.

## 9. 미정 사항과 위험 기록

| 이슈 | 결정·검증 필요 |
| --- | --- |
| 네이티브 패키징 | 기존 캡처가 사용하는 AEGP/ExternalObject 구성, suite 공유·초기화 순서, 기존 Extension 연동 보존 |
| 공개 API 명세 | 새 API의 성공 값 직접 반환·실패 시 예외는 확정. 함수명·단위·예외 세부 형식을 구체화하고 캡처 기존 계약을 보존 |
| 캡처 명세 | 캐시·프레임 크기·색상/알파·8/16/32bpc·오버레이·성능을 현행 동작 기준으로 기록 |
| 파일 저장 정책 | 파일/폴더 판정, 자동 이름, 덮어쓰기, 유니코드·권한 오류 |
| 명령 사전 | 실행 API 존재, 버전·언어별 ID 변동, 비활성/선택 상태, 작업 성공 판정 |
| 네이티브 추가 범위 | JSX 중복 여부, 실제 필요성, SDK 지원 버전, 조회의 UI 부작용과 객체 수명 |
| 파일 형식 ≠ 라이브 ARB | AEP 저장 바이트와 실행 중 핸들의 차이, 메모리 소유권·Flatten/Unflatten·지연 충돌 |
| 3종 코덱의 경계 | Curves LUT/제어점 정합성·미해석 필드, Levels 설정/히스토그램 분리, Hue 범위 순환·별도 파라미터 |
| 3종 키프레임 검증 | 지정 시각의 키 생성과 기존 키 값 조회·수정을 실제 AE에서 효과별 검증. 시간 기준·기존 키 보존·Undo/Redo 확인 |
| 효과/버전 확대 | 알 수 없는 헤더·크기는 쓰기 거부. 새 효과와 버전은 독립 검증 후 지원 |
| 오픈소스 배포 | 자체 코드의 MIT 라이선스는 확정. Adobe SDK와 참고·재사용 자료의 조건 및 배포 가능한 파일·샘플 범위 확인 |
| 플랫폼 확대 | 3.2의 최초 검증 환경 외 OS·AE 버전·UI 언어·아키텍처는 별도 검증 후 확대 |

<b>eventManager는 해결할 위험 목록이 아니라 전체 보류 범위다.</b> 위 이슈를 처리하는 과정에서 이벤트 기능을 끼워 넣지 않는다.

## 10. CEP/UXP와의 관계

<b>AExtendScript는 CEP가 아니므로 CEP 폐지 일정에 맞춰 UXP로 ‘마이그레이션’할 이유가 없다.</b> Adobe는 CEP→UXP 전환이 독립형 ExtendScript에 적용되지 않는다고 안내한다. 2026-11-17 AE Beta에 UXP 공개 베타가 시작됐지만, 이 프로젝트의 당면 목표는 JSX↔AEGP 기능 연결이다. 향후 별도의 UXP UI/연결을 만들 경우에만 네이티브 코어 재사용 가능성과 UXP Hybrid 지원을 검토한다. AE용 Hybrid 지원은 현재 확인된 범위에서 아직 제공되지 않는다.

## 11. 참고 문서 및 변경 기록

- <mention url="https://app.notion.com/p/415d69860bfe80158506daa4e8303b4d">Custom Value를 읽고 쓸 수 있도록 하는 방법에 대한 기술 평가서</mention> — 이전 Curves PoC·AEGP ARB/Handle 검토 기록. 현재 1차 범위는 본문의 3종 계획을 따른다.
- [Microsoft — Windows 파일명 규칙](https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file) — 금지 문자·예약 파일명·경로 규칙.
- [Adobe ExtendScript — ExternalObject entry points](https://extendscript.docsforadobe.dev/integrating-external-libraries/defining-entry-points-for-direct-access/) — 반환 타입, UTF-8, ESFreeMem.
- [Adobe After Effects — AEGP Suites](https://ae-plugins.docsforadobe.dev/aegps/aegp-suites/) — 훅, Command/Stream API, 명령 ID 가변성.
- [Adobe After Effects — Application Scripting Guide](https://ae-scripting.docsforadobe.dev/general/application/) — executeCommand 및 findMenuCommandId.
- [Adobe 발표 — CEP→UXP 전환과 ExtendScript의 예외](https://blog.developer.adobe.com/en/publish/2026/09/investing-in-the-future-of-creative-cloud-extensibility-uxp-comes-to-our-flagship-applications)
- [AE UXP Public Beta 발표 (2026-11-17)](https://forums.creativeclouddeveloper.com/t/after-effects-is-adding-uxp-plugin-support-public-beta-now-open/12446)
- [py-aep — AEP File Format / aRbp](https://forticheprod.github.io/py-aep/file_format/#arbp) — 3종 ARB의 AEP 직렬화 구조에 대한 역공학 결과. Adobe 공식 라이브 ARB 명세가 아님.
- [py-aep — sdat](https://forticheprod.github.io/py-aep/file_format/#sdat) — 효과별 별도 데이터. Levels 히스토그램/표시 캐시와 ARB 설정의 구분.
- [py-aep — Curves API](https://forticheprod.github.io/py-aep/api/properties/curves/) — Curves 읽기 전용 API. 라이브 Write 구현의 제공 근거가 아님.
- [After Effects SDK Guide — Arbitrary Data Parameters](https://ae-plugins.docsforadobe.dev/effect-details/arbitrary-data-parameters/) — ARB의 복사·해제·Flatten/Unflatten 책임.
- <code>py-aep-custom-value-diag.md</code> — 사용자가 제공한 별도 에이전트의 분석서. 후보 탐색 자료로 활용하고 1차 3종의 구조는 위 원문과 대조.

<date start="2026-11-19" /> — 기존 목표·API 명칭·완료 사실은 유지하면서 검수 의견을 반영해 문서 구조를 정리했다. 공통 API 규칙, 구현과 계획의 구분, 캡처 검증 항목, JS 중심 appCommand, Custom Value 쓰기 게이트, 제한적 이벤트 모델, CEP 비해당 원칙을 추가했다. 실제 코드/API 동작을 확인하지 않은 제안은 명시적으로 미확정 처리했다.

<date start="2026-11-23" /> — 사용자 확정 범위 반영. 캡처 구현 및 실제 Extension 활용 성공을 유지하고 세부 명세만 보강하도록 정리했다. API가 있는 명령과 AEGP 전용 기능을 지원 방향으로 나누고, Curves·Levels·Hue/Saturation 3종을 1차 직접 지원 대상으로 확정했다. 파일 저장 형식과 라이브 ARB의 차이 및 효과별 Write 통과 기준을 명시했다. eventManager는 후순위 연구가 아닌 전체 보류로 변경했다.

<b>첫 릴리스 기준 확정</b> — 최초 검증 환경, 범용 명령 사전, 3종 ARB의 키프레임 편집, 새 API의 예외 규약, 기존 캡처 호환성, 자체 코드의 MIT 공개 방침을 반영했다.
