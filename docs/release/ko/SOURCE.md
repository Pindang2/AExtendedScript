# AExtendedScript 0.9.1 소스 빌드

[Languages](../README.md)

소스는 프로젝트 자체 코드와 테스트를 포함한다. 공개 배포 바이너리는 Visual Studio 2026 MSVC v145, Windows SDK, After Effects CC 2022 C++ SDK로 빌드했다. 빌드에는 Visual Studio의 **Desktop development with C++** 워크로드가 필요하다. 자동 검사는 Node.js와 Python 3를 사용한다. 실제 AE 렌더를 검증하는 일부 Python 스크립트는 Pillow를 사용한다. [Adobe SDK](https://developer.adobe.com/after-effects/)

Adobe SDK는 `Headers`가 들어 있는 `Examples` 디렉터리를 지정한다.

```powershell
.\tools\build.ps1 -AfterEffectsSDK 'C:\SDK\AfterEffectsSDK_CC2022\Examples'
```

출력은 `dist/Release/AExtendedScript.aex`다. 배포된 버전과 SHA-256은 사용자 안내에 기록했다. [설치 및 API](README.md) · [검증 환경](VERIFICATION.md) · [라이선스](../../../LICENSE)

실제 호스트에서는 단일 파일을 설치하고 AE의 빈 프로젝트에서 `tests/phase_f_release.jsx`를 실행해 캡처·명령 사전·컴포지션 API를 검사한다. 효과 쓰기 시험은 같은 방식으로 `tests/phase_e_curves.jsx`, `tests/phase_e_levels.jsx`, `tests/phase_e_hue_saturation.jsx`가 만드는 합성 컴포지션을 사용한다. 각 스크립트의 모드 변수로 정적 쓰기, 키 생성·수정, Undo/Redo 후 조회와 재열기의 단계를 선택할 수 있다.
