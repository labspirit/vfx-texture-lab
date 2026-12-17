# VFX Texture Lab 인수인계

이 파일을 읽고 기존 소스에서 작업을 계속한다. 기본 실행 파일은 **Ember.html**이며, 프로젝트 폴더 전체가 개발 원본이다.

## 2026-12-17 Slash Trail 수평 기본값

- Sharp Slash, Double Slash, Energy Slash의 검기 기울기 기본값을 0으로 바꿨다. d476948과 비교해 paths.js와 Ember.html은 세 기울기 값만 달라졌음을 확인했다. 윤곽, 날 밝기, 빛결, 기존 저장값은 그대로 유지한다.
- node build.mjs, node verify.mjs, Chrome WebGL 1,123/1,123 통과. 수평 기본값으로 날의 연속성과 갈래를 검사했다. 독립 실행 파일에서 기울기 초기화, JSON 재로드, 세 프리셋 1024×512 PNG 내보내기, 구형 검기 전환을 확인했다.
- 다음 작업에서 저장된 대각선 레이어를 수평으로 보려면 검기 기울기의 초기화 버튼을 사용한다. preview-slash.png는 1:1 출력 중앙 구간의 비교 이미지다.

## 2026-12-17 Slash Trail 윤곽과 빛결

- Sharp Slash, Double Slash, Energy Slash는 날과 빛결을 같은 대각선으로 생성한다. 날을 가로지르는 거리로 결마다 발광 시작점과 감쇠를 정하고, 날을 따라 길게 감쇠시킨다. 중앙의 흰 날은 계속 이어지며 앞쪽은 짧은 조각, 뒤쪽은 긴 갈래를 붙인다. 각 조각의 시작·최대 폭·끝을 독립적으로 두고 시드로 편차를 조정한다. Sharp Slash 기본 기울기는 1, 빛결 강도는 0.51이다.
- Slash에만 슬롯 62~65를 추가했다. 검기 기울기, 날 밝기, 빛결 강도, 이전 검기 사용 순이다. 기존 20·24·32·62개 값은 마지막 항목을 1로 채워 이전 수식으로 연다. 기본 프리셋 ID와 Profile, Width, Fade는 유지했다.
- node build.mjs, node verify.mjs 통과. Chrome WebGL 감사 1,123/1,123 통과. 256×256 Sharp Slash에서 빛결과 발광을 끈 뒤 중앙 구간의 최소 알파는 255였고, 날 뒤쪽 42개 열에서 갈래가 분리됐다. 빛결만 출력했을 때 기울기 1, -1, 0에서 날을 가로지르는 방향의 알파 변화량이 날을 따라간 방향의 6.84, 6.87, 5.10배였다. 독립 파일에서 세 프리셋 전환, 수치 초기화, JSON 재로드, 구형 검기 전환과 1024×512 PNG 출력을 확인했다.
- 기울기는 UV 기준이어서 직사각형에서는 각도가 달라진다. 다음 조정 시 preview-slash.png의 1:1 출력과 preview-paths.png의 4:1 출력을 비교한다.

## 2026-12-17 Trail 가로 꺾임

- 기존 가로 빛결의 별도 발광과 혼합을 제거했다. Trail 6개 모드 모두 높이별로 변형점의 X 위치를 정하고 원래 잔상 좌표를 역산한다. 강도 1에서도 Head, Length, Width, Fade, 파임, 접힘과 내부 결이 적용되며 칼날은 별도로 유지한다. Razor Echo의 두 봉우리는 Fade의 Twin 커브로 편집한다.
- 기존 슬롯 53~59와 소재 ID를 유지했다. 예전 빛결 사용 레이어는 새 변형 방식으로 열려 모습이 달라진다. Basic의 가로 꺾임과 세부 설정에서 변형점 수, 꺾임 폭, 양끝 이동, 미세 굴곡, 중심 X, 간격을 조정한다.
- node verify.mjs, Chrome localhost WebGL 1115/1115 통과. 6개 모드에서 잔상 제거 시 변형만으로 빛이 생기지 않고, 한 봉우리로 그린 Fade가 100%에서도 하나의 봉우리를 유지하며 이동하는지 검사했다. 단일 HTML에서 간격 자동 숨김, 실행 취소·다시 실행, 초기화, JSON 복원, Torn Sheet와 Razor Echo 1024×512 PNG를 확인했다. preview-warp.png와 preview-echo-editor.png 참고.
- 다음 검토 후보는 변형점을 미리보기에서 직접 이동하는 편집 방식과 미세 굴곡의 저해상도 샘플링이다.

## 2026-12-17 Trail 면 편집과 가로 빛결

