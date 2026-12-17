# Ember 작업 기록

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
