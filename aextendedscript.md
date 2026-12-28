# [개발 의뢰서] After Effects 프레임 캡처 확장 플러그인 (AExtendedScript Phase 1)

## 1. 프로젝트 개요
* **프로젝트명:** AExtendedScript (Phase 1 - Comp View Frame Extractor)
* **개발 목적:** 기본 ExtendScript 환경의 한계를 극복하기 위해, C++ AEGP 플러그인과 ExtendScript `ExternalObject`를 결합하여 **현재 활성화된 컴포지션(Composition)의 특정 프레임을 메모리(Base64) 또는 디스크(PNG 파일)로 빠르게 추출**하는 확장 인터페이스를 개발함.
* **핵심 과업:** ExtendScript에서 호출 가능한 `appx.getCurrentCompView()` 및 `appx.storeCurrentCompView()` 메서드 2종 구현.

---

## 2. 개발 환경 및 타겟 사양
* **대상 호스트 애플리케이션:** Adobe After Effects (CC 2022 이상 최신 버전 호환 필수)
* **대상 OS:** 
  * [필수] Windows 10 / 11 (x64) - `.aex`
  * [협의] macOS (Universal Binary: Intel & Apple Silicon) - `.plugin` *(지원 가능 여부 및 추가 견적 별도 기재 요망)*
* **개발 언어 및 도구:** C/C++ (C++17 권장), After Effects C++ SDK, ExtendScript (`.jsx`)

---

## 3. 상세 기능 명세 (API Specification)

본 플러그인은 ExtendScript 환경에서 전역 객체(또는 모듈)인 **`appx`**를 통해 아래 두 가지 메서드를 제공해야 합니다.

### 3.1. `appx.getCurrentCompView(full)`
현재 활성화된 Composition의 현재 시간(CTI, Current Time Indicator) 프레임을 가져와 PNG 포맷의 Base64 문자열로 반환합니다.

* **파라미터:**
  * `full` (`boolean`, Optional, 기본값: `false`)
    * `false` (또는 생략 시): 현재 활성화된 Comp 뷰의 프리뷰 해상도(Downsample Factor: 1/2, 1/4 등) 설정을 그대로 사용하여, 이미 캐시/렌더링된 프레임이 있다면 최대한 빠르게 가져옵니다.
    * `true`: 뷰포트의 해상도 설정과 무관하게 현재 프레임을 **100% 풀 사이즈(1:1 해상도)**로 강제 렌더링하여 가져옵니다.
* **반환값 (`string`):**
  * Base64로 인코딩된 PNG 이미지 문자열.
  * **주의:** `data:image/png;base64,` 같은 데이터 스킴 접두사(Prefix)가 **없는** 순수 Base64 데이터만 반환해야 합니다.
  * PNG는 **Alpha 채널을 포함한 8bpc RGBA** 포맷이어야 합니다.
* **예외 처리:**
  * 현재 활성화된 Comp가 없거나 렌더링에 실패한 경우, 빈 문자열(`""`)을 반환하거나 ExtendScript 단에서 `try-catch`로 잡을 수 있도록 명확한 에러를 발생시켜야 합니다.

```javascript
// 사용 예시 (ExtendScript)
var b64Fast = appx.getCurrentCompView();      // 현재 뷰포트 해상도 기준 빠른 추출
var b64Full = appx.getCurrentCompView(true);  // 풀 해상도(Full) 강제 렌더 후 추출
```

---

### 3.2. `appx.storeCurrentCompView(path, full)`
`getCurrentCompView`와 동일한 방식으로 현재 프레임을 추출하되, Base64 반환 대신 지정된 경로에 **PNG 파일(Alpha 포함)**로 직접 저장합니다.