- 6개 모드에 Head와 Length 커브, 방향 변형, 파임과 구멍, 경계 음영과 가로 빛결을 공통 적용했다. trail-shape.js에 면 조절부와 프리셋, 셰이더를 모았다. 길이 텍스처의 B와 A에 두 커브를 실었다. 기존 20·24·32개 값 배열은 새 설정을 보충한다.
- 기존 ID를 고정하고 213~218에 Soft Sweep, Curved Sweep, Organic Sweep, Torn Sheet, Energy Blade와 Beam Trail의 Razor Echo를 추가했다. 16개 생성기, 전체 191종, Trail 22종, Sword Trail 8종이다. 참고 이미지는 포함하지 않았다. preview-sweep.png, preview-blades.png, preview-echo.png, preview-shape-editor.png, preview-echo-editor.png 참고.
- node verify.mjs와 Chrome localhost WebGL 1102/1102 통과. 단일 Ember.html에서 모드 간 설정 유지, 두 커브 전환과 프리셋 선택, 파임 위치 및 실행 취소·다시 실행을 확인했다. 편집한 Head 커브를 JSON으로 저장 후 재로딩했고 Torn Sheet와 Razor Echo의 1024×512 PNG 출력을 확인했다.
- 방향 번짐을 켜면 픽셀당 면을 다섯 번 평가한다. 다음 검토 후보는 저사양 GPU에서 재생 중 샘플 수 조절과 8비트 Head·Length 커브를 고해상도에서 더 매끄럽게 만드는 것이다.

## 2026-12-17 공통 모드 선택, Trail 분기와 레이어 삭제

- 생성기 16개, 프리셋 185종을 공통 모드 목록으로 연결했다. 프리셋이 여러 개인 모드만 하위 선택기를 표시한다. 설정 유지는 기본 해제 상태이며 모드 전환 시 이름이 같은 수치와 호환 커브를 전달한다. 기존 독립 선택 방식으로 저장한 모드와 프리셋이 다르면 사용자 설정으로 표시한다.
- Trail 6개 모드에 갈래 수, 분기 시작, 형태 랜덤, 구불거림과 시드 다시 뽑기를 추가했다. Ghost는 막별 위상·폭·접힘과 투과량을 달리한다. Sword는 잔상과 칼날을 따로 합성한다. 20개 또는 24개 값의 이전 저장본은 갈래 수 1, 형태 랜덤과 구불거림 0으로 읽는다. 칼날 수식이 바뀌어 예전 Sword의 날은 다르게 보일 수 있다.
- Delete는 선택 레이어를 기존 삭제 버튼과 같은 방식으로 제거한다. 마지막 레이어, 편집 입력창, 커브, 대화상자, 키 반복과 조작 중인 상태는 제외한다.
- node verify.mjs에서 모든 모드 간 설정 전달과 저장 검증 통과. Chrome 단일 HTML에서 프리셋 185개를 모두 선택하고 모드별 필터링, 설정 유지, 형태 다시 뽑기, 레이어 삭제 및 실행 취소·다시 실행, 입력창과 커브 보호를 확인했다. localhost WebGL 검사 1030/1030 통과. preview-ghost-seeds.png, preview-sword-trail.png와 편집 화면 참고.
- 다음 검토 후보는 작은 출력에서 가는 갈래의 선명도와 구형 Sword 작업의 칼날 차이를 비교하는 것이다.

## 2026-12-17 Ghost Trail, Sword Trail, Lightning 편집

- Ghost Trail 3종은 막이 접히는 방향에 따라 폭과 밝기가 변하고 부드러운 가장자리가 겹치도록 바꿨다. 막 불투명도를 추가했다. Sword Trail은 기본 패널에 실루엣 관련 설정을 모으고 꼬리 길이, 폭 감쇠, 휘어짐을 추가했다.
- Electric에서 구형 6종을 제외하고 새 8개 모드를 유지했다. 생성기 16개, 프리셋 185종이다. 구형 ID는 그대로 읽고 이전 Trail과 새 번개의 저장 배열에 기본값 4개씩을 보충한다.
- Lightning, Fork Lightning, Arc, Arc Cluster, Stylized는 레이어 좌표 A·B를 미리보기에서 드래그하거나 수치로 조정한다. Web, Ring, Radial 및 극좌표에서는 위젯을 숨긴다. 후처리로 왜곡된 결과에서는 위젯과 보이는 끝이 다를 수 있다.
- node verify.mjs와 localhost Chrome WebGL 1015/1015 통과. 두 시점에 대각선·수직·역방향 끝점의 알파, 막 불투명도 0과 검날 실루엣 변화도 검사했다. 단일 HTML에서 양끝 드래그, 실행 취소·다시 실행, Esc, 초기화와 모드별 표시를 확인했다. preview-ghost-trail.png, preview-sword-controls.png, preview-lightning-widget.png 참고.
- 다음 작업 후보는 후처리 왜곡에 따른 위젯 위치 보정과 저해상도 Electric Web의 가는 선 품질 점검이다.

## 2026-12-17 직사각형, 길이 커브, Trail과 Electric

