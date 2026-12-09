# 2026-12-09 · Ember Workbench 인수인계

- 저장소는 https://github.com/labspirit/vfx-texture-lab 이며 브랜치는 feature/vfx-study-studio다. 실행 파일은 Ember Workbench.exe, 편집기 배포 파일은 Workbench.html이다. 필요한 도구 버전, 클론, 설치, 실행, 빌드와 테스트 명령은 README.md에 있다. 필수 환경 변수와 API 키는 없다.
- 원본 0.77.3 설치 파일 정적 대조 결과와 잔여 차이는 [기능 비교표](studio/COMPARISON.md)에 있다. 이번 변경은 기본 회색 테마, 그래프/트랙 편집, 이미지·플로맵·DDS, 연기·불꽃·액체, 메시·UV·LOD·불리언·VAT, 자산 관리 및 .mvfx 부분 가져오기다.
- studio/native-project.mjs와 native-mesh.mjs는 원본 입력, combine.mjs와 mesh-tools.mjs는 메시 결합과 UV·LOD, fields.mjs와 image-lab.mjs는 플로맵과 입력 이미지, volume.mjs 및 liquid.mjs는 베이크를 담당한다. studio/settings.mjs에서 추가 속성과 구버전 기본값을 함께 관리한다.
- 이번 검증은 npm run build, npm test, npm run test:browser, studio/build-windows.ps1이다. 브라우저 테스트는 독립 헤드리스 브라우저에서 파일 URL을 사용한다. .qa/workbench-texture.png와 .qa/workbench-fracture.png는 해당 테스트의 화면이다. 네이티브 프로젝트 검사는 합성 입력을 사용한다.
- 다음 작업은 실제 .mvfx 기준 파일로 변환 차이를 측정하고, 추가 그래프 연산과 베지어 핸들·네이티브 애니메이션 트랙을 확장하며, Unity·Unreal 안에서 VAT·엔진 패키지를 재생해 확인하는 것이다.

# VFX Texture Lab 인수인계

이 파일을 읽고 기존 소스에서 작업을 계속한다. 기본 실행 파일은 **Ember.html**이며, 프로젝트 폴더 전체가 개발 원본이다.

## 현재 상태 — 2026-11-13

- 브라우저 단독 Canvas/WebGL 편집기. 외부 라이브러리와 서버 연결 없이 동작한다.
- 레퍼런스 소재 목록 117종/8개 분류에 기존 Stripe·Slash를 더한 119종. 소재 선택 순서는 레퍼런스를 따른다. 내부 인덱스는 이전 프리셋과 호환된다.
- 8개 레이어, 5개 합성 방식, 레이어 변환·노이즈·시드·반전, 렌더링된 레이어 전체의 극좌표 변환.
- 후처리 14종. 디렉셔널 블러 강도 0~64px/각도 -180~180도.
- 애니메이션 재생·FPS·길이·루프, 그라데이션, PNG/GIF/시트+JSON/노멀맵/채널 패킹 출력.
- 심리스 생성과 3×3 반복 보기는 독립 옵션. 반복 보기 토글은 줌과 이동을 유지한다.
- 휠 줌, 왼쪽·가운데 드래그 패닝, 화면 맞춤·100%, UI 80~140%와 양쪽 패널 폭 조절.
- 경계 표시 옵션은 테두리와 크기 표기를 숨긴다. 검색·분류·즐겨찾기·최근 사용 지원.

## 소스 구조

- catalog.js: 레퍼런스 분류/소재 이름, 추가 소재의 독립적인 수식.
- model.js: 소재 인덱스, 기본값, 프리셋 검증·구버전 변환, 노멀/패킹.
- renderer.js / post-shader.js: 레이어 이미지 → 극좌표·합성 → 후처리 출력.
- view.js / layout.js: 내보내기와 분리된 카메라·경계·반복 표시 및 UI 크기.
- app.js: UI·저장·실행취소·출력 바인딩.
- index.html / style.css: 화면. build.mjs가 Ember.html에 모두 묶는다.
- verify.mjs / .qa/: 자동 검사 및 실제 GPU 검사 페이지/결과.

## 검증과 한계

- 이전 기능 작업에서 실제 브라우저 GPU 검사 160/160 통과: 후처리/극좌표/타일링 41건 + 모든 소재의 비어 있지 않은 농도 출력 119건. 결과는 .qa/renderer-audit-result.json.
- 브라우저에서 검색·분류·즐겨찾기, 경계 숨김/새로고침 유지, UI 크기/패널 조절을 확인했다. preview-categories.jpg 참조.
- 117종은 이름·분류 목록을 맞춘 독립 구현이다. 원본과 픽셀 모양·세부 소재 파라미터가 완전히 같지는 않다. 현재 공통 소재 컨트롤은 반경·노이즈·왜곡 위주다.
- 프리셋 파일 업로드 자동화는 브라우저 확장의 파일 URL 접근 제한으로 끝까지 검증하지 못했다. 파싱/검증/저장 데이터는 별도 검사했다.
- 실제 GPU 검사는 소스가 바뀔 때 필요 범위에 맞춰 다시 실행한다. 이번 저장체계 설정이 이전 GPU 검사를 새로 실행한 것은 아니다.

## 이번 요청과 다음 작업

사용자는 컴퓨터·계정을 바꿔도 개발을 이어가고 로컬에도 계속 저장하기를 요청했다. 비공개 저장소 주소로 https://github.com/labspirit/vfx-texture-lab 를 제공했다.

- AGENTS.md: 다음 AI가 읽는 고정 작업 규칙.
- HANDOFF.md: 진행 상태. 기능 작업 완료 때 갱신한다.
- WORKLOG.md: 로컬 저장 스크립트가 체크포인트 시간·설명을 추가한다.
- scripts/checkpoint.mjs: 빌드 → 검증 → 변경 커밋 → 로컬 ZIP. --sync를 주면 origin에 push.
- PORTABILITY.md: 다른 컴퓨터에서 이어가는 방법.
- 로컬 Git main 브랜치를 초기화했고 origin을 위 저장소로 연결했다. 2026-11-13 GitHub main 첫 업로드와 재실행 시 Everything up-to-date를 확인했다.
- 로컬 체크포인트의 빌드·검증·커밋·ZIP 생성 및 변경 없는 재실행의 멱등성을 확인했다. ZIP을 별도 폴더에 풀어 build.mjs와 verify.mjs가 통과하는 것도 확인했다.
- 현재 미완료 기능 요청은 없다. 다음 사용자 요청을 받아 이 소스에서 이어간다.

## 다른 컴퓨터/계정의 첫 요청 예시

“AGENTS.md와 HANDOFF.md, README.md를 읽고 이 프로젝트를 이어서 작업해줘. 결과는 같은 폴더에 저장하고 작업이 끝나면 로컬 체크포인트와 원격 동기화를 해줘.”
