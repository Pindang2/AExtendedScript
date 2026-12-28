# appx.appCommand 0.3.0

After Effects 2026 `26.5x89`, 영문 UI `en_US`, Windows x64용 명령 22개입니다. Windows 11 25H2에서 각 메뉴 ID를 조회하고, 설치된 `.aex`가 자동 등록한 API로 실행한 뒤 실제 프로젝트 상태를 관찰했습니다. [검증 기록](validation.md#2026-11-25--계획-b-명령-사전)

## 사용

```javascript
var commands = appx.appCommand;
var matches = commands.search("fit comp");
for (var i = 0; i < matches.length; i++) {
    $.writeln(matches[i].alias + " | " + matches[i].name);
}

try {
    var result = commands.run("layer.fitToComp");
    $.writeln(result.status); // dispatched
} catch (error) {
    $.writeln(error.code + " | " + error.message);
}
```

모든 명령에는 활성 컴포지션, 포커스된 Composition 뷰어, 렌더링 중이 아닌 Render Queue가 필요합니다. 도구에서 대상을 정한 경우 `comp.openInViewer().setActive()`로 그 컴포지션을 먼저 활성화할 수 있습니다. 레이어나 키프레임 선택은 AE에서 설정한 상태를 사용합니다.

### `search(query)`

문자열을 받아 검색 결과 배열을 반환합니다. 영문 표시명과 별칭에 ASCII 대소문자를 무시한 부분 문자열 검색을 적용합니다. 공백과 구두점으로 나눈 모든 검색어가 같은 항목에 들어 있어야 합니다. 빈 문자열이나 공백만 있는 문자열은 전체 목록을 반환합니다. 일치하는 항목이 없으면 빈 배열을 반환합니다.

| 필드 | 의미 |
| --- | --- |
| `alias`, `name` | `run()`에 전달하는 별칭과 AE 영문 메뉴 표시명 |
| `id`, `backend` | 해당 환경에서 확인한 메뉴 ID와 실행 함수 `app.executeCommand` |
| `build`, `language`, `platform` | 검증 범위 `26.5x89`, `en_US`, `Windows x64` |
| `prerequisite`, `evidence` | 실행 전제조건과 기준 테스트에서 관찰한 결과 |
| `available`, `blockedBy` | 현재 API 검사 통과 여부와 차단 오류 코드. 통과하면 `true`와 `null` |

검색은 프로젝트를 변경하지 않습니다. 미지원 환경에서도 항목과 차단 사유를 조회할 수 있습니다. `available`은 조회 시점의 전제조건을 나타냅니다. AE 메뉴의 활성 상태나 작업 완료 여부는 JSX에서 이 값으로 확인할 수 없습니다.

### `run(alias)`

대소문자가 일치하는 별칭을 받아 조건을 다시 검사하고, 등록된 ID를 AE에 전달합니다. 성공 시 `{ alias, id, backend, status: "dispatched" }`를 반환합니다. 이 반환값은 `app.executeCommand(id)`가 예외 없이 반환했다는 뜻입니다. 호출자가 작업 결과를 확인해야 할 때는 관심 상태를 읽습니다. 예를 들어 `layer.split`은 레이어 수와 구간을, `comp.addToRenderQueue`는 큐 항목을 확인합니다.

오류는 `code`, `message`가 있는 ES3 `Error`입니다. 별칭을 처리하다 발생한 오류에는 `alias`도 들어 있습니다. 별칭 확인 후 환경, 전제조건, 실행 순서로 검사합니다.

| `code` | 발생 조건 |
| --- | --- |
| `INVALID_ARGUMENT` | 검색어가 문자열이 아니거나, 실행 인수가 비어 있거나 문자열이 아님 |
| `UNKNOWN_COMMAND` | 등록되지 않은 별칭 |
| `UNSUPPORTED_BUILD` | 다른 AE 빌드, Windows x64 이외의 플랫폼 또는 AE 렌더 엔진 |
| `UNSUPPORTED_LANGUAGE` | 다른 AE UI 언어 |
| `PRECONDITION_FAILED` | 뷰어, 큐, 선택, CTI 또는 명령별 조건을 충족하지 못함 |
| `COMMAND_EXECUTION_FAILED` | AE가 명령 전달 중 예외를 던짐 |

## 첫 릴리스 카탈로그

아래 전제조건은 공통 조건에 추가로 적용됩니다. 선택이 필요한 행에서는 잠금이 해제된 레이어 하나를 선택합니다. 표의 관찰 결과는 설치된 플러그인의 실제 검증 장면에서 확인한 값입니다.

| 별칭 | AE 표시명 | ID | 추가 전제조건 | 관찰 결과 |
| --- | --- | ---: | --- | --- |
| `comp.addToRenderQueue` | Add to Render Queue | 2161 | — | 활성 컴포지션이 큐에 추가됨 |
| `comp.trimToWorkArea` | Trim Comp to Work Area | 2360 | 컴포지션보다 짧은 작업 영역 | 1–3초 작업 영역에서 길이 4초가 2초로 변경 |
| `layer.newNull` | Null Object | 2767 | — | Null 레이어 추가 |
| `layer.newShape` | Shape Layer | 3736 | — | Shape 레이어 추가 |
| `layer.newAdjustment` | Adjustment Layer | 2279 | — | Adjustment 레이어 추가 |
| `layer.split` | Split Layer | 2158 | 레이어 구간 안에 CTI를 배치 | 1.5초가 두 레이어의 경계가 됨 |
| `layer.fitToComp` | Fit to Comp | 2156 | 비디오가 있는 2D 푸티지 또는 프리컴프 레이어 | 80×60 솔리드가 320×180 컴포지션에서 400%, 300%로 변경 |
| `layer.fitToCompWidth` | Fit to Comp Width | 2732 | 위와 동일 | X/Y 각각 400%로 변경 |
| `layer.fitToCompHeight` | Fit to Comp Height | 2733 | 위와 동일 | X/Y 각각 300%로 변경 |
| `layer.centerAnchor` | Center Anchor Point in Layer Content | 10312 | 위와 동일 | 80×60 솔리드의 앵커가 (0, 0)에서 (40, 30)으로 이동 |
| `layer.toggleGuide` | Guide Layer | 3081 | 비디오가 있는 AV 레이어 | Guide 스위치 켜짐 |
| `layer.toggleShy` | Shy | 2113 | 레이어 선택 | Shy 스위치 켜짐 |
| `layer.enableTimeRemap` | Enable Time Remapping | 2153 | 시간 리매핑을 켤 수 있고 현재 꺼져 있는 레이어 | 프리컴프에 리매핑과 경계 키 2개 생성 |
| `layer.reverseTime` | Time-Reverse Layer | 2135 | 위와 동일 | 프리컴프의 Stretch 100%가 −100%로 변경 |
| `layer.freezeFrame` | Freeze Frame | 3695 | 위 조건에 더해 레이어 구간 안에 CTI를 배치 | 두 컴포지션 시각에서 1.5초 소스 프레임 유지 |
| `mask.new` | New Mask | 2367 | 마스크를 추가할 수 있는 AV 레이어 | 마스크 1개 생성 |
| `mask.removeAll` | Remove All Masks | 2369 | 기존 마스크가 있는 AV 레이어 | 마스크 수가 1개에서 0개로 감소 |
| `text.createShapes` | Create Shapes from Text | 3781 | 빈 문자열이 아닌 텍스트 레이어 | 글리프 윤곽 Shape 레이어 생성 및 원본 숨김 |
| `keyframe.easyEase` | Easy Ease | 2509 | Bezier 보간을 지원하는 키 선택 | Opacity 키 양방향의 영향도가 33.33%로 변경 |
| `keyframe.easyEaseIn` | Easy Ease In | 2510 | 위와 동일 | 들어오는 방향의 영향도가 33.33%로 변경 |
| `keyframe.easyEaseOut` | Easy Ease Out | 2511 | 위와 동일 | 나가는 방향의 영향도가 33.33%로 변경 |
| `keyframe.toggleHold` | Toggle Hold Keyframe | 2226 | Hold 보간을 지원하는 키 선택 | 첫 키가 Hold로 바뀌고 키 사이에서 Opacity 25 유지 |

기준 환경에서 `app.findMenuCommandId(name)`로 ID를 확인한 뒤 고정했습니다. 실행 시에는 검증된 ID만 사용합니다. `Composition Settings...`는 실제 AE에서 모달을 열어 이번 목록에서 제외했습니다. `Motion Blur`는 명령 전달 후 검증 장면에서 레이어 스위치 변경을 확인하지 못해 목록에서 제외했습니다. 공개 AEGP Command Suite의 `AEGP_DoCommand`는 이후 JSX 경로로 검증할 수 없는 명령을 위한 후보입니다. [카탈로그 소스](../scripts/AppCommand.jsx) · [실제 AE 검사](../tests/phase_b_commands.jsx)