- 렌더 타깃, 레이어 캐시, 타일링, 후처리, 카메라, 이동 위젯과 내보내기에 가로·세로를 반영했다. resolution은 긴 변이고 dimensions가 없는 이전 프로젝트는 정사각형이다. 각 변 16~2048px, 긴 변 64px 이상이다. UV에 맞춰 늘어나므로 원형은 1:1이 적합하다.
- paths.js에 Trail 6개 모드 16종과 Electric 8개 모드를 ID 189~212로 추가했다. 라이브러리는 생성기 16개, 프리셋 191종이다. 기존 번개는 Legacy로 구분하고 새 Lightning에 주기적 다중 주파수 경로, 굵기·발광, 분기, 재점화와 성장을 적용했다. Width Curve와 Fade Curve는 새 Trail, Electric, 기존 Beams, Energy Wave의 8개 파형에서 공유한다.
- node verify.mjs와 localhost Chrome GPU 검사 1032/1032 통과. 단일 HTML에서 모드 전환, 커브 편집, 1024×256 PNG·노멀맵·패킹, 2048×512 4프레임 시트와 JSON, 128×32 GIF, 세로 미리보기와 직접 입력한 683×219 PNG를 확인했다. preview-paths.png와 preview-trail-editor.png 참고.
- 다음 검토 후보는 고주파 Electric Web의 가는 선을 저해상도에서도 더 선명하게 유지하는 처리와 비율 보정 옵션이다.

## 2026-12-17 Flow 생성기

- flow.js에 Filament, Silk, Marble, Wisps, Flow Web, Contour와 ID 181~188의 프리셋 8개를 추가했다. 기본 Silk Smoke는 주기적 흐름을 역추적해 겹친 실선과 막을 만든다. 프리셋과 모드 선택을 분리했다. 미리보기는 4/7/12단계, 출력은 12단계다.
- Curl Noise, Flow Turbulence, MarbleNoise를 Flow로 옮겼다. MetaBalls, Plasma, PlasmaV2, WaterTurbulence, 구형 Caustics는 기본 목록에서만 제외했다. 새 Caustics와 다른 계열의 Plasma Ring, Plasma Beam은 유지한다. 총 15개 생성기와 167개 프리셋이다.
- node verify.mjs와 Chrome localhost GPU 검사 864/864 통과. 독립 HTML에서 11개 Flow 항목, 모드 6개 전환과 초기화, 제외 항목과 남은 수면 모드를 확인했다. preview-flow-editor.png, preview-flow.png, preview-silk-smoke.png 참조.
- 작은 미리보기와 출력에서 미세 실선에 차이가 생길 수 있다. 다음 검토 대상은 고밀도 실선의 재생 중 깜빡임과 장치별 성능이다.

## 2026-12-17 생성기 라이브러리와 수면 집광

- 24개 카드를 14개 생성기로 통합했다. 기존 ID 0~176을 유지했다. 좌측 카드의 숫자로 해당 생성기의 프리셋만 열 수 있다. 기존 계열은 파라미터와 셰이더 선택에 계속 사용한다.
- Water → Surface Caustics에 Sunlit Pool, Silk Refraction, Turquoise Lagoon, Rippled Reef를 추가했다. 주기적 가중치와 두 겹의 흐름으로 밝은 선과 반투명 막을 만들며 폭을 해상도에 따라 보정한다. 색이 들어간 모드는 RGB에서 수면 전체를 확인할 수 있다. RGBA에는 투명도가 있다.
- node verify.mjs와 Chrome localhost GPU 822/822 통과. 단일 HTML에서 생성기 14개 각각의 프리셋 필터, 전체 164개, 수면 4개 모드와 컨트롤을 확인했다. preview-merged-library.png, preview-surface.png를 참고한다.
- 다음 후보는 Curl 흐름을 따라 실선과 막을 만드는 Flow Filaments이다. 제안 단계이며 아직 구현하지 않았다.

## 2026-12-17 절차적 노이즈와 Caustics 확장

- aquatic.js에 신규 ID 164~176을 추가했다. Noise 3종, Clouds 2종, Water 8종이며 총 24개 생성기와 160개 프리셋이다. Water 기본은 Swimming Pool이며 기존 Caustics ID와 수식은 보존했다.
- 공통 Flow / Curl과 주기형 공간·시간 좌표를 추가했다. 새 Water는 프로파일을 빛줄기 단면에 적용한다. 굴절은 파고의 헤시안으로 집광을 근사한다. 분산을 위해 RGB를 레이어 합성과 타일 패스에서 유지한다.
- node build.mjs, node verify.mjs와 Chrome localhost .qa/renderer-audit.html 798/798 통과. 신규 모드별 반 타일 이동, 루프, 단면, 색 분산과 공통 흐름을 검사했다. 단일 HTML에서 13개 선택과 값 변경·초기화, Caustics 검색 및 프로파일 반전을 확인했다. preview-water-noise.png와 preview-water-editor.png를 참고한다.
- Curl Noise 소재는 흑백으로 투영한다. 다음 확장 후보는 별도 RG 흐름 맵 출력과 고해상도 미세 집광선의 앤티앨리어싱이다.

