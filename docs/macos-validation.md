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

2026-12-28 KST. 기존 AE 27.0.1 세션에서 프로젝트가 깨끗한 빈 상태인지 확인한 뒤 **File → Scripts → Run Script File**로 개별 테스트 스크립트를 실행했다. 아래 직접 로드 단계에서는 AE를 재시작하거나 설치 폴더에 쓰지 않았다. 스크립트 파일/네트워크 쓰기 권한이 꺼져 있어 결과는 알림 창으로 확인했다.

- `tests/macos_external_object_probe.jsx`: `.bundle`과 `.plugin` **폴더 경로** 모두 단일 라이브러리로 로드됨. 세 Boolean 인자의 `TaggedData` 간격은 24바이트. 폴더 안의 Mach-O 경로 자체는 두 경우 모두 `IOError: I/O error`. `SoSharedLibDefs.h`의 C `long` 구조와 함께 Windows의 16바이트 및 macOS LP64의 24바이트 레이아웃을 분리한다.
- `tests/macos_product_external_object.jsx`: 실제 제품 번들이 `ExternalObject`로 로드됐다. 버전 `0.9.1`, Boolean 및 문자열 반환, 두 문자열과 Boolean 인자 호출, 미등록 AEGP의 거부 결과를 확인했다.
- 화면 근거: `out/host-evidence/abi-probe.webp`, `out/host-evidence/product-external-object.webp`.
### 임시 설치, 콜드 스타트 및 캡처

2026-12-28 KST. 사용자 승인 후 기존 AE 프로젝트가 미저장 변경 없는 빈 프로젝트인지 JSX로 확인했다. `/Applications/Adobe After Effects 2027/Plug-ins`에 기존 AExtendedScript가 없는 것을 확인하고 개발 번들만 복사했다. 공용 MediaCore 경로와 Adobe 로그인·권한 설정은 변경하지 않았다.

```sh
dest='/Applications/Adobe After Effects 2027/Plug-ins/AExtendedScript.plugin'
test ! -e "$dest" && test ! -L "$dest"
codesign --verify --strict out/macos/AExtendedScript.plugin
sudo -n ditto "$PWD/out/macos/AExtendedScript.plugin" "$dest"
codesign --verify --strict "$dest"
# AE 메뉴에서 종료하고 실제 프로세스 종료를 확인한 후:
open -a '/Applications/Adobe After Effects 2027/Adobe After Effects 2027.app'
```

- 콜드 스타트 두 번(PID 28205, 28983) 모두 `tests/macos_ae_startup_smoke.jsx` 통과. `appx.init`을 직접 부르기 전에 자동 등록을 확인했다. 설치한 `.plugin`을 `ExternalObject`로 열어 공유된 AEGP 상태 `{"state":"ready","attempts":1,"err":""}`와 빈 프로젝트의 읽기 전용 recent-comp 결과 `"0"`을 확인했다. 첫 로더 로그의 `Ignore` 문구와 달리 실제 AEGP 등록은 성공했다. 로그만으로 해당 메시지가 어느 로더 단계의 것인지는 단정하지 않는다.
- `tests/macos_ae_capture_smoke.jsx`는 깨끗한 일회용 컴포지션에서 8·16·32bpc 각각에 대해 Quarter `32×16` 및 Full `128×64` PNG Base64의 시그니처, 크기 및 RGBA8을 확인했다. 첫 실행에서는 ExtendScript 정규식 리터럴 안 `/` 이스케이프를 수정했다. 이어 스크립트 진행 창에서 `Viewer.setActive()`의 반환값을 필수 조건으로 잘못 취급한 부분을 수정한 뒤, 실제 캡처에서 활성 컴포지션 여부를 검증했다.
- 같은 테스트에서 `storeCurrentCompView()`로 한글 이름의 일회용 디렉터리에 Full PNG 3개를 썼다. 스크립트 파일/네트워크 쓰기 설정 변경 없이 성공했다. 아래 명령으로 FFmpeg에서 독립 디코드해 세 PNG 모두 전체 프레임 픽셀의 64×32 불투명 빨간 마커와 투명한 바깥 영역을 확인했다.

```sh
python3 tests/macos_ae_capture_pixels.py "$PWD/out/host-evidence/실제-캡처.MOcXqS"
```

- 테스트가 만든 일회용 프로젝트만 저장하지 않고 닫았다. AE 종료 뒤 임시 설치 번들을 `sudo -n mv "$dest" "$PWD/out/host-evidence/temporarily-installed-AExtendedScript.plugin"`으로 옮겨 AE 2027 플러그인 폴더를 원래 상태로 복원했다. 다시 열린 AE에서 깨끗한 빈 프로젝트와 자동 `appx` 부재를 확인하고 그대로 켜뒀다(`out/host-evidence/ae-restored.txt`). 10 GiB VM의 RAM 부족 경고는 보였지만 테스트 중 스왑 사용은 없었다.
- 증거: `out/host-evidence/{preflight.png,startup-first.png,startup-second.txt,startup-second.png,capture-host-final.txt,capture-host-final.png,pixel-verification.log,first-startup-loader.log,temporary-install.log,temporary-uninstall.log}`. 최종 빌드·단위/모의 테스트 명령과 결과는 `out/macos-host-final-regression.log`에 있다.

## 다음 작업

이번 실호스트 검증은 AE 27.0.1 arm64의 자동 등록 및 소형 합성 컴포지션 캡처에 한정된다. 모든 `appx` 호출, 큰 프레임, macOS 효과 모듈 쓰기 및 다른 AE 버전은 검증하지 않았다. 기존 Windows 호스트 빌드·언어·모듈 검증은 유지한다. AETOMATE의 macOS 인증 커넥터와 Keychain이 아직 없어 두 프로젝트의 실제 AE 연동은 별도 작업이다.
