# macOS arm64 포팅 검증

작업 기준: Dot의 Windows 작업 트리 아카이브(172개 파일), 로컬 기준 커밋 `4e730ed`. 원본은 그대로 보존했다. 공개 저장소의 특정 커밋과 동일하다고 가정하지 않는다. Adobe SDK 25.6의 `Examples` 일부를 별도 디렉터리에서 사용한다.

환경: Grok Build macOS 26.6.2 arm64 VM, Xcode 27.2 / macOS SDK 27.2, After Effects 27.0.1 arm64, 메모리 10GiB. 빌드의 macOS deployment target은 15.0이지만 설치·실행 확인 범위를 macOS 15로 넓힌 것은 아니다.

## 재현 및 실제 결과

작업본 루트 기준이다. `AE_SDK_EXAMPLES`를 현재 SDK 위치로 지정한다.

```sh
export AE_SDK_EXAMPLES=/Users/lume/AExtendedScript-handoff-20261228/sdk/Examples
cmake -S . -B out/macos -DCMAKE_BUILD_TYPE=Debug -DAE_SDK_EXAMPLES="$AE_SDK_EXAMPLES"
cmake --build out/macos --parallel 1
cmake --build out/macos --target AexAbiProbe --parallel 1
ctest --test-dir out/macos --output-on-failure --parallel 1 -V
node tests/wrapper_tests.js
node tests/app_command_tests.js
node tests/bootstrap_tests.js
node tests/macos_ae_capture_smoke_tests.js
python3 tests/macos_bundle_tests.py out/macos/AExtendedScript.plugin
xcrun vtool -show-build out/macos/AExtendedScript.plugin/Contents/MacOS/AExtendedScript
codesign --verify --strict out/macos/AExtendedScript.plugin
xcrun DeRez -only PiPL -useDF out/macos/AExtendedScript.plugin/Contents/Resources/AExtendedScript.rsrc
```

- Adobe SDK: `xcodebuild -project "$AE_SDK_EXAMPLES/AEGP/Commando/Mac/Commando.xcodeproj" -target Commando -configuration Debug -sdk macosx ARCHS=arm64 ONLY_ACTIVE_ARCH=YES MACOSX_DEPLOYMENT_TARGET=15.0 CODE_SIGNING_ALLOWED=NO SYMROOT="$PWD/out/mac-sdk/products" OBJROOT="$PWD/out/mac-sdk/objects" -jobs 1 build` 통과. `vtool`, `nm`, DeRez로 arm64 대상, `_EntryPointFunc`, `PiPL`의 `AEgx`·`ma64`를 확인했다. Commando를 AE에 설치하거나 로드하지 않았다.
- 제품: `out/macos/AExtendedScript.plugin` 빌드 통과. arm64 Mach-O, `minos 15.0`, 로컬 ad-hoc 서명, `PiPL`의 ARM64 진입점, 공개 심볼, 두 JSX 리소스의 바이트 일치를 확인했다. Windows VCXPROJ와 RC 파일은 변경하지 않았다.
- 네이티브: 코어 161개, 모의 AEGP 967개 검사 통과. 모의 AE가 한글과 공백이 있는 이름으로 복사한 **실제 번들**의 진입점과 idle/death 콜백을 호출해 부트스트랩 생명 주기를 검증했다.
- JSX: `wrapper_tests.js`, `app_command_tests.js`, `bootstrap_tests.js` 통과. 실제 번들에서 나온 부트스트랩으로 자동 래퍼 등록, 재초기화 및 실패 복구를 모의 테스트했다.
- PNG: macOS의 zlib로 straight RGBA를 인코딩한다. `ffmpeg -v error -i out/test-output/rgba.png -f rawvideo -pix_fmt rgba -`의 여섯 픽셀이 원본과 바이트 단위로 일치했다. 투명 픽셀의 숨은 RGB까지 유지됐다. 코어에서 한글 경로, 임시 파일을 통한 교체 및 읽기 전용 대상 보존을 검증했다. 실제 AE 프레임 캡처는 아직 미검증이다.

원본 로그: `out/macos-regression.log`, `out/macos-bundle-verification.log`, `out/macos-png-decode.log`, `out/mac-sdk/commando-build.log`. SDK, 로그, 개발 바이너리는 커밋 대상에서 제외했다.

## 실제 AE 호스트에서 확인한 범위

2026-12-28 KST. 기존 AE 27.0.1 세션에서 프로젝트가 깨끗한 빈 상태인지 확인한 뒤 **File → Scripts → Run Script File**로 개별 테스트 스크립트를 실행했다. 기존 앱을 재시작하거나 플러그인 설치 디렉터리에 쓰지 않았다. 앱의 스크립트 파일/네트워크 쓰기 권한은 꺼져 있었다. 결과를 파일로 기록하던 첫 시도는 이 설정에 막혔고, 설정 변경 없이 알림 창으로 결과를 확인했다.

- `tests/macos_external_object_probe.jsx`: `.bundle`과 `.plugin` **폴더 경로** 모두 단일 라이브러리로 로드됨. 세 Boolean 인자의 `TaggedData` 간격은 24바이트. 폴더 안의 Mach-O 경로 자체는 두 경우 모두 `IOError: I/O error`. `SoSharedLibDefs.h`의 C `long` 구조와 함께 Windows의 16바이트 및 macOS LP64의 24바이트 레이아웃을 분리한다.
- `tests/macos_product_external_object.jsx`: 실제 제품 번들이 `ExternalObject`로 로드됐다. 버전 `0.9.1`, Boolean 및 문자열 반환, 두 문자열과 Boolean 인자 호출, 미등록 AEGP의 거부 결과를 확인했다.
- 화면 근거: `out/host-evidence/abi-probe.webp`, `out/host-evidence/product-external-object.webp`.
- **미검증:** AE 시작 시 PiPL에 따른 자동 AEGP 검색 및 `EntryPointFunc` 호출, Idle Hook에서 등록된 호스트 상태를 ExternalObject와 공유하는지, 재시작 두 번의 자동 `appx` 등록, AE 컴포지션 캡처. 위 실사용 테스트는 파일 경로로 ExternalObject만 직접 열었으므로 이를 대체하지 않는다.

## 다음 작업

사용자 허락을 받고 AE 전용 `Plug-ins` 디렉터리에 이 개발판을 임시로 하나만 설치한다. 기존 플러그인과 사용자 프로젝트를 보존하고, AE를 재시작해 로드 로그를 확인한 뒤 `tests/macos_ae_startup_smoke.jsx`로 자동 `appx`·`isReady()`·읽기 전용 호출을 확인한다. 그 뒤 일회용 빈 프로젝트에서 `tests/macos_ae_capture_smoke.jsx`로 8/16/32bpc × Quarter/Full 캡처의 PNG 헤더와 크기를 확인한다. 이 스모크는 스크립트의 파일 쓰기 권한을 변경하지 않으며, 픽셀 수준 검증과 `storeCurrentCompView()`의 실제 호스트 쓰기 검증을 대체하지 않는다. 캡처 스모크 자체의 오류 감지·정리 분기는 모의 테스트를 통과했다 (`out/macos-capture-smoke-mock.log`). 기존 Windows 호스트 빌드·언어·모듈 검증을 유지한다. macOS 효과 모듈의 쓰기 경로와 기존 Windows 전용 JSX 조건을 해제하지 않았다.