## 2026-12-17 Fire 생성기 제거

- Fire 그룹의 Fire, Flame, Wild Flame, Torch, Flame Wall, Ghost Fire와 상단 불꽃 샘플을 기본 목록에서 제외했다. 24개 생성기와 147개 프리셋이 남았다. 다른 그룹의 Flame Ring, Energy Flame 및 Fire 색상 팔레트는 유지한다.
- node verify.mjs 및 Chrome localhost 렌더링 718/718 통과. 단일 HTML에서 Fire 검색과 샘플 제외, 24개 그룹·147개 프리셋, 숨긴 여섯 모드의 저장 형식 검증과 렌더링을 확인했다.
- 노이즈 추가는 제안 단계다. 기존 Noise 안에 방향성 Gabor와 Hybrid Multifractal을 넣고, 흐름장과 이류를 공통 기능으로 설계하는 방안을 검토한다.

## 2026-12-17 생성기 통합과 Grain 제거

- 기본 생성기를 39개에서 25개로 통합했다. 19개 모드를 기존 그룹의 프리셋으로 옮기고 Grain을 기본 목록에서 제외했다. 총 153개 프리셋이며 PixelNoise는 Noise에 있다. 세부 매핑은 README.md를 참고한다.
- generators.js에서 표시 그룹과 원래 파라미터·수식 계열을 구분한다. library.js의 모드 메뉴에서 계열별로 묶으며 다른 계열 선택 시 프리셋 기본값을 적용한다. 검색·즐겨찾기에서 일치하는 모드의 썸네일을 표시한다. 기존 Grain 저장본은 열 수 있다.
- Chrome에서 기존과 새 153개 프리셋을 96×96, 시간 0과 0.37에서 렌더링해 RGBA 해시 306개가 일치했다. node verify.mjs, Chrome localhost WebGL 748/748 통과. 실제 화면에서 16개 이동 모드의 검색·전환, Petals 검색과 Flower 즐겨찾기, 두 탭의 Grain 제외를 확인했다. preview-merged-library.png에 기록했다.
- 이 통합은 생성기 카드와 모드 단위다. 고유 파라미터와 움직임이 다른 수식은 보존했다. 다음 회귀 점검은 여러 레이어를 조합한 기존 프로젝트다.

## 2026-12-17 가는 광선 전용 프로파일과 Beams 정리

- Beams 11개 모드에서 전체 빔과 가는 광선의 단면을 각각 편집한다. 새 Spotlight 계열은 가는 광선을 기본 활성화하고 Sharp 커브를 사용한다. 나머지 모드와 기존 18·23개 값의 저장본은 가는 선 강도 0으로 시작한다.
- 별도 rayProfile을 저장한다. 렌더러는 광선 커브의 누적 면적을 사용해 픽셀보다 얇은 선을 표시한다. 가는 선 강도, 수, 폭, 중심 집중과 기존 랜덤 설정으로 분포를 조절한다.
- GodRay와 LaserBeam을 기본 모드 및 검색 목록에서 제거했다. 예전 저장 파일의 ID와 공식은 유지한다. 현재 39개 그룹과 154개 프리셋이다.
- node verify.mjs와 Chrome localhost WebGL 751/751 통과. 단일 HTML에서 제외 소재 검색, 두 프로파일의 독립 편집·반전·실행 취소·재로딩·초기화와 512×512 PNG 출력을 확인했다. preview-fine-rays.png의 윗줄은 강도 0과 새 기본값, 아랫줄은 Fan Rays와 Focus Beam이다. preview-fine-editor.png는 실제 편집기다.
- 광선이 많은 경우 작은 미리보기에서 가는 선이 약해 보일 수 있다. 다음 측정 대상은 고밀도 광선의 4K 출력 성능이다.

## 2026-12-17 빛줄기 랜덤 설정

- 단면 기반 Beams 11종에 랜덤 강도와 간격·굵기·밝기·길이 편차를 추가했다. 빛줄기 다시 뽑기는 시드를 변경하고 강도가 0이면 활성화한다. 좌우가 독립적이며 광원과 방향은 고정한다.
- 각도별 이웃 광선만 계산하며 프레임에 따라 난수를 새로 만들지 않는다. 스포트라이트 4종은 기본 활성화, 나머지 7종과 이전 18개 값의 저장본은 강도 0이다. 기존 GodRay와 LaserBeam은 별도 수식을 유지한다.
- node verify.mjs, Chrome localhost 렌더링 746/746 통과. 시드 재현성, 초기 강도 0에서 다시 뽑기, 실행 취소·다시 실행, 재로딩, 수직 방향, 512×512 PNG 출력을 확인했다. preview-ray-random.png의 두 행은 Spotlight와 Fan Rays, 첫 열은 강도 0이다. preview-ray-controls.png는 실제 편집기다.
- 고밀도 광선은 작은 미리보기에서 얇게 보일 수 있다. 다음 점검 대상은 최대 광선 밀도에서의 고해상도 애니메이션 성능이다.

