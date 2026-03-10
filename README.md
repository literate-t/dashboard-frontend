# 차량 관제 포트폴리오

## 목적

- OpenStreetMap에서 다운받은 교대역 인근의 도로 정보 추출
- 추출된 도로 정보를 따라 큐브가 최단거리로 이동
  - 길 찾기 알고리즘 적용
- 다량의 큐브를 관리하면서 렌더링 최적화
  - 동일한 물체의 경우 DrawCall을 줄일 수 있는 InstancedMesh 사용
- 서버의 병렬 처리(`Java`의 병렬 스트림)
  - 큐브들에 브로드캐스팅할 때 순차 처리로 인한 지연 방지

## 기술 스택

React + TypeScript + R3F(Three.js) + Java + WebSocket
