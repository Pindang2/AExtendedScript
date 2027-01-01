# AExtendedScript

> **Windows x64 · After Effects CC 2019 실험판** — 이 브랜치는 AE 16.x 영문판을 대상으로 합니다. [설치 방법과 검증 범위](docs/cc2019.md)를 먼저 확인해주세요.

After Effects의 ExtendScript에 몇 가지 기능을 추가해주는 플러그인(AEGP)입니다.

제가 만들던 익스텐션에서 컴포지션의 현재 프레임을 이미지로 받아올 일이 있었는데, 이왕 만드는 김에 다른 스크립트에서도 아래처럼 불러다 쓸 수 있게 해두었습니다.

```javascript
var preview = appx.getCurrentCompView();
```

`preview`에는 현재 프레임의 PNG 이미지를 Base64로 인코딩한 문자열이 들어갑니다.

1920×1080짜리 컴포지션을 Quarter로 놓고 작업 중이라면 480×270짜리 이미지가 나옵니다. 원본 크기로 받으시려면 Quarter로 놔둔 채로 `appx.getCurrentCompView(true)`로 호출해주세요.

## 설치

현재 1.0 릴리즈를 준비 중입니다. 테스트에 사용한 환경은 Windows x64, After Effects 2026 영문판(`26.5x89`, `en_US`)입니다.

After Effects를 종료하고 설치 폴더의 `Support Files\Plug-ins` 안에 `AExtendedScript.aex` 파일 하나만 넣어주세요. 다시 실행하면 기본 ExtendScript 엔진(`main`)에 `appx`가 자동으로 등록됩니다.

아래 코드를 `.jsx`로 저장해주세요. 컴포지션을 하나 열고 **File → Scripts → Run Script File**에서 방금 저장한 파일을 실행해보세요.

```javascript
var path = Folder.temp.fsName + "/AEX-" + new Date().getTime() + ".png";
var result = appx.storeCurrentCompView(path, true);
alert(result.success ? result.path : result.err);
```

현재 프레임이 임시 폴더에 PNG로 저장되고 파일 경로가 표시됩니다.

## 이펙트와 그라디언트

스크립트로 레이어에 Curves를 추가하는 건 간단한데, 막상 커브를 그리려고 보면 프로퍼티의 타입이 `CUSTOM_VALUE`라서 `setValue()`에 점의 좌표를 넣어줄 수가 없습니다.

그래서 `appx.effectManager`에 Curves의 제어점을 읽고 수정하는 기능을 추가했습니다. Levels에서 감마 값만 바꾸거나 Hue/Saturation에서 빨간색 계열의 채도만 낮추는 것도 가능합니다. 세 이펙트 모두 키프레임을 새로 찍거나 기존 키의 값을 읽고 수정할 수 있습니다.

그라디언트는 Shape Layer의 Gradient Fill과 Gradient Stroke를 지원하고, 이번에 Layer Styles의 Gradient Overlay도 추가했습니다. Gradient Overlay를 켜둔 상태에서 Colors 프로퍼티를 `appx.propertyManager.applyGradientPreset()`의 첫 번째 인자로 넘겨주세요.

색상과 불투명도를 지정하고 키프레임을 찍거나 수정하는 건 가능합니다만, 기존 그라디언트의 각 점에 어떤 값이 들어있는지 확인하려면 아직은 AEP 파일을 저장해서 따로 읽어와야 합니다.

## 기타 기능

| API | 용도 |
| --- | --- |
| `appx.propertyManager` | Slider, Angle, Checkbox 등 Expression Controls 구분과 값·키프레임·표현식 편집, Dropdown의 선택값과 메뉴 항목 변경 |
| `appx.appCommand` | 메뉴 이름으로 검색하고 별칭으로 실행 (현재 22개) |
| `appx.comp` | 마지막으로 사용한 컴포지션 찾기, 타임라인의 레이어명과 소스명 전환, Mode 열 표시 및 숨기기 |

## 향후 계획

개인적으로는 `CUSTOM_VALUE`로 되어 있는 프로퍼티들을 좀 더 다뤄보고 싶습니다. 다만 이펙트마다 값을 저장하는 방식이 달라서, 키 하나를 수정했을 때 앞뒤에 찍어둔 키까지 바뀌지는 않는지, 프로젝트를 저장하고 다시 열어도 제대로 렌더링되는지 일일이 확인해봐야 합니다.

때문에 일단은 제가 툴을 만들면서 필요한 이펙트부터 하나씩 추가하려고 합니다. 메뉴 명령이나 After Effects SDK에서만 제공하는 기능들도 그때그때 필요한 게 생기면 `appx`에 옮겨둘 생각입니다.

다른 분들도 각자 만드시는 툴에 가져다 쓰실 수 있도록 제가 작성한 코드는 MIT 라이선스로 공개하고, API 문서와 예제도 같이 올려두겠습니다.

## 개발 문서

- [Windows 소스 빌드](docs/release/ko/SOURCE.md) · [API 문서와 예제](docs/release/README.md)
- [Mac에서 작업 이어가기](docs/macos-handoff.md) · [macOS 포팅 계획](docs/macos-porting-plan.md)
