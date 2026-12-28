# 지원표

[Languages](../README.md)

0.9.1 배포 빌드의 기준 환경은 **After Effects 2026 `26.5x89`**, **영문 UI `en_US`**, **Windows 11 26H2 x64**, 기본 ExtendScript 엔진 `main`이다. 다른 AE 빌드·UI 언어·macOS·ARM64·렌더 엔진·별도 `#targetengine`은 이번 배포 지원 범위 밖이다. 캡처 API는 런타임에서 AE 빌드와 UI 언어를 제한하지 않으며, 배포 지원 범위는 검증 환경으로 정한다.

| 기능 | 배포 범위 | 실행 조건 및 동작 |
| --- | --- | --- |
| 자동 등록 | 단일 `.aex`, AE 기본 `main` 엔진 | AE가 스크립팅을 준비한 뒤 Idle Hook에서 등록한다. |
| 프레임 캡처 | `getCurrentCompView`, `storeCurrentCompView` | 활성 Comp의 CTI. 8/16/32bpc 입력, RGBA8 PNG 출력, Comp 해상도 또는 1:1. 한글 경로·Straight Alpha·덮어쓰기를 검증했다. |
| 명령 사전 | `appCommand.search/run`, 22개 명령 | 조회는 지원 여부와 차단 사유를 반환한다. 실행은 활성 Composition 뷰어와 명령별 선택 조건을 검사한다. [명령 목록](COMMANDS.md) |
| 컴포지션 | `comp` 메서드 5개 | 최근 Comp를 찾고 Layer Name/Source Name과 Mode 열을 조회·설정한다. 표시 API가 대상 타임라인을 열 수 있다. |
| Custom Value Inspector | Curves·Levels·Hue/Saturation 읽기 | AE의 원본 복사본을 Base64로 반환한다. 검증된 라이브 형식에 레이아웃을 표시한다. |
| Curves | 정적 값과 키 생성·조회·수정 | 포인트 모드, RGB·Red·Green·Blue·Alpha. 점 2–16개와 256개 LUT. Pencil 또는 포인트 구조가 없는 평가값은 의미 해석 경로에서 거부한다. |
| Levels | 정적 값과 키 생성·조회·수정 | RGB·Red·Green·Blue·Alpha의 Input/Output Black/White와 Gamma. 검정 0·기준 흰색 1, Gamma 0–5. |
| Hue/Saturation | 정적 값과 키 생성·조회·수정 | Master와 여섯 범위 H/S/L, 개별 범위의 순환 경계. Colorize는 일반 AE JSX 프로퍼티에서 다룬다. |
| Property Manager | 일반 속성과 Expression Controls의 JSX 값·키·표현식, Dropdown 선택과 항목. Layer Control은 정적 참조를 지원합니다. | [상세](PROPERTY-MANAGER.md) |
| 타입 레코드 | AEGP의 원래 PF 타입과 Curves 포인트 모드·Levels·Hue/Saturation의 전체 샘플 적용. | [상세](PROPERTY-MANAGER.md) |
| Gradient | 다섯 대상의 라이브 키 메타데이터와 저장 AEP Stop 읽기. FFX 정적 값·키 쓰기는 Shape Fill·Stroke를 지원합니다. | [상세](PROPERTY-MANAGER.md) |

| 효과 파일 | 버전 | 효과 Match Name | 대상 프로퍼티 | 라이브 크기 |
| --- | --- | --- | --- | ---: |
| `Curves.aex` | `26.5.0.89` | `ADBE CurvesCustom` | `ADBE CurvesCustom-0001` | 1644 B |
| `Levels2.aex` | `26.5.0.89` | `ADBE Easy Levels2` | `ADBE Easy Levels2-0002` | 108 B |
| `Hue_Sat.aex` | `26.5.0.89` | `ADBE HUE SATURATION` | `ADBE HUE SATURATION-0003` | 180 B |

Custom Value 쓰기는 표의 효과 파일 버전과 대상 스트림을 대조한다. 정적 쓰기는 키프레임과 활성 표현식이 없는 프로퍼티에 적용한다. 실제 픽셀로 비교한 세 효과의 편집 검증 장면은 8bpc다. 캡처의 16/32bpc 검증과 색보정 효과 픽셀 비교는 각자 위 범위를 따른다.

PNG는 AE 렌더 채널을 8비트로 변환하며 float를 0–1로 제한한다. HDR 톤 매핑, ICC 삽입, 디스플레이·OCIO 보기 변환, 오버레이, 뷰어 줌은 출력 범위 밖이다. 캡처 호출은 동기식이고 호환 캐시의 재사용은 AE가 결정한다. [API 계약](API.md) · [검증 기록](VERIFICATION.md)

[속성 관리자와 Shape Gradient](PROPERTY-MANAGER.md)