## 2026-12-17 수직 스포트라이트와 커브 반전

- Beams 앞에 Spotlight, Fan Rays, Focus Beam, Wide Wash를 추가했다. 상단 광원의 반경과 여백, 확산각, 길이, 광선 밀도·대비를 조절한다. 기존 소재 ID를 유지하기 위해 별도 Spotlight 셰이더를 Beams 메뉴에 연결했다. 총 39그룹 156프리셋이다.
- 새 빔은 방향 0°가 기본이다. Soft Beam, Mist Cone, Plasma Beam, Ribbon Beam, Laser Core의 기본 기울기와 휘어짐도 0으로 변경했다. 기존 저장본 방향과 레이어 회전은 보존한다.
- 공통 Profile Curve에 좌우(X)·상하(Y) 반전 버튼을 추가했다. node verify.mjs에서 커브 좌표, 두 번 반전, LUT 출력 확인. Chrome WebGL 735/735 통과. 단일 HTML에서 네 모드 방향, 비대칭 커브 양축 반전, 실행 취소·다시 실행, 새로고침 복원, 초기화, 512×512 PNG 출력 확인.
- preview-spotlights.png 및 preview-spotlight-editor.png 참고. 대칭 커브는 좌우 반전 시 외형이 같다. 다음 점검은 고해상도 다중 레이어에서의 성능이다.

## 2026-12-17 Fire, Ripple, Spiral, Beams 개선

- energy-effects.js에 18개 설정과 단면 커브를 쓰는 프리셋을 그룹마다 4종 추가했다. Fire는 위로 흐르고 갈라지는 불꽃, Ripple은 각 파면의 나이에 따른 감쇠, Spiral은 중심 감김과 팔 단면을 조절한다.
- 새 Beams는 한 단면이 진행 방향을 따라 확산하는 방식이다. 기본 모드는 Soft Beam이며 기존 여러 광선 모드와 ID는 유지한다. 생성기에서 그룹 이름을 정확히 검색해도 새 기본 모드가 열린다.
- Particles의 Bokeh, Shimmer, Speckle, SparkBurst와 Crack은 생성기·프리셋에서 제외했다. 기존 레이어를 열 수 있도록 ID와 수식을 유지했다. 현재 39개 그룹과 152개 프리셋이다.
- node verify.mjs, Chrome localhost WebGL 711/711 통과. 단일 HTML에서 모드 16종 전환, 기존 모드 복귀, 제외 소재 검색, 실행 취소, 커브 저장과 재로딩, 512×512 PNG 출력을 확인했다. preview-flow-comparison.png, preview-flow-effects.png, preview-soft-beam-editor.png 참조.
- Auto에서는 새 불꽃·파문·나선에 Offset Blend, 빔에 Axis + Fade를 쓴다. 가장자리 밝기는 혼합 또는 감쇠될 수 있다. 다음 점검 대상은 파문 수를 최대로 높였을 때의 4K 성능이다.

## 2026-12-17 단면 커브를 사용하는 이펙트 17종

- energy-effects.js의 네 수식을 기존 Ring, Radial Burst, Electric, Beams 그룹에 연결했다. 링 8종, 나머지 각 3종을 더해 41개 그룹에 프리셋 141종이다. 기존 ID와 수식은 남겨두고 새 프리셋을 각 그룹 앞에 배치했다.
- 각 모드에 18개 설정과 단면 커브를 적용했다. 번개는 본선에서 독립적으로 갈라지고 링은 각도에 따라 끊김과 안팎의 감쇠가 변한다. 새 링·방사광의 Auto는 Offset Blend를 사용한다. 전기·빔은 방향에 따라 Axis + Fade의 감쇠 축을 정한다.
- node verify.mjs 통과. Chrome localhost WebGL 검사에서 Tile Lock 경계 7건을 고친 뒤 630/630 통과했다. 단일 HTML에서 새 모드 17종 전환과 기존 모드 복귀, 슬라이더 실행 취소, 내 소재 저장·새로고침 후 커브 복원, 512×512 PNG 출력을 확인했다.
- preview-energy-comparison.png는 기존 4종과 새 기본값 비교, preview-energy-effects.png는 신규 17종과 기존 3종, preview-ring-editor.png는 편집기 화면이다.
- 공간 심리스는 가장자리의 잔광을 섞거나 감쇠시킨다. 다중 레이어 4K 성능은 별도 측정하지 않았다. 다음 후보는 Fire와 Ripple의 단면 제어다.

## 2026-12-17 Energy Wave 간격과 번짐 개선

