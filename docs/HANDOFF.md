# Ember 작업 기록

## 2026-12-17 TextureCreate 편집 화면

- [참조 페이지](https://gameanimation.info/texture-create/)의 HTML과 JS를 REA로 정적 분석했다. 요약 ID는 ev_3d4b572ab84e5bd77895c3c727a9c33e1e4997d633744eb8c67ad6847ddceae7이다. Chrome 1440×900 화면을 비교해 독립 구현했다.
- Ember.html에서 신규 작업은 Circle 1개로 시작한다. 기존 자동 저장 및 예전 Circle 프리셋은 이전 수식으로 복원한다. 새 Circle은 반경, 부드러움, 감쇠를 사용한다. 기존 에너지 링은 샘플에서 선택한다.
- 1100px 이상에서는 소재 119종을 별도 4열 패널에 배치했다. 검색과 즐겨찾기, 접기, 색 정지점 드래그, 12개 팔레트를 제공한다.
- node verify.mjs 통과. Chrome에서 검색, 하단 소재 선택, 레이어 추가와 실행 취소, 512px PNG 다운로드, 390px 뷰포트 문서 폭, WebGL 160/160을 확인했다. 화면은 preview-dock.png에 있다.
- 남은 차이와 다음 작업은 소재별 전용 슬라이더와 렌더링 수식의 일대일 비교, 원본 프리셋 호환성 검증이다. 외부 MeshCreate 연동과 광고는 포함하지 않았다. 배포 방식은 로컬 단일 HTML이다.
