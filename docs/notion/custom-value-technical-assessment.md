# Custom Value를 읽고 쓸 수 있도록 하는 방법에 대한 기술 평가서

<!-- Notion 원문 스냅샷. 마지막 편집 시각 2026-11-11T07:26:16.129Z. -->

[Notion 원본](https://app.notion.com/p/415d69860bfe80158506daa4e8303b4d)

<p />

## 연구 요약

정리일: <date start="2026-11-11" /> · 원본: [AEGP Custom Value 검토 대화](https://chatgpt.com/c/6af2c2a0-8cf0-83e8-b530-018d9238d1f2)

<b>현재 기술적 판단은 조건부 가능이다.</b> AEGP의 Arbitrary Data 스트림 접근 경로를 이용하고, 이펙트별 데이터 형식을 해석하는 코덱을 붙이는 구조가 유망하다. Curves는 첫 지원 대상으로 정적 분석과 독립 코덱 PoC가 보고되었으나, 실제 After Effects에서 AEGP로 값을 읽고 수정하는 연결 단계는 아직 검증하지 않았다.

이 문서는 앞선 대화의 연구 기록을 정리한 것이다. Curves.aex의 디스어셈블 결과와 PoC 테스트 수치는 <b>원 대화에 보고된 결과</b>로 보존한다. 이번 문서화에서는 해당 분석·테스트를 재실행하지 않았으며, SDK 가이드·공개 AEP 분석 자료·Atarabi 문서를 보조 근거로 확인했다. 후속 구현 계획은 제안이며 구현 완료를 뜻하지 않는다.

| 항목 | 현재 상태 | 해석 |
| --- | --- | --- |
| AEGP ARB 스트림 및 값 조회·설정 API | SDK 가이드에서 확인 | 이펙트별 접근·안정성까지 보장하지 않음 |
| Curves.aex 정적 분석 | 원 대화에서 수행·결과 보고 | 첨부한 특정 Windows x64 바이너리에 대한 분석 |
| Curves 디코더·인코더 PoC | 원 대화에서 구현·독립 테스트 통과 보고 | 생성 샘플에 대한 검증 |
| 실제 AE 인스턴스에서 Raw Read/Write | 미검증 | 다음 구현의 핵심 목표 |
| Undo/Redo·저장/재열기·렌더 | 미검증 | Write 지원 판단 전 필수 검증 |
| 임의의 모든 Custom Value 지원 | 보장 불가 | 스트림 노출 여부와 이펙트별 구조에 좌우됨 |

## 1. 목적과 접근 범위

레이어의 <code>ADBE Effect Parade</code> 안에는 이펙트와 파라미터가 존재한다. 일반 Slider·Checkbox·Angle·Color 등은 스크립트로 다루기 쉽지만, <code>PropertyValueType.CUSTOM_VALUE</code>인 프로퍼티는 일반 자료형으로 값을 읽고 쓰기 어렵다.

목표는 AEGP Core Bridge가 네이티브 데이터 접근을 담당하고, 각 이펙트용 코덱이 바이트와 의미 있는 값 사이를 변환하도록 역할을 나누는 것이다. 초기에는 전체 이펙트를 지원하기보다 Curves 한 종류에서 실제 왕복 호환성을 검증한다.

### Custom Value와 Arbitrary Data의 구분

- <code>PropertyValueType.CUSTOM_VALUE</code>는 스크립트 계층의 값 분류다.
- <code>AEGP_StreamType_ARB</code>는 AEGP SDK의 스트림 타입이다. 두 분류가 항상 1:1로 대응한다고 가정하지 않는다.
- <code>AEGP_StreamType_NO_DATA</code>는 해당 StreamValue 경로로 읽을 수 있는 값이 없음을 뜻할 수 있다. 효과 내부에도 데이터가 없다는 의미로 해석하지 않는다.
- 커스텀 UI가 있다는 이유만으로 ARB 스트림이라고 판단하지 않는다. 실제 스트림 타입과 반환값을 먼저 조사한다.

또한 Raw Read와 의미 해석은 별개의 단계다. 핸들에서 바이트를 읽어도 내부 구조, 버전, 포인터 포함 여부, 직렬화 규칙을 모르면 의미 있는 편집이나 재사용 가능 데이터로의 저장을 보장할 수 없다.

## 2. AEGP를 통한 R/W 경로

### 읽기 경로

레이어 → 이펙트 참조 → 파라미터 스트림 → 타입 검사 → 지정 시점의 StreamValue → <code>val.arbH</code> → 크기 확인·Lock·별도 버퍼 복사·Unlock → 조회 리소스 정리.

주요 SDK 경로는 다음과 같다.

| 단계 | API·타입 |
| --- | --- |
| 이펙트 및 파라미터 조사 | <code>AEGP_GetLayerEffectByIndex</code>, <code>AEGP_GetEffectNumParamStreams</code>, <code>AEGP_GetEffectParamUnionByIndex</code> |
| 스트림 획득·타입 확인 | <code>AEGP_GetNewEffectStreamByIndex</code>, <code>AEGP_GetStreamType</code> |
| 시점별 값 조회 | <code>AEGP_GetNewStreamValue</code>, <code>AEGP_StreamValue2.val.arbH</code> |
| 핸들 접근 후보 | <code>PF_HandleSuite1</code>의 <code>host_get_handle_size</code>, <code>host_lock_handle</code>, <code>host_unlock_handle</code> |
| 조회 리소스 정리 | <code>AEGP_DisposeStreamValue</code>, <code>AEGP_DisposeStream</code>, 이펙트 참조 해제 |

SDK 가이드는 조회 값이 AE 원본 값의 직접 핸들이 아니라 복사본이라고 설명한다. 복합 타입에는 <code>AEGP_GetLayerStreamValue</code> 대신 <code>AEGP_GetNewStreamValue</code> 경로를 사용한다. 핸들 캐스팅·Suite 버전·소유권 처리는 실제 확보한 SDK 헤더와 실행 결과로 확인해야 한다. [AEGP Suites](https://ae-plugins.docsforadobe.dev/aegps/aegp-suites/)

원 대화의 C++ 코드는 이 경로를 설명하는 발췌였으며, 초기화·예외 처리·리소스 정리·스레드 처리를 갖춘 완성된 AEX 프로젝트는 아니었다.

### 쓰기 경로와 제약

| 대상 상태 | 검토할 API |
| --- | --- |
| 시간에 따라 변하지 않는 스트림 | <code>AEGP_SetStreamValue</code> |
| 기존 키프레임 값 | <code>AEGP_SetKeyframeValue</code> |
| 새 키프레임 | <code>AEGP_InsertKeyframe</code> 후 값 설정 |

<code>AEGP_SetStreamValue</code>는 시간에 따라 변하는 스트림에 임의로 적용할 수 없다. 키프레임이 없는지와 표현식 등 시간 변화 상태를 함께 확인한다. API가 존재한다는 사실과 특정 효과의 ARB 쓰기가 정상 동작한다는 사실은 구분한다. [AEGP Stream·Keyframe Suites](https://ae-plugins.docsforadobe.dev/aegps/aegp-suites/)

핸들 수명 관리가 중요한 미해결 항목이다. 개발자들의 공개 논의에는 새 <code>PF_Handle</code>을 만들어 교체한 뒤 지연 충돌이 발생했고, 기존 핸들 수정 또는 resize에서 문제가 줄었다는 보고가 있다. 이는 해당 구현의 경험이며, 다른 이펙트에서도 안전하다는 보장은 아니다. 특히 원본 효과의 <code>PF_ParamDef</code> 핸들 변경과 AEGP가 돌려준 StreamValue 복사본 변경을 동일한 소유권 규칙으로 취급하지 않는다. [Adobe Community의 원 논의](https://community.adobe.com/bug-reports-528/plug-ins-unable-to-set-value-of-parameters-whose-aegp-dynstreamflag-hidden-flag-is-set-1215452)

구현 시에는 읽은 값을 별도 버퍼에서 검증·수정하고, 검증된 크기와 형식에 한해 쓰기 경로를 연다. 조회 값에 속한 핸들을 임의로 중복 해제하지 않으며, 설정 실패·중간 오류를 포함한 모든 경로에서 정리 규칙을 지킨다. 프로젝트 변경은 메인/UI 스레드에서 수행하고 렌더 콜백에서 변경하지 않는 방향으로 구현한다.

### Raw 메모리와 Flatten 데이터의 차이

ARB 데이터에는 프로세스 주소나 별도 할당 객체가 포함될 수 있다. 따라서 핸들의 메모리를 그대로 덤프한 파일을 범용 저장·복원 형식으로 삼을 수 없다.

원본 이펙트와 호스트 사이에는 다음 콜백이 존재한다.

| 콜백 | 역할 |
| --- | --- |
| <code>PF_Arbitrary_COPY_FUNC</code> | 타입 규칙에 맞는 복제 |
| <code>PF_Arbitrary_FLAT_SIZE_FUNC</code> | 직렬화 크기 산정 |
| <code>PF_Arbitrary_FLATTEN_FUNC</code> | 저장 가능한 형태로 변환 |
| <code>PF_Arbitrary_UNFLATTEN_FUNC</code> | 저장 데이터에서 복원 |
| <code>PF_Arbitrary_INTERP_FUNC</code> | 시점 사이 값 보간 |

이 콜백들은 효과가 자신의 데이터 형식을 관리하는 계약이다. 임의의 외부 효과의 Flatten/Unflatten을 AEGP에서 범용 직렬화 함수처럼 호출하는 공개 경로는 이번 검토에서 확인되지 않았다. <code>AEGP_EffectCallGeneric</code>과 <code>PF_Cmd_COMPLETELY_GENERAL</code>을 통한 통신도 상대 효과의 명시적 구현이 필요하다. [Arbitrary Data Parameters](https://ae-plugins.docsforadobe.dev/effect-details/arbitrary-data-parameters/), [AEGP Effect Suite](https://ae-plugins.docsforadobe.dev/aegps/aegp-suites/)

## 3. Curves.aex 정적 분석 기록

아래는 <b>원 대화에서 첨부 파일을 대상으로 보고한 정적 분석 결과</b>다. 특정 빌드에 대한 결과이며 다른 버전의 동일 레이아웃을 보장하지 않는다. .aex는 Windows 플러그인 형식이며, 분석 대상인 Curves 효과와 이를 제어할 AEGP Core Bridge는 역할이 다르다.

### 바이너리 식별 정보

| 항목 | 원 대화의 분석 기록 |
| --- | --- |
| 파일 | <code>Curves.aex</code> |
| 형식 | PE32+ DLL, x86-64 |
| 크기 | 약 902 KiB |
| PE 헤더 타임스탬프 | <date start="2026-08-27" /> · 16:16:29 UTC |
| 주요 Export | <code>EffectMainExtra</code>, <code>PluginDataEntryFunction</code> |
| Effect Match Name | <code>ADBE CurvesCustom</code> |
| 추가 식별 문자열 | <code>ADBE_CurvesCustom</code>, <code>Custom Data</code>, <code>RGB</code>, <code>Red</code>, <code>Green</code>, <code>Blue</code>, <code>Alpha</code> |
| 파일 형식 관련 문자열 | <code>Curve.ACV</code>, <code>Pencil.AMP</code> |
| 디버그 정보 | <code>Curves.pdb</code> 경로 존재, PDB 본체 미첨부 |

PE 타임스탬프는 실제 배포일을 입증하지 않는다. ACV·AMP 문자열은 관련 포맷 처리 경로를 추적할 단서이며, 문자열 발견만으로 해당 기능의 구현 전체가 검증되었다고 해석하지 않는다. AEX 파일이라는 사실만으로 역공학 난도가 낮다고 단정하지도 않는다.

### 분석 루틴 위치

아래 주소는 파일 오프셋이나 고정 런타임 주소가 아니라, 분석한 바이너리의 RVA다.

| RVA | 원 대화에서 식별한 역할 |
| --- | --- |
| <code>0x13080</code> | <code>0x66C</code>바이트 핸들 할당·초기화 |
| <code>0x13140</code> | 직렬화 시 정수 필드의 바이트 순서 변환 |
| <code>0x13550</code> | Arbitrary Data 콜백 디스패치 |
| <code>0x09360</code> | 기본 커브 데이터 초기화 |

### 1,644바이트 데이터 레이아웃

전체 크기: <b>4 + (256 × 5) + (72 × 5) = 1,644바이트 = </b><b><code>0x66C</code></b>.

| Offset | 크기 | 내용 |
| --- | --- | --- |
| <code>0x000</code> | 4B | 버전 관련 헤더, 기본값 <code>(1, 1)</code> |
| <code>0x004</code> | 256B | RGB Master LUT |
| <code>0x104</code> | 256B | Red LUT |
| <code>0x204</code> | 256B | Green LUT |
| <code>0x304</code> | 256B | Blue LUT |
| <code>0x404</code> | 256B | Alpha LUT |
| <code>0x504</code> | 360B | 5채널 제어점 레코드, 채널당 72B |

채널별 레코드에는 최대 16개의 <code>(input, output)</code> 제어점과 점 개수·편집 상태 관련 필드가 포함된 것으로 보고되었다. 공개 AEP 분석 자료에서도 Curves의 1,644바이트 구조, 5개 LUT, 72바이트 레코드와 자연 3차 스플라인 기반 LUT가 기술되어 있다. 일부 상태 필드의 의미는 해당 자료에서도 가설로 남아 있으므로 확정 의미를 부여하지 않는다. [EffectCraft의 AEP 포맷 분석](https://github.com/storytold/effectcraft/blob/main/docs/aep-format.md)

원 대화에서는 정적 분석을 통해 다음 차이를 확인했다고 보고했다.

- Windows x64 라이브 메모리의 정수 필드는 little-endian.
- AEP에 저장되는 Flatten 데이터의 해당 정수 필드는 big-endian.
- 5개 256바이트 LUT는 그대로 복사.
- <code>0x13140</code> 루틴의 변환과 공개 레이아웃이 서로 부합.

따라서 라이브 데이터와 Flatten 데이터는 구분해서 취급해야 한다. AEGP에서 실제로 같은 크기·형식의 핸들이 반환되는지와 다른 AE/효과 빌드에서도 일치하는지는 후속 실험 대상이다.

## 4. Curves 코덱 PoC

### 원 대화에 보고된 구현 범위

Python CLI와 C++17 코덱을 작성했다고 보고되었다.

- ARB 바이트 디코딩 및 인코딩.
- 채널별 LUT와 제어점 추출.
- 제어점 수정과 LUT 재생성.
- 라이브 메모리 형식 ↔ Flatten 형식의 양방향 변환.
- 자연 3차 스플라인을 이용한 LUT 계산.
- 확장 코덱용 manifest와 테스트·생성 샘플·분석 보고서 포함.

Curves는 제어점과 LUT를 함께 저장하므로 제어점 수정 시 두 표현을 일관되게 갱신하는 것이 PoC의 핵심이다. 생성 샘플과 수학적 기준 구현이 일치하는 것만으로 AE 자체의 모든 반올림·클램프·특수 모드와 일치한다고 보장할 수는 없다.

### 테스트 결과

아래의 통과 결과는 <b>이전 대화의 실행 보고</b>다. 이번 정리에서 코드를 회수하여 재실행한 결과는 아니다.

| 시험 | 이전 대화의 결과 |
| --- | --- |
| 기본값 데이터 생성·해석 | 통과 |
| 라이브 ↔ Flatten 왕복 변환 | 통과 |
| 랜덤 커브 250개 왕복 변환 | 통과 |
| SciPy 스플라인 80개 사례 비교 | 통과 |
| Python ↔ C++ 바이너리 출력 비교 | 1,644바이트 완전 일치 |
| 실제 After Effects에서 읽은 값의 왕복 변환 | 미검증 |
| 실제 After Effects에서 수정 값 적용 | 미검증 |

테스트 입력은 생성된 샘플이었다. Curves.aex에는 효과 실행 코드가 들어 있으며, 특정 프로젝트의 Curves 인스턴스 상태가 들어 있는 것은 아니다. 이 PoC는 코덱 내부 일관성의 근거이며 실제 호스트 호환성의 완료 근거는 아니다.

### 산출물과 접근 상태

| 원 대화의 파일명 | 용도 |
| --- | --- |
| <code>curves_codec_poc.zip</code> | 전체 패키지 |
| <code>curves_codec.hpp</code> | C++17 코덱 헤더 |
| <code>curves_codec.py</code> | Python CLI |
| <code>analysis_ko.md</code> | 역공학 분석 보고서 |
| <code>codec_manifest.json</code> | 코덱 등록 정보 |

원 대화의 다운로드는 <code>sandbox:/mnt/data/...</code> 형태였다. 이번 인계에서 PoC 소스·샘플·실행 로그의 파일 본체는 확보하지 못했으므로, 위 파일이 Notion에 첨부되거나 재검증된 것으로 간주하지 않는다. 회수 경로는 [원 대화의 PoC 응답](https://chatgpt.com/c/6af2c2a0-8cf0-83e8-b530-018d9238d1f2)이며 해당 계정의 접근 권한과 원 첨부의 이용 가능 여부 확인이 필요하다. 후속 구현 전에 소스와 시험 데이터를 회수해 버전 관리하고 재현 가능한 테스트를 남긴다.

## 5. 제안 아키텍처: Core Bridge + Codec Registry

아래는 대화에서 제안한 확장 구조다. 코덱 PoC와 별개로 Core Bridge·Registry의 실제 AE 연동은 아직 구현·검증 완료로 보고되지 않았다.

| 구성 요소 | 책임 | 현재 범위 |
| --- | --- | --- |
| AEGP Core Bridge | 효과·스트림 탐색, Raw Read/Write, 메모리 수명, Undo, 호출 스레드 | 다음 구현 대상 |
| Codec Registry | 효과·프로퍼티·데이터 시그니처로 코덱 선택, 지원 상태 판정 | 제안 |
| Curves Codec | 라이브/Flatten 바이트와 LUT·제어점의 상호 변환 | 독립 PoC 보고 |
| Colorama·Liquify 등 개별 코덱 | 각 효과의 별도 데이터 규칙 | 향후 후보, 미구현 |
| 미등록·미확인 ARB | 타입과 핸들 접근이 확인된 범위의 진단 Raw Dump | 의미 편집·범용 복원은 지원 판정 전 차단 |

등록 키는 <code>Effect Match Name + Property Match Name + 데이터 시그니처</code>를 기본으로 검토한다. 후속 제안으로 AE/효과 빌드, 길이, 버전 헤더, 라이브/Flatten 구분도 함께 기록한다. 같은 Match Name이나 같은 길이라는 이유만으로 쓰기를 활성화하지 않는다.

Curves 효과 식별자는 <code>ADBE CurvesCustom</code>이며, Atarabi 문서의 대상 프로퍼티 식별자는 <code>ADBE CurvesCustom-0001</code>이다. 이 프로퍼티명은 Inspector에서 실제 환경의 스트림과 대조할 후보값으로 사용한다. [Atarabi Effect API](https://atarabi.github.io/at_script/API/Effect/index.html)

Atarabi의 @script에는 이미 다음 API가 문서화되어 있다.

- Curves: <code>getCurvesValue()</code>, <code>setCurvesValue()</code>.
- Colorama: <code>getOutputCycleValue()</code>, <code>setOutputCycleValue()</code>.

이는 기능 범위와 결과 비교를 위한 참고 사례다. 해당 도구의 내부 구현이 본 연구의 AEGP 핸들 경로와 동일하다고 확인된 것은 아니며, 우리 Core Bridge의 성공을 대신 입증하지도 않는다. [Atarabi Effect API 문서](https://atarabi.github.io/at_script/API/Effect/index.html)

## 6. 미검증 항목과 남은 질문

| 미검증 항목 | 확인할 내용 |
| --- | --- |
| 실제 스트림 노출 | Curves의 대상 파라미터가 ARB인지, 숨김·접근 제한 여부 |
| 핸들과 레이아웃 | NULL 여부, 크기 1,644B 일치, 라이브 형식과 헤더·필드 일치 |
| 실제 값의 의미 해석 | UI에서 바꾼 채널·제어점과 디코딩 결과의 대응 |
| 원본 보존 왕복 | 실제 덤프를 무수정 decode→encode했을 때 바이트 보존 |
| 실제 쓰기 | Set 호출 성공뿐 아니라 재조회·효과 UI·렌더에 반영되는지 |
| 소유권과 수명 | 기존 핸들 수정·교체·resize·Dispose 규칙, 반복 실행과 지연 충돌 |
| 키프레임·표현식 | 상수 스트림과 키프레임 경로 분리, 중간 시점 보간과 pre/post expression |
| 저장 안정성 | Undo/Redo, 저장·재열기 후 데이터 및 렌더 유지 |
| 빌드 호환성 | AE/Curves 버전·플랫폼 차이에 따른 구조 변화 |
| 커브 계산 경계값 | 최대 제어점, 중복 입력, 반올림·클램프, Pencil 등 특수 모드 |

현재 근거만으로는 “모든 Custom Value의 범용 R/W 완성” 또는 “AE 2026에서 Curves R/W 성공”으로 결론내릴 수 없다. 또한 자연 3차 스플라인과 SciPy 비교는 실제 Curves의 모든 모드·영상 비트 심도에 대한 픽셀 단위 일치를 입증하지 않는다.

## 7. 다음 구현 계획과 성공 기준

다음 단계는 코덱을 더 늘리는 것보다 <b>AEGP Core Bridge를 만들어 Curves 실제 데이터와 연결하는 것</b>이다. 아래 순서와 통과 조건은 후속 실험을 위한 제안이다.

### 단계 0. 재현 가능한 연구 자료 확보

- [ ] 원 PoC 소스·생성 샘플·테스트 로그 회수 후 재실행.
- [ ] 분석 대상 Curves.aex의 해시와 파일 버전, AE 빌드·SDK·운영체제 기록.
- [ ] 각 덤프에 라이브/Flatten 구분과 효과·프로퍼티 식별자 기록.

성공 기준: 어떤 바이너리·코덱 버전·시험 입력을 사용했는지 재현 가능하다.

### 단계 1. 읽기 전용 AEGP Custom Value Inspector

- [ ] 선택 레이어의 효과와 파라미터를 열거.
- [ ] PF\_ParamType, AEGP\_StreamType, 키프레임 개수, 시간 변화 상태 조사.
- [ ] ARB로 확인된 항목만 핸들 NULL·크기 검사 후 별도 버퍼로 복사.
- [ ] 효과·프로퍼티 식별자, 조회 시점과 시간 기준, 오류·크기·덤프 기록.
- [ ] 크기 상한과 모든 경로의 리소스 정리 적용.

대조군으로 구조를 통제할 수 있는 자체 ARB 효과 또는 SDK의 ColorGrid를 사용한다. ColorGrid는 Arbitrary Data 파라미터 예제로 안내되어 있다. [SDK Sample Projects](https://ae-plugins.docsforadobe.dev/intro/sample-projects/)

성공 기준: 프로젝트를 변경하지 않고 반복 조회할 수 있으며, Curves가 실제 노출하는 타입과 핸들 구조를 기록한다.

### 단계 2. Curves 실제 샘플 대조

- [ ] 기본값·RGB Master·각 개별 채널의 제어점 변경 전후 덤프 수집.
- [ ] 실제 데이터의 길이·헤더·LUT·레코드 구조를 PoC와 대조.
- [ ] 실제 덤프의 무수정 decode→encode 바이트 동일성 확인.
- [ ] 의미가 불명확한 필드는 원본을 보존하고 해석 가설을 따로 기록.

성공 기준: 실제 UI 조작과 디코딩된 값의 대응 및 무수정 왕복이 확인된다.

### 단계 3. 제한된 Write PoC

- [ ] 구조와 복제 규칙을 확인한 동일 효과·동일 파라미터 사이의 전체 값 복제 실험.
- [ ] Curves 제어점 하나를 수정하고 필요한 LUT를 함께 갱신하는 의미 편집 실험.
- [ ] 시간에 따라 변하지 않는 대상부터 설정하고, 핸들 소유권·정리 경로를 검증.
- [ ] 설정 직후 재조회하여 바이트와 의미 값을 비교하고 UI·렌더 반영 확인.

전체 값 복제와 특정 필드 편집은 성공 조건이 다른 별도 실험으로 관리한다. 성공 기준은 API 반환 성공에 더해 재조회·UI·렌더가 의도한 결과와 일치하는 것이다.

### 단계 4. 안정성 및 지속성 검증

- [ ] Undo/Redo와 연속 수정·반복 실행.
- [ ] 프로젝트 저장·재열기 후 값·렌더 비교.
- [ ] 키프레임의 기존 값 수정·새 키 생성·중간 시점 평가.
- [ ] 오류 입력·미지원 버전·크기 불일치의 쓰기 거부 확인.
- [ ] 필요한 AE/효과 버전과 영상 비트 심도별 호환성 범위 기록.

성공 기준: 반복 실행과 프로젝트 재열기 이후에도 값이 유지되고 충돌·오염이 관찰되지 않으며, 미지원 조합에서는 쓰기를 진행하지 않는다.

### 단계 5. Registry와 스크립트 연동 확장

- [ ] 검증된 조합에 한해 Curves Write 지원을 등록.
- [ ] ExtendScript 측 선택·UI와 네이티브 Core Bridge 호출 연결 방식 결정.
- [ ] 후속 효과를 개별 조사하고 코덱·실제 AE 시험 결과를 함께 등록.

장기 방향은 <b>범용 네이티브 접근 계층 + 검증된 이펙트별 코덱</b>이다. 지원 범위는 “Raw 조회 가능”, “의미 디코딩 가능”, “실제 AE Write 검증 완료”를 구분해 관리한다.

## 8. 출처와 변경 기록

| 출처 | 이 문서에서의 용도 |
| --- | --- |
| [원 대화: AEGP Custom Value 검토](https://chatgpt.com/c/6af2c2a0-8cf0-83e8-b530-018d9238d1f2) | 연구 목적, Curves 정적 분석 기록, PoC 구현·테스트 보고, 초기 제안 |
| [After Effects C++ SDK Guide — AEGP Suites](https://ae-plugins.docsforadobe.dev/aegps/aegp-suites/) | 스트림·값 조회/설정·키프레임 API의 근거 |
| [Arbitrary Data Parameters](https://ae-plugins.docsforadobe.dev/effect-details/arbitrary-data-parameters/) | ARB 수명·복제·직렬화·보간 콜백 |
| [SDK Sample Projects](https://ae-plugins.docsforadobe.dev/intro/sample-projects/) | ColorGrid 대조군 |
| [EffectCraft AEP 포맷 분석](https://github.com/storytold/effectcraft/blob/main/docs/aep-format.md) | 공개된 Curves 직렬화 구조와 대조, Adobe 공식 형식 명세는 아님 |
| [Atarabi @script Effect API](https://atarabi.github.io/at_script/API/Effect/index.html) | Curves·Colorama R/W의 문서화된 기능 사례 |
| [Adobe Community 개발자 논의](https://community.adobe.com/bug-reports-528/plug-ins-unable-to-set-value-of-parameters-whose-aegp-dynstreamflag-hidden-flag-is-set-1215452) | ARB 핸들 교체·지연 충돌·소유권 문제에 관한 경험 보고 |

<date start="2026-11-11" /> — 지정된 기존 페이지에 연구 기록을 추가했다. 조회 시 기존 본문은 빈 문단이었으며, 제목과 페이지 위치를 유지하고 본문 끝에 추가하는 방식으로 정리했다. 원 대화의 보고 결과, 이번 정리에서 확인한 문서 근거, 미검증 항목, 후속 제안을 구분했다.