- Energy Wave 기본 파형을 두 줄로 조정했다. 주기적인 좌표 왜곡과 두 크기의 노이즈로 피크 간격과 끊김을 변화시킨다. 단면 커브 주변을 가중 평균해 파형 방향을 따라 부드럽게 퍼지도록 했다.
- 피크 · 감쇠 · 번짐에 불규칙성(0.96)과 가로 번짐(0.76)을 추가했다. 이전 16개 값의 저장본은 두 값을 0으로 보완한다. 다른 7개 모드의 기본 설정은 유지했다.
- node verify.mjs와 Chrome localhost 렌더링 검사 528/528 통과. 새 슬라이더 두 개의 초기화를 확인했다. preview-wave-comparison.png 왼쪽은 이전 설정, 오른쪽은 새 기본값이다.
- 다음 후보는 EnergyRing의 각도별 끊김과 반경 방향 번짐이다. 이번 변경에서는 다른 소재의 외형을 수정하지 않았다.

## 2026-12-17 Energy Wave와 공통 Profile Curve

- energy-wave.js에 절차적 파형 8개 모드와 16개 설정을 추가했다. 기본 모드는 시드 35와 비대칭 단면으로 가로로 뻗는 피크를 만든다. 기존 Pulse와 구별하기 위해 새 모드는 Wave Pulse로 표시한다.
- profile.js에서 레이어마다 2~16개 제어점과 6개 커브 프리셋을 편집한다. 그래프와 WebGL이 동일한 256개 샘플을 쓴다. 일반 소재에서는 입력 밝기를 변환하고 파형에서는 단면에 적용한다.
- BevelSquare, Matrix, Slash는 기본 목록에서 제외했다. 저장 파일 호환을 위해 기존 ID와 수식은 유지한다. 현재 41개 그룹, 124개 프리셋이다.
- node verify.mjs와 Chrome WebGL 검사 526/526 통과. 실제 Chrome에서 모드 전환, 점 추가·드래그·삭제, 실행 취소와 다시 실행, 새로고침 복원, 초기화와 512×512 PNG 출력을 확인했다. preview-energy-wave.png와 preview-wave-modes.png 참고.
- 참고 이미지의 형태를 절차적으로 근사한다. Tile Lock 사용 시 파형 방향이 90° 단위로 제한된다. 다음 확인 대상은 다중 레이어 4K 내보내기 성능이다.

## 2026-12-17 A안 편집기 적용

- 실제 Ember.html에 왼쪽 라이브러리, 중앙 뷰포트와 타임라인, 오른쪽 레이어와 속성 탭을 적용했다. T 또는 소재 버튼으로 라이브러리를 접고 연다. 폭과 접힘 상태는 ember-ui-layout-v2로 브라우저에 저장한다. 이전 UI 배율과 폭은 새 기본값으로 시작한다.
- 피벗과 좌표 변환은 변형 탭, 선택 레이어 움직임과 재생 길이는 애니메이션 탭으로 모았다. 프리셋은 파일 메뉴에 있다. 렌더링 수식이나 프로젝트 데이터 형식은 변경하지 않았다.
- node build.mjs와 node verify.mjs 통과. Chrome에서 1440, 1100, 900, 768, 390px 및 1100px의 UI 140% 배치를 확인했다. 라이브러리 검색어·스크롤 유지, 접힘 복원, 레이어 편집, 변형 도구 탭, 심리스, 색상, 후처리, 재생, PNG 512px를 확인했다. preview-workspace.png와 preview-focus.png는 에너지 링 샘플, preview-folded.png는 반복 보기다.
- 840px 이하에서는 세로로 배치한다. 실제 터치 기기 및 모든 내보내기 형식의 재검증은 남아 있다. 다음으로 실제 작업에서 패널 폭과 단축키 편의성을 점검할 수 있다.

## 2026-12-17 블렌더 스타일 UI 배치 시안

- ui-blender-preview.html은 Ember.html과 분리된 오프라인 시안이다. A 기본 작업형, B 하단 라이브러리, C 캔버스 집중형을 상단 버튼이나 A/B/C로 전환한다. ui-blender-a.png, ui-blender-b.png, ui-blender-c.png에 각각 캡처했다.
- 소재 선택은 라이브러리, 레이어와 속성은 같은 패널, 보기와 채널은 뷰포트, 재생은 타임라인, 해상도와 내보내기는 헤더에 모았다. 기본 제안은 A다.
- Chrome에서 1440×900, 1100×720, 900×720의 패널 너비와 검색, 선택, 변형 탭, 레이어 추가를 점검했다. 텍스처와 조작은 배치 확인용 예시다. 실제 저장, 내보내기, 전체 생성기와 효과는 연결하지 않았다. 다음 단계는 사용자가 고른 배치를 실제 편집기에 적용하는 것이다.

## 2026-12-17 Tile Lock과 노이즈·패턴 경계

