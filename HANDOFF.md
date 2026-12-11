# 2026-12-12 · 생성 메뉴, 절차형 타일과 기체 출력

- 저장소 [labspirit/vfx-texture-lab](https://github.com/labspirit/vfx-texture-lab)의 `feature/vfx-study-studio` 브랜치를 사용한다. 클론, 설치, 도구 버전, 빌드, 실행, 테스트 및 선택 변수 `CHROME_PATH`는 README에 있다. Windows에서 `Ember Workbench.exe`와 같은 폴더의 `Workbench.html`을 사용한다.
- `studio/generator-ui.mjs`는 왼쪽 추가 메뉴와 모듈별 필드, `procedural.mjs`는 9개 모듈의 반복 좌표와 렌더링, `tiling.mjs`는 경계 검사를 담당한다. 썸네일과 결과 모두 생성기에서 계산한다. 생성기 데이터는 네이티브 단독·레이어·노드와 키 트랙으로 저장한다.
- 평면 기체의 방출 모양·시간·간격과 장애물, 방향별 산란과 6방향 채널, 시트 끝 프레임과 전체 내보내기 해상도를 수정했다. `npm run build`, `npm test`, `npm run test:browser`와 설치본 비교 5개 스크립트의 조건은 [비교 기록](studio/COMPARISON.md)에 정리했다.
- 다음 작업은 나머지 그레인·직조·도형 모듈의 전용 옵션, 설치본에만 있는 생성기와 레시피, 내보내기 패널 세부 구성, 액체의 얇은 막과 반사·불투명도다. 원본과 전체가 일치하지 않는다. 설치본 파일과 개인 작업 데이터는 저장소에 포함하지 않는다.

# 2026-12-10 · 재질, 유체, 복합 광택 프레임 대조

- `Ember Workbench.exe`가 같은 폴더의 `Workbench.html`을 실행한다. 저장소와 브랜치, 클론 명령, Node·npm 버전, 빌드·테스트·실행, 선택적 `CHROME_PATH`는 README에 있다. 추가 필수 환경 변수는 없다.
- 자연 재질은 주기적 그래디언트 노이즈와 보로노이 셀로 계산한다. 특징 세기·선명도·디테일 트랙과 사용자 그라디언트가 렌더에 적용된다. `animated-effects.mjs`는 마스크·노멀·효과 후 이미지를 합성하고 `map-filters.mjs`에서 높이 기반 노멀을 생성한다. 그래프의 이미지 입력은 각각 원본 PNG·JPEG·WebP를 보관한다.
- `planar-gas.mjs`는 평면 기체 수송과 압력 투영, `liquid-particles.mjs`는 입자·격자 사이의 질량·운동량 전달, `liquid-surface.mjs`는 시퀀스 전체 카메라 맞춤과 수면 투영을 담당한다. 기존 볼륨 뷰의 방향별 조명과 복수 액체 방출에는 복셀 경로를 사용한다.
- 0.77.3 대조는 `node studio/compare-frames.mjs`로 재현한다. 48×48에서 37개 조건별로 24장씩 검사하고 되감은 유체 프레임을 재검증한다. [수정 전후 지표와 남은 차이](studio/COMPARISON.md)에 기준 커밋과 CSV를 기록했다. 일반 검증은 `npm run build`, `npm test`, `npm run test:browser`다.
- 다음 검증 대상은 고해상도에서 액체의 가는 물막과 반사광, 여러 방출기와 장애물이 함께 있는 프로젝트, 기체의 방향별 조명 출력이다.

# 2026-12-10 · 효과 노드, 재질·유체 출력, 세부 창

- 실행기는 `Ember Workbench.exe`이며 편집 화면은 함께 배포하는 `Workbench.html`이다. 저장소 주소, 클론, 도구 버전, 실행·빌드 방법과 선택 환경 변수 `CHROME_PATH`는 README에 있다.
- `animated-effects.mjs`, `effect-fields.mjs`와 네이티브 프로젝트 입출력에서 scatter·shine·time을 처리한다. `natural-material.mjs`는 자연 재질 11종을 생성하고 `native-volume.mjs`와 `volume-inspector.mjs`는 유체의 원본 단위와 렌더링 설정을 다룬다.
- `npm run build`, `npm test`, `npm run test:browser`로 개발본을 검사한다. 설치본 대조는 `node studio/compare-effects.mjs`와 `node studio/compare-details.mjs`로 재현한다. 수정한 파일을 0.77.3 판독기가 경고 없이 읽었으며, 세 해상도에서 세부 창 11개의 경계와 제목줄을 대조했다. 자세한 조건은 [비교 기록](studio/COMPARISON.md)에 있다.
- 후속 작업은 자연 재질의 세부 무늬, 유체 시퀀스와 복합 광택의 픽셀 차이를 줄이고 실제 프로젝트의 조합 및 대화상자 내부 상태를 추가 대조하는 것이다.

# 2026-12-10 · 그래프 편집과 에셋 왕복

- 실행 파일은 `Ember Workbench.exe`다. 같은 폴더의 `Workbench.html`을 읽는다. 저장소·브랜치·다른 PC에서의 클론·도구 버전·빌드·테스트 방법은 README에 있다. 신규 필수 환경 변수는 없다.
- `mesh-ops.mjs` 및 `network-*.mjs`가 36개 원본 메시 연산의 포트, 곡선·표면 생성, 변형과 파괴, 정점·핸들 편집을 담당한다. `map-filters.mjs`는 높이 기반 노멀·플로우, 거리장, 리맵, 균등화를 처리한다. 기존 출력별 맵 내보내기와 별개로 이 연산들을 텍스처 그래프 안에서 연결할 수 있다.
- `layer-stack.mjs`, `layer-native.mjs`는 텍스처 레이어 순서와 기본 합성, 원본 레이어 식별자와 외부 필드를 처리한다. `png-recipe.mjs`, `recipe-gallery.mjs`는 PNG 메타데이터 및 에셋 참조 병합을 처리한다.
- `npm run build`로 배포본을 다시 생성한다. `npm test`에는 36종 그래프 생성, 구멍 있는 단면의 면적, 여섯 파괴 패턴, 8·16비트 맵, 레이어와 PNG 레시피 왕복이 포함된다. `npm run test:browser`에는 별 돌출, 핸들 좌표 편집, 레이어 조작, 갤러리 저장·재가져오기, Ember 확장 데이터 없이 다시 열기가 포함된다. 두 방향 PNG 메타데이터 호환 검사는 0.77.3 설치본의 판독·기록 함수를 별도로 사용했다.
- `multi-texture.mjs`는 8개 입력의 레이어 스택, RGBA 패킹, 마스크 합성, 배경을 처리한다. 위상 정렬·저장·재가져오기에서 이름 있는 각 입력의 연결을 보존한다.
- 남은 대조 대상은 텍스처 그래프의 scatter·shine·time 연산과 원본 재질·유체 셰이더 출력이다. 일부 메시 연산도 고급 옵션별 정점·UV 결과를 원본과 대조해야 한다. [확인한 범위와 화면](studio/COMPARISON.md)

# 2026-12-09 · maxVFX Gen 0.77.3 화면 대조

- 실행 파일은 `Ember Workbench.exe`, 편집기 배포본은 `Workbench.html`이다. 실행기와 HTML을 같은 폴더에 둔다. 브랜치는 `feature/vfx-study-studio`다. 저장소 주소, 클론 명령, 실행·빌드·검증 및 `CHROME_PATH` 설정은 README.md에 있다.
- `studio/editor-ui.mjs`, `editor.css`, `templates.mjs`가 시작 화면·툴바·에셋 목록·인스펙터·뷰포트·타임라인 UI를 담당한다. `trail.mjs`는 검기 매개변수, `preview-inspection.mjs`는 압축과 밉 미리보기, `engine-folder.mjs`는 사용자가 고른 출력 폴더를 다룬다.
- 설치본의 웹 화면을 격리된 Chromium에서 표시해 좌표와 캡처를 대조했다. 1280×800, 1440×960, 1920×1080에서 기본 편집기의 여섯 영역이 일치한다. 1440×960에서 시작 창은 (250,175)에 놓이며 940×611px이다. 원본 이미지와 구현 이미지, 재현 명령, 검증 범위는 [비교 기록](studio/COMPARISON.md)에 있다.
- 단위·포맷 검증은 `npm test`, 오프라인 UI와 파일 검증은 `npm run test:browser`, 설치본 대조는 `node studio/compare-screen.mjs`로 진행한다. 브라우저 테스트는 파일 핸들을 대역으로 공급해 같은 파일에 쓰는 경로를 검사한다.
- 남은 검증은 원본과 독립 렌더러의 재질·유체 프레임 대조, 복잡한 상용 프로젝트의 모든 매개변수 왕복, Unity/Unreal 편집기 내부 재생이다. 그래프·시트 도구와 세부 대화상자도 기본 편집기처럼 원본 상태별 좌표 표본을 추가하는 것이 다음 작업이다.

# 2026-12-09 · 작업창과 .mvfx 왕복

- 현재 브랜치는 feature/vfx-study-studio다. 실행, 클론, 도구 버전, 빌드·테스트, 선택적 CHROME_PATH는 README.md에 있다. 필수 환경 변수는 없다.
- 좌측 자산, 중앙 뷰포트·그래프·타임라인, 우측 인스펙터 배치와 회색 UI를 적용했다. 콘텐츠 팔레트와 3D 조명을 복원했다. preview-worker.mjs를 빌드 시 Workbench.html에 포함하며 미리보기 품질은 자동·1024·2048이다.
- spline.mjs는 핸들과 실제 곡선, fluid-sources.mjs는 복수 방출, filters.mjs·resample.mjs는 픽셀 필터, mesh-network.mjs는 메시 그래프, curves.mjs와 track-editor.mjs는 보간·타임라인을 담당한다. native-project.mjs·native-fields.mjs·native-save.mjs는 원본 메타데이터, 그래프, 키트랙을 읽고 쓰며, Ember 전용 상태는 서명과 함께 확장 필드에 저장한다.
- npm run build, npm test, npm run test:browser를 실행한다. 새 workspace-check.mjs는 베지어, 두 종류의 유체 솔버, 필터의 부분 렌더, 네이티브 파일 변환, 외부 변경 판별을 검사한다. 브라우저 검사에는 패널 폭과 실제 2048×1024 캔버스, .mvfx 다운로드 후 재입력, 메시 노드·핸들·시간 키 조작이 포함된다.
- 0.77.3 설치본의 파일 판독기와 직렬화기를 격리해 시험한 결과와 한계는 [기능 비교표](studio/COMPARISON.md)에 있다. 다음 검증 대상은 여러 그래프·엔진 재질을 포함한 실작업 파일과 원본 렌더 간의 정량 비교다.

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
