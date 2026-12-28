# 라이선스 및 기술 출처

[Languages](../README.md)

AExtendedScript 자체 코드와 동봉 문서는 MIT 라이선스를 따릅니다. 전체 사용 조건은 패키지의 `LICENSE.txt` 또는 소스 묶음의 `LICENSE`에 있습니다. [MIT 라이선스](https://opensource.org/license/mit)

| 항목 | 사용 범위 |
| --- | --- |
| Adobe After Effects C++ SDK | 빌드 시 설치된 Adobe 헤더를 참조합니다. 배포 파일에는 플러그인과 자체 문서가 들어갑니다. SDK 원본과 예제를 별도로 제공하는 곳은 Adobe 개발자 페이지입니다. [Adobe SDK](https://developer.adobe.com/after-effects/) |
| Adobe ExtendScript Toolkit | 공개 ExternalObject ABI 명세를 참조해 사용하는 타입만 선언했습니다. [Adobe ExtendScript 자료](https://github.com/Adobe-CEP/CEP-Resources/tree/master/ExtendScript-Toolkit) |
| Microsoft C++ 런타임 | Windows용 MSVC v14 런타임에 동적으로 연결합니다. x64 Redistributable은 Microsoft 공식 배포본을 사용합니다. [Microsoft 런타임 안내](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist/) |
| py-aep | 공개 AEP 포맷 설명을 참고했습니다. 네이티브 코덱을 AE 라이브 값과 별도로 대조했습니다. [고정 커밋의 포맷 설명](https://github.com/forticheprod/py-aep/blob/c22246b3b4bcc8bed39954089680566d7d655eeb/docs/file_format.md#L4742-L5214) · [py-aep 라이선스](https://github.com/forticheprod/py-aep/blob/c22246b3b4bcc8bed39954089680566d7d655eeb/LICENSE) |

공개 소스 묶음에는 이 프로젝트의 소스, 빌드 스크립트, 합성 데이터 생성 테스트와 사용 문서를 담았습니다. 이전 Curves 연구 아카이브, 내부 기획서, AEP 파일, 개발 로그 및 외부 프로그램은 로컬 검증 자료입니다.