- 공간 심리스에서 Tile Lock 기본 켬. 기존 저장 데이터에 설정이 없어도 켜지며 자유 변형값은 유지한다. 순환 이동, 90° 회전, 축별 정수 반복, 체커·벽돌·직조 등의 주기를 보정한다.
- 지원 소재는 Auto에서 주기 생성으로 처리한다. 노이즈 격자와 왜곡을 순환하고 픽셀 중심을 샘플링해 마지막 픽셀에 첫 픽셀이 복제되지 않는다. 노멀맵 이웃도 같은 주기로 읽는다. 반복 화면은 단일 패턴으로 채우고 외곽선만 그린다.
- 빌드와 verify.mjs, Chrome 493/493 통과. 기존 끝점 일치 검사는 잠금 해제 상태로 유지했다. 잠금 시 42개 소재에서 경계와 내부로 옮긴 동일 구간의 밝기·기울기를 비교했고 6개 노이즈는 내부 대비 경계 변화량도 검사했다. 3×3 화면 preview-tile-lock.png, 잠금 전환, 이동 위젯, 512px PNG 확인.
- 일부 수동 방식, 극좌표, 비주기적 후처리나 혼합 장면은 경계 보정을 사용한다. 다음으로 복합 장면의 후처리별 경계 품질과 엔진 내 밉맵 표시를 점검할 수 있다.

## 2026-12-17 GPU 캐시와 주기적 3D 노이즈

- 메인과 썸네일 버퍼를 분리하고 레이어별 GPU 텍스처와 합성 결과를 재사용한다. 동일 타깃의 최종 출력도 재사용한다. 변경 단계별 작업 횟수는 renderer.stats로 확인한다.
- PerlinNoise, FbmNoise, Smoke, Cloud에 smoothNoise 옵션을 추가했다. 신규 기본값은 켬, 이전 데이터에 키가 없으면 기존 수식 유지. 5차 보간과 정규화, 시간 심리스에서 주기적 3D 노이즈를 사용한다. 동적 워프와 Simplex, Value는 기존 시간 혼합을 사용한다.
- node build.mjs, node verify.mjs, Chrome WebGL 445/445 통과. 96px 경계 정밀도 문제 수정 후 추가 4조건에서 경계 오차 0. 고급 노이즈 UI 설정 복원 확인. preview-noise.png 참고.
- 256px 5레이어에서 원 반경만 12번 변경한 렌더링 3회 중앙값은 전체 재생성 29.2ms, 캐시 사용 13.6ms. 레이어 생성 60→12회. 장치와 장면에 따라 다르며 전체 UI 시간은 미포함.
- 해상도 변경이나 레이어 순서 변경은 재생성을 유발할 수 있다. 다음 단계는 Smoke, Fire, Ring의 외곽과 내부 밀도, 발광 조절 확장 검토다.

## 2026-12-17 빠른 테스트용 미리보기

- 전역 설정에서 미리보기 상한 128px, 256px(기본), 원본을 선택한다. 브라우저에만 기억하며 출력 해상도와 뷰 좌표는 유지한다. 타임라인 입력은 화면 갱신마다 한 번 처리한다.
- 보이는 카드만 유휴 시간에 하나씩 렌더링한다. 효과를 끈 경우 경량 셰이더를 쓰고 전체 후처리 셰이더는 첫 사용에 컴파일한다.
- 빌드, verify.mjs, Chrome WebGL 423/423 통과. 로컬 Chrome에서 첫 preview 그리기까지 기존 약 9초, 변경 후 3.1~3.4초. 미리보기 전환 및 128px 설정 복원, 512px PNG 확인. preview-fast.png 참고.
- 첫 효과 활성화 시 컴파일 지연이 있을 수 있다. 저해상도에서는 가는 선과 픽셀 기반 효과가 달라지므로 최종 검수는 원본 모드로 한다. 다음 측정은 복잡한 작업에서 첫 효과 적용과 드래그 응답을 구분한다.

## 2026-12-17 텍스처 중심 보정

- 레이어 스크롤 기본값을 양축 0으로 통일했다. 이전 프리셋의 scrollX/Y는 파일 호환을 위해 보존하며 두 렌더링 경로 모두 무시한다. 수동 오프셋과 소재 자체 애니메이션은 유지한다.
- 빌드 및 verify.mjs 통과. Chrome GPU 검사 423/423 통과. 128px Circle에서 scrollY 0.2 복원 시 중간 프레임 중심 Y가 89.6에서 64로 수정됐다. 다섯 시점 모두 중심 (64,64), 수동 이동 후 (80,80) 확인. preview-centered.png 참고.
- 기존 작업에서 의도한 스크롤도 비활성화된다. 추후 스크롤 UI를 복구할 경우 명시적인 활성화 옵션을 추가한다.

## 2026-12-17 생성기 라이브러리

