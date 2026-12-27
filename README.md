# AExtendedScript

After Effects에서 스크립트로 레이어에 Curves를 추가하는 건 간단합니다. 그런데 정작 그래프에 찍어놓은 점 하나를 옮기려고 하면 `CUSTOM_VALUE`에서 막히게 됩니다.

**AExtendedScript**는 이런 작업들을 기존에 쓰던 JSX에서 할 수 있도록 만든 After Effects용 플러그인(AEGP)입니다. `AExtendedScript.aex` 하나만 설치하면 `app`을 쓰듯이 `appx`를 바로 가져다 쓰실 수 있습니다.

## 처음엔 프레임 한 장이 필요했습니다

제가 만들던 Extension에서 컴포지션의 현재 프레임을 이미지로 가져올 일이 있었습니다. 이왕 만드는 김에 다른 툴에서도 한 줄이면 가져다 쓸 수 있게 해두자 싶었습니다.

```javascript
var preview = appx.getCurrentCompView();
```

이렇게 하면 타임라인에서 현재 보고 있는 프레임을 PNG로 렌더링해서 Base64 문자열로 돌려줍니다. 프리뷰 해상도를 Half나 Quarter로 내려놓은 상태에서 원본 크기의 이미지가 필요하다면 괄호 안에 `true`를 넣어주시면 됩니다.

파일로 저장하고 싶을 때는 아래처럼 쓰시면 됩니다.

```javascript
var path = Folder.temp.fsName + "/AEX-" + new Date().getTime() + ".png";
var result = appx.storeCurrentCompView(path, true);
alert(result.success ? result.path : result.err);
```

## 지금은 이런 작업도 할 수 있습니다

- **Curves, Levels, Hue/Saturation**에서 제어점이나 감마, 특정 색상 범위의 채도 등을 읽고 바꿀 수 있습니다. 원하는 시간에 키프레임을 찍거나 이미 찍혀 있는 키의 값만 수정할 수도 있습니다.
- **Shape의 Gradient Fill과 Gradient Stroke**에 색상과 불투명도 Stop을 지정하고 키프레임을 편집할 수 있습니다. 1.0에서는 레이어에 추가해둔 **Gradient Overlay**가 켜져 있으면 같은 방식으로 편집할 수 있습니다. 현재 Stop 값은 프로젝트를 저장한 뒤 AEP에서 읽을 수 있습니다.
- **Expression Controls**의 Slider, Angle, Checkbox, Dropdown 등을 구분하고 값과 키프레임, 표현식을 다룰 수 있습니다. Dropdown은 선택값과 메뉴 항목을 각각 바꿀 수 있습니다.
- **메뉴 명령**은 이름으로 검색하고 별칭으로 실행할 수 있습니다. 현재 22개 명령을 확인했습니다. 가장 최근에 사용한 컴포지션을 찾거나 타임라인의 레이어명과 소스명 표시를 전환하는 기능도 있습니다.

## 설치하고 실행해보기

현재 **1.0 릴리스를 준비 중**입니다. 지금까지 동작을 확인한 환경은 Windows x64, After Effects 2026 `26.5x89` 영문판(`en_US`)입니다.

1. After Effects를 종료하고 설치 폴더의 `Support Files\Plug-ins` 안에 `AExtendedScript.aex`를 복사해주세요.
2. After Effects를 다시 실행한 다음 컴포지션을 열고 저장할 프레임으로 이동해주세요.
3. 위의 파일 저장 예제를 `.jsx`로 저장하고 **File → Scripts → Run Script File**에서 실행해주세요. 임시 폴더에 PNG가 저장되고 파일 경로가 표시됩니다.

별도의 Startup 스크립트를 설치할 필요는 없습니다. AE의 기본 ExtendScript 엔진인 `main`에서 `appx`가 자동으로 등록됩니다.

## 앞으로는

같은 `CUSTOM_VALUE`라고 해도 Curves에 찍어놓은 점과 Hue/Saturation에서 지정한 색상 범위는 값을 저장하는 방식부터 다릅니다. 때문에 앞으로도 제가 툴을 만들면서 필요했던 이펙트부터 하나씩 지원해 나가려고 합니다.

키프레임 하나를 수정했다면 해당 프레임이 제대로 렌더링되는지, 앞뒤에 찍어놓은 키는 그대로인지, 실행 취소를 하거나 프로젝트를 저장하고 다시 열었을 때도 문제가 없는지까지 확인한 뒤에 추가할 생각입니다.

메뉴 명령도 실제로 실행해본 것부터 늘려가고, After Effects SDK에서 제공하는 기능 중 JSX에서도 쓸 일이 많은 것들을 `appx`에 옮겨오려고 합니다.

다른 분들도 각자 만드시는 툴에 가져다 쓰실 수 있도록 제가 작성한 코드는 MIT 라이선스로 공개하고, API 문서와 사용 예제도 함께 올릴 예정입니다.
