# appx.comp 0.4.0

`appx.comp`는 도구 패널에서 최근 작업한 컴포지션을 찾고, 지정한 컴포지션의 타임라인 표시를 읽거나 설정합니다. AE 26.5x89 영문 UI(`en_US)), Windows 11 25H2 x64의 `main` ExtendScript 엔진에서 검증했습니다. 단일 `.aex`에서 자동 등록됩니다. [검증 기록](validation.md#2026-11-25--계획-c-컴포지션-api)

## 작업 예제

레이어 검사 도구의 버튼이 눌리면 AE가 기억한 최근 컴포지션을 찾고, 타임라인에 레이어 별칭과 블렌드 모드 열을 표시할 수 있습니다.

```javascript
var target = appx.comp.getMostRecentlyUsed();
if (target) {
    appx.comp.setShowLayerNames(target, true);
    appx.comp.setShowBlendModes(target, true);
}
```

프로젝트 패널에서 다른 항목을 선택해도 조회 기준은 AE가 기억한 최근 컴포지션입니다. 사용자가 도구에서 대상 컴포지션을 명시했다면 그 `CompItem`을 표시 함수에 넘기면 됩니다.

## 함수

| 호출 | 반환값 | SDK 경로 |
| --- | --- | --- |
| `getMostRecentlyUsed()` | AE가 반환한 최근 컴포지션의 `CompItem`. 대상이 없으면 `null` | `AEGP_GetMostRecentlyUsedComp`, `AEGP_GetItemFromComp`, `AEGP_GetItemID` |
| `getShowLayerNames(comp)` | `true`면 Layer Name, `false`면 Source Name | `AEGP_GetShowLayerNameOrSourceName` |
| `setShowLayerNames(comp, show)` | 다시 읽어 확인한 표시 상태. `show`는 위와 같은 의미의 불리언 | `AEGP_SetShowLayerNameOrSourceName` 뒤 조회 |
| `getShowBlendModes(comp)` | 타임라인의 Mode 열이 보이면 `true` | `AEGP_GetShowBlendModes` |
| `setShowBlendModes(comp, show)` | 다시 읽어 확인한 Mode 열 표시 상태. `show`는 불리언 | `AEGP_SetShowBlendModes` 뒤 조회 |

### 대상과 수명

최근 사용 조회는 AEGP의 Item ID를 현재 프로젝트에서 `Project.itemByID()`로 해석합니다. 동명이 있는 컴포지션도 구분합니다. 반환값은 AE의 기존 `CompItem`이므로 삭제하거나 프로젝트를 교체하면 수명이 끝납니다. 표시 함수는 현재 프로젝트의 유효한 `CompItem`을 요구합니다. 네이티브 호출마다 현재 프로젝트에서 ID를 다시 확인하며, 프로젝트·아이템·컴포지션 핸들은 호출 안에서만 사용합니다. AE 소유 핸들은 호출자가 해제할 필요가 없으며 SDK Suite와 브리지 문자열은 호출이 끝나면 해제됩니다.

### 타임라인과 Undo

네 개의 표시 함수는 호출 시 대상 컴포지션을 열 수 있습니다. 실제 AE에서 두 조회 함수 각각이 닫힌 타임라인을 열었고, 설정 함수가 Layer Name과 Source Name을 전환하고 Mode 열을 표시하거나 숨기는 것을 확인했습니다. 레이어의 `name`, 소스와 `blendingMode` 값은 그대로였습니다. [Adobe 타임라인 열 설명](https://helpx.adobe.com/after-effects/desktop/work-with-layers/manage-layers/layers.html)

기준 환경에서 표시 설정은 Undo 항목을 만들지 않았습니다. Undo/Redo가 앞서 만든 Opacity 편집을 되돌리고 다시 적용하는 동안 표시 설정은 유지됐습니다. 도구가 원래 표시를 복원해야 한다면 처음에 불리언을 읽어 두었다가 설정 함수로 복원합니다. 설정 함수가 값을 적용한 뒤 확인 과정에서 실패하면 예외가 나더라도 타임라인이 열리거나 값이 바뀌었을 수 있습니다.

### 예외

실패 시 `code`와 `message`를 가진 ExtendScript `Error`를 던집니다.

| 코드 | 의미 |
| --- | --- |
| `INVALID_ARGUMENT` | 인수 개수나 형식이 다름 |
| `COMP_NOT_FOUND` | 삭제된 컴포지션, 다른 프로젝트의 컴포지션 또는 현재 프로젝트에서 해석할 수 없는 최근 컴포지션 |
| `UNSUPPORTED_BUILD` | 데스크톱 AE 26.5x89 및 Windows x64 범위 밖 |
| `UNSUPPORTED_LANGUAGE` | UI 언어가 `en_US`가 아님 |
| `PRECONDITION_FAILED` | Render Queue 렌더링 중 타임라인 표시 함수 호출 |
| `BRIDGE_UNAVAILABLE` | 네이티브 브리지를 열 수 없거나 0.4.0 함수가 없음 |
| `NATIVE_OPERATION_FAILED` | SDK 호출 실패, 적용 값 불일치 또는 유효하지 않은 네이티브 반환값 |

도구에서 버전이나 `typeof appx.comp.getMostRecentlyUsed`를 확인해 기능의 등록 여부를 알 수 있습니다. 호스트 지원 범위와 구체적인 실행 조건은 호출 시 검사합니다.