- 119개 기존 ID를 유지하며 43개 생성기로 분류했다. generators.js는 그룹과 입력 규격, generator-shader.js는 공통 처리와 소재별 추가 수식, library.js는 검색·사용자 저장을 담당한다. HexGridRadial은 Grid에 포함했다.
- 생성기별 모드는 공통 이름인 기본값을 이어받고, 프리셋 버튼은 원래 소재 기본값을 적용한다. 내 소재는 브라우저 저장소 ember-layer-presets-v1에 레이어 단위로 저장한다. 전체 프로젝트 JSON에도 mods가 들어간다.
- 이전 Git 버전과 새 버전의 119개 기본 소재를 Chrome에서 64px, 정규화 시간 0.25로 렌더링해 PNG 119개 일치를 확인했다. node verify.mjs 및 WebGL 423/423 통과. 모드 변경 중 제거된 입력의 blur 처리 오류를 수정하고 407개 기본 입력, 즐겨찾기, 반경 승계, 그룹 초기화·실행 취소, 사용자 프리셋 새로고침 복원, PNG 생성, 390px 화면 폭을 확인했다. 화면은 preview-generators.png다.
- 추가 검증 대상은 복잡한 다중 레이어, 큰 해상도에서의 연산 비용, 모든 조절값 조합이다. 내 소재는 PC 간 자동 동기화되지 않는다.

## 2026-12-17 공간·시간 심리스

- 오른쪽 패널의 공간 심리스와 시간 심리스를 독립 설정으로 추가했다. 레이어마다 Auto와 수동 8종을 지원한다. 반복 축과 횟수, XY 연결, 블렌드, 감쇠, 도형 이동 순환, 1·3·5·9배 미리보기와 경계 강조를 제공한다. Transform 스크롤 조절부는 숨겼으며 이전 데이터는 유지한다.
- 모델과 시트 JSON은 설정을 보존한다. 기존 심리스 프리셋에는 Offset Blend를 배정한다. 시간 심리스는 한 주기 차이의 두 시점을 혼합한다. 빠른 움직임에서 잔상이 보일 수 있다. 4D Torus는 기존 소재에 4차원 주기 노이즈 변형과 경계 혼합을 적용한다.
- node verify.mjs 및 Chrome .qa/renderer-audit.html 407/407 통과. 119종 Auto의 양쪽 경계와 시간 0·1 비교, 수동 방식, 도형 순환 및 Fire 루프 근접 검사를 포함한다. 3×3 강조 보기와 Mirror 설정 복원, X축 2회·시간 심리스에서 PNG/GIF/시트+JSON/노멀/패킹 생성을 확인했다. 스크린샷은 preview-tiling.png다.
- 다음 점검은 2048px 다중 레이어의 재생 성능과 빠른 이동에서의 전환 구간 화질이다.

## 2026-12-17 소재 수식과 변환 위젯

- REA 분석 ev_3d1313a951f254d8ef5f9d39a6cc9f42db3f32ce1d567d408140b20c6adc1904. TextureCreate 공개 번들의 기본값, 범위와 간격 407개를 parameters.js에 정리했다. shapes.js, patterns.js, fields.js에 117종을 독립적으로 구현하고 WebGL 프로그램을 8종씩 묶어 재사용한다. 기존 프리셋은 values가 없으면 이전 셰이더를 사용한다.
- Chrome에서 117종을 기본값과 시간 0으로 각각 512px 렌더링하고 64×64 축소 알파를 대조했다. 90종은 완전히 일치했고, 전체에서 가장 큰 소재별 평균 절대 차이는 0.017578125/255였다. 전체 해상도와 시간·파라미터 조합 전부에 대한 일치 여부는 미검증이다.
- 개별 값 변경과 초기화 407건, 이동·90도 회전·균등 확대, 새로고침 후 Fire 강도 복구, 512px PNG의 위젯 표시 전후 바이트 일치와 강도 변경 후 차이를 확인했다. node verify.mjs와 .qa/renderer-audit.html 277/277 통과. 화면은 preview-procedural.png에 있다.
- 다음 검증은 애니메이션 프레임별 출력과 파라미터 극값의 원본 비교다.

## 2026-12-17 TextureCreate 편집 화면

- [참조 페이지](https://gameanimation.info/texture-create/)의 HTML과 JS를 REA로 정적 분석했다. 요약 ID는 ev_3d4b572ab84e5bd77895c3c727a9c33e1e4997d633744eb8c67ad6847ddceae7이다. Chrome 1440×900 화면을 비교해 독립 구현했다.
- Ember.html에서 신규 작업은 Circle 1개로 시작한다. 기존 자동 저장 및 예전 Circle 프리셋은 이전 수식으로 복원한다. 새 Circle은 반경, 부드러움, 감쇠를 사용한다. 기존 에너지 링은 샘플에서 선택한다.
- 1100px 이상에서는 소재 119종을 별도 4열 패널에 배치했다. 검색과 즐겨찾기, 접기, 색 정지점 드래그, 12개 팔레트를 제공한다.
- node verify.mjs 통과. Chrome에서 검색, 하단 소재 선택, 레이어 추가와 실행 취소, 512px PNG 다운로드, 390px 뷰포트 문서 폭, WebGL 160/160을 확인했다. 화면은 preview-dock.png에 있다.
- 남은 차이와 다음 작업은 소재별 전용 슬라이더와 렌더링 수식의 일대일 비교, 원본 프리셋 호환성 검증이다. 외부 MeshCreate 연동과 광고는 포함하지 않았다. 배포 방식은 로컬 단일 HTML이다.

## 이전 상태 — 2026-11-13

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
