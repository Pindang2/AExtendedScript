# 0.9.1 명령 카탈로그

AE 26.5x89 영문 UI에서 결과까지 확인한 명령 22개다. 모든 명령은 활성 Composition 뷰어와 대기 중인 Render Queue를 요구한다. 선택이 필요한 행에서는 잠금이 해제된 레이어 하나를 선택한다. 동일한 셀 참조는 바로 위에 명시한 조건을 따른다. [검색과 실행 계약](API.md)


[English](COMMANDS.md)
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
