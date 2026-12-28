# 0.9.1 검증

[Languages](../README.md)

패키징 전에 F0–F5를 Windows 11 26H2 x64 빌드 26300.9974, After Effects 26.5x89, 영문 UI en_US, ExtendScript main에서 검증했다. CC 2022 SDK와 Visual Studio 2026 MSVC v145를 사용한 Release x64 빌드다.

| File | SHA-256 |
| --- | --- |
| `AExtendedScript.aex` | `9A22C380B2A38BE63B023CF7090DD6383299940DF66995397D754B30E041D615` |

## 0.9.1 패키지 검증

Windows ZIP에서 꺼낸 단일 `AExtendedScript.aex`가 별도 Startup JSX 없이 첫 Idle Hook 시도에 `appx 0.9.1`을 등록했다. 캡처 14건, 명령 27건, 타임라인 6건과 PNG 16장 비교를 통과했다. 동봉 JSX 예제 6개는 두 번 모두 통과했다.

실제 AE에서 Gradient Undo/Redo 10단계와 RGBA 렌더 10장을 확인했다. 기본 Undo 그룹, Fill·Stroke·불투명도 변경을 한 번에 되돌리는 호출자 그룹, 단독 호출의 AE `Apply Animation Preset` 기록을 각각 검증했다. 코어 161건, 모의 AEGP 968건, 내장 JSX·ABI·초기화·PNG 검사도 통과했다.

## Windows ZIP에서 검증한 0.9.0 기준선

F2에서는 일반 속성, Expression Controls 8종, Dropdown 항목 및 마스크 참조 15건을 검증했다. F3에서는 Curves·Levels·Hue/Saturation 레코드의 호스트 검사 37건과 렌더 42장을 통과했다.

F4는 다섯 Gradient 대상의 라이브 키 정보와 저장 Stop을 확인했다. F5는 Shape Fill·Stroke의 대상 격리, 정적 쓰기, 키 추가·수정, Undo/Redo 및 재열기 후 XML 일치를 호스트 31단계와 RGBA 34장으로 검증했다.

2026-11-30, 한 개의 `AExtendedScript.aex`가 별도 AExtendedScript Startup JSX 없이 `main`에 `appx 0.9.0`을 등록했다. Idle Hook의 두 번째 시도에서 `ready`였다.

캡처 14건과 PNG 16장, 메뉴 명령 27건, 컴포지션 6건, 속성 관리자 15건이 통과했다. Curves·Levels·Hue/Saturation의 호스트 37단계와 렌더 42장, Shape Gradient의 호스트 31단계와 렌더 34장도 다시 검증했다. 두 기능군 모두 쓰기·Undo/Redo·저장과 재열기를 확인했다.

배포 JSX는 두 번 모두 6/6을 통과했다. 각 실행에서 새 컴포지션과 96×48 RGBA PNG가 생성됐고, 파란 배경과 빨간 견본 픽셀을 확인했다. 코어 161건, 모의 AEGP 968건, 내장 초기화·ABI·명령 사전·PNG 검사도 통과했다.

[지원표](SUPPORT.md) · [속성 관리자](PROPERTY-MANAGER.md) · [설치와 확인](README.md)