* **파라미터:**
  * `path` (`string`, Required): 파일을 저장할 디렉터리 경로 또는 파일명까지 포함된 전체 경로.
    * **파일명까지 지정된 경우** (예: `"C:/renders/my_shot.png"`): 지정된 경로와 파일명을 그대로 사용하여 저장합니다.
    * **디렉터리 경로만 지정된 경우** (예: `"C:/renders"` 또는 `"C:/renders/"`): 현재 Comp 이름과 현재 타임코드를 조합하여 **`{CompName}_{Timecode}.png`** 형태로 파일명을 자동 생성합니다.
    * **파일명 치환 규칙:** Comp 이름이나 타임코드에 포함된 OS 파일명 금지 문자(`\`, `/`, `:`, `*`, `?`, `"`, `<`, `>`, `|`, `;`)는 안전한 문자(예: `-` 또는 `_`)로 자동 치환해야 합니다. (예: `Main Comp_00-00-05-12.png`)
  * `full` (`boolean`, Optional, 기본값: `false`)
    * `getCurrentCompView`의 `full` 인자와 동일하게 동작합니다.
* **반환값 (`Object`):**
  * 작업 결과 정보를 담은 ExtendScript Object를 반환합니다.
  * `{ success: boolean, path: string, err: string }`
    * `success`: 저장 성공 시 `true`, 실패 시 `false`
    * `path`: 실제 저장된 파일의 전체 경로(Full Path, 파일명 포함). 실패 시 `""`
    * `err`: 에러 발생 시 상세 원인 메시지(예: `"No active composition"`, `"Directory does not exist"` 등). 성공 시 `""`

```javascript
// 사용 예시 (ExtendScript)
var res1 = appx.storeCurrentCompView("D:/captures/test.png", true);
// 반환: { success: true, path: "D:/captures/test.png", err: "" }

var res2 = appx.storeCurrentCompView("D:/captures/");
// 반환: { success: true, path: "D:/captures/Comp 1_00-00-02-15.png", err: "" }
```

---

## 4. 아키텍처 및 기술 구현 요구사항

1. **C++ 코어 + JSX 래퍼(Wrapper) 구조 권장**
   * 단일 AEGP 플러그인 바이너리(`AExtendedScript.aex`) 내부에서 AEGP 진입점(`EntryPointFunc`)과 ExtendScript `ExternalObject` 진입점(`ESInitialize`, `ESTerminate` 등)을 함께 노출하거나, 안정적인 브릿지 구조를 통해 AEGP Suite(`SPBasicSuite`, `AEGP_PluginID`)에 접근할 수 있어야 합니다.
   * C++ `ExternalObject`에서는 원시 문자열(Base64 문자열 또는 JSON 문자열)을 반환하고, 함께 제공되는 `AExtendedScript.jsx` 래퍼 스크립트에서 `appx` 네임스페이스 정의 및 `{ success, path, err }` 객체 파싱(`JSON.parse` 등)을 처리하는 2계층 구조를 권장합니다.
2. **프레임 렌더링 및 픽셀 포맷 처리 (AEGP SDK)**
   * `AEGP_RenderOptionsSuite` 및 `AEGP_RenderSuite5`(`AEGP_RenderAndCheckoutFrame`)를 사용하여 프레임을 획득합니다.
   * **프로젝트 색 심도(Color Depth) 대응:** 현재 After Effects 프로젝트가 **8bpc, 16bpc, 32bpc(Float)** 중 어떤 모드로 설정되어 있든 관계없이, 최종 출력되는 PNG는 정상적인 색상과 알파값을 가진 **8bpc RGBA** 이미지로 변환되어야 합니다.
   * **채널 순서 및 패딩 처리:** `AEGP_WorldSuite3`를 통해 픽셀 버퍼에 접근할 때, AE 내부 메모리 레이아웃(ARGB 등)과 행 단위 바이트 패딩(`rowbytes`)을 정확히 계산하여 이미지가 깨지거나 색상 채널(R/B 등)이 뒤바뀌지 않도록 처리해야 합니다.
   * **투명도(Alpha) 보존:** Straight Alpha 변환 또는 올바른 RGBA 매핑을 통해 PNG 저장 시 투명 영역이 정상적으로 보존되어야 합니다.
3. **메모리 및 리소스 관리**
   * Checkout한 프레임(`AEGP_FrameReceiptH`)과 생성한 렌더 옵션(`AEGP_RenderOptionsH`)은 작업 완료 및 예외 발생 시 반드시 `AEGP_CheckinFrame` 및 `AEGP_DisposeRenderOptions`로 해제하여 메모리 누수(Memory Leak)가 발생하지 않아야 합니다.

---

## 5. 납품 산출물 (Deliverables)

1. **전체 소스 코드 및 프로젝트 파일**
   * C++ 소스 코드 일체 (외부 경량 라이브러리 사용 시 `stb_image_write`, `lodepng`, `libpng` 등 오픈소스 라이선스 준수 및 소스에 포함)
   * 빌드 가능한 프로젝트 파일 (Visual Studio `.sln` / `.vcxproj` 또는 `CMakeLists.txt`)
2. **컴파일된 플러그인 바이너리**
   * Release 모드로 빌드된 `AExtendedScript.aex` (및 macOS 포함 시 `.plugin`)
3. **ExtendScript 연동 스크립트 및 테스트 코드**
   * `appx` 객체를 초기화하고 메서드를 매핑하는 래퍼 스크립트 (`AExtendedScript.jsx`)
   * 두 메서드의 동작을 즉시 테스트할 수 있는 샘플 스크립트 (`test_capture.jsx`)
4. **간단한 빌드 및 설치 가이드 문서 (Markdown 또는 텍스트)**
   * 개발 환경 세팅 및 빌드 방법, AE 플러그인 폴더 배치 및 스크립트 호출 방법 설명

---

## 6. 검수 기준 (Acceptance Criteria)

* [ ] **정확성:** 8bpc / 16bpc / 32bpc 프로젝트 환경에서 각각 캡처했을 때 색상 왜곡, 채널 뒤바뀜, 이미지 밀림(rowbytes 오류) 현상이 없어야 함.
* [ ] **알파 채널 보존:** 배경이 투명한 컴포지션 캡처 시 PNG 파일 및 Base64 이미지에 투명도(Alpha)가 정상적으로 반영되어야 함.
* [ ] **옵션 동작 확인:** 뷰포트 해상도를 `Quarter(1/4)`로 둔 상태에서 `full: false` 호출 시 저해상도 이미지가 즉시 반환되고, `full: true` 호출 시 원본(1:1) 해상도 이미지가 반환되어야 함.
* [ ] **경로 및 예외 처리:** 
  * 파일명 미지정 시 `{Comp명}_{타임코드}.png` 이름으로 정상 저장되는지 확인.
  * 열린 프로젝트나 활성화된 Comp가 없을 때 AE가 크래시(Crash) 나지 않고 정상적으로 에러 객체를 반환하는지 확인.
* [ ] **안정성 (반복 호출):** 루프문을 통해 100회 이상 연속으로 프레임을 추출해도 메모리 누수나 After Effects 멈춤 현상이 없어야 함.