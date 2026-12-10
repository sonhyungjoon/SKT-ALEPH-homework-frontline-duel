# 이미지와 구현 출처

이 게임은 Girls’ Frontline 2: Exilium의 비공식 팬 프로토타입입니다. 캐릭터와 원작 이미지는 원저작권자에게 권리가 있습니다. 다음 원작 초상화 파일을 IOP Wiki에서 가져와 크기를 줄이고 PNG로 최적화했으며, 얼굴이나 의상 내용을 새로 생성하지 않았습니다.

| 인형 | 확인한 파일 페이지 | 원본 이미지 |
|---|---|---|
| 그로자 | [Groza S.png](https://iopwiki.com/wiki/File:Groza_S.png) | [PNG](https://iopwiki.com/images/3/3e/Groza_S.png) |
| 경구 | [Qiongjiu S.png](https://iopwiki.com/wiki/File:Qiongjiu_S.png) | [PNG](https://iopwiki.com/images/b/b1/Qiongjiu_S.png) |
| 토로로 | [Tololo S.png](https://iopwiki.com/wiki/File:Tololo_S.png) | [PNG](https://iopwiki.com/images/4/49/Tololo_S.png) |
| 수오미 | [Suomi (GFL2) S.png](https://iopwiki.com/wiki/File:Suomi_(GFL2)_S.png) | [PNG](https://iopwiki.com/images/3/3a/Suomi_%28GFL2%29_S.png) |

확인·다운로드: 2026-10-21. 원작 공식 사이트: https://gf2exilium.sunborngame.com/

초상화는 편성 카드, 캐릭터 상세 패널, 모드 선택에서 사용합니다. v1.3 전장에서는 아래의 원작 전신 이미지를 사용합니다. 전장 지형은 직접 작성한 3D 지오메트리이며 공식 음원·음성·3D 모델은 포함하지 않았습니다.

WebGL 구현 확인에 참고한 문서:

- [MDN: Creating 3D objects using WebGL](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/Tutorial/Creating_3D_objects_using_WebGL)
- [MDN: Lighting in WebGL](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/Tutorial/Lighting_in_WebGL)

게임 규칙·캐릭터 스킬의 조사 자료는 `RESEARCH.md`를 참조하세요.


## v1.3 전장 전신 아트

공식 캐릭터 소개에서 디자인을 확인하고 IOP Wiki의 기본 복장 전신 아트 PNG를 내려받았습니다. 얼굴·의상을 생성하거나 다시 그리지 않고 투명 여백 정리·리사이즈·아틀라스 배치만 적용했습니다. 원작 이미지 권리는 Sunborn / MICA Team 등 각 권리자에게 있습니다.

| 인형 | 전신 파일 | 다운로드 URL |
|---|---|---|
| 그로자 | Groza_Whole.png | https://www.iopwiki.com/images/2/24/Groza_Whole.png |
| 경구 | Qiongjiu_Whole.png | https://www.iopwiki.com/images/e/ee/Qiongjiu_Whole.png |
| 토로로 | Tololo_Whole.png | https://www.iopwiki.com/images/f/fc/Tololo_Whole.png |
| 수오미 | Suomi_(GFL2)_Whole.png | https://www.iopwiki.com/images/8/87/Suomi_%28GFL2%29_Whole.png |

디자인 확인: https://gf2.haoplay.com/en/roleinfo/allroles.html 및 그로자 `?role=3`, 경구 `?role=10`, 토로로 `?role=9`, 수오미 `?role=0` 공식 캐릭터 페이지. 확인일: 2026-10-21.

전신 아트를 3D 좌표의 화면 방향 평면에 표시하고 자체 코드로 이동 흔들림·반동·피격 반응을 더했습니다. 이 움직임은 원작 애니메이션 파일이나 Live2D 데이터가 아닙니다. 공식 게임 소스 코드나 추출된 리깅 모델은 사용하지 않았습니다.

## v1.4 추가 인형과 사운드

| 인형 | 확인한 파일 페이지 | 전신 원본 |
|---|---|---|
| 네메시스 | https://iopwiki.com/wiki/File:Nemesis_Whole.png | https://www.iopwiki.com/images/a/aa/Nemesis_Whole.png |
| 콜펜 | https://iopwiki.com/wiki/File:Colphne_Whole.png | https://www.iopwiki.com/images/5/51/Colphne_Whole.png |

확인·다운로드: 2026-10-21. 네메시스·콜펜의 UI 초상화는 별도의 원작 정사각형 초상화를 사용합니다. 원본 이미지의 저작권은 기존과 같이 원저작권자에게 있습니다.

사운드는 자체 Web Audio 노이즈·필터·오실레이터 합성입니다. 원작의 총성 녹음·음악·성우 음성은 사용하지 않았습니다.

## v1.4 초상화 수정

| 인형 | 초상화 파일 페이지 | 원본 이미지 |
|---|---|---|
| 네메시스 | https://iopwiki.com/wiki/File:Nemesis_S.png | https://www.iopwiki.com/images/3/37/Nemesis_S.png |
| 콜펜 | https://iopwiki.com/wiki/File:Colphne_S.png | https://www.iopwiki.com/images/6/68/Colphne_S.png |

512×512 원작 초상화를 기존 네 인형과 같은 384×384 PNG로 축소했습니다. 얼굴 비율과 원래 구도를 유지하며 편성 카드·상세 패널·출격 편성·개별 훈련 메뉴에서 공유합니다. 확인일: 2026-10-21.
