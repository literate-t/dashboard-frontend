# Traffic Dashboard — Frontend

> **대규모 차량의 실시간 상태를 3D 화면에 렌더링하는 웹 교통 시뮬레이션 대시보드**
> 테스트 환경에서 **3,000대**의 동적 객체를 브라우저에서 지연 없이 처리합니다.

<!-- 데모 GIF/스크린샷 자리: docs/demo.png 등으로 교체하세요 -->
<!-- ![demo](docs/demo.gif) -->

---

## 소개

도로망 위를 달리는 **수천 대의 차량**을 3D로 시각화하고, 백엔드로부터 100ms 주기로 수신하는 위치 데이터를 **60fps 애니메이션**으로 부드럽게 렌더링하는 대시보드입니다.

대규모 동적 객체를 브라우저에서 다룰 때 발생하는 **렌더링 성능(Draw Call)**, **메모리 누수**, **고빈도 데이터로 인한 리렌더링** 문제를 해결하는 데 주안점을 두었습니다.

**한눈에 보는 특징**

- **InstancedMesh 단일 드로우콜**로 최대 3,000대 차량을 한 번에 렌더링
- 위치 데이터를 `useRef`로 분리해 **불필요한 React 리렌더링 차단**
- 종료 차량 참조를 명시적으로 해제해 **메모리 누수 차단**
- `CurvePath` + 접선(tangent) 기반 **부드러운 주행/회전 보간**
- recharts 기반 **실시간 혼잡도 차트** + 차량 출발·도착 **이벤트 로그**

---

## 기술 스택

| 분류        | 기술                                   | 버전          | 선택 이유                   |
| ----------- | -------------------------------------- | ------------- | --------------------------- |
| 프레임워크  | **React**                              | 19.2.0        | 컴포넌트 기반 UI            |
| 언어        | **TypeScript** (strict)                | 5.9.3         | 타입 안정성                 |
| 빌드        | **Vite**                               | 7.3.1         | 빠른 HMR·번들링             |
| 3D 엔진     | **Three.js**                           | 0.183.2       | WebGL 3D 렌더링             |
| 3D 렌더러   | **@react-three/fiber (R3F)**           | 9.5.0         | Three.js를 React 선언형으로 |
| 3D 유틸     | **@react-three/drei**                  | 10.7.7        | OrbitControls 등            |
| 서버 상태   | **@tanstack/react-query**              | 5.90.21       | 노드 목록 등 비동기 데이터  |
| 실시간 통신 | **@stomp/stompjs** + **sockjs-client** | 7.3.0 / 1.6.1 | STOMP 구독 + fallback       |
| 차트        | **recharts**                           | 3.8.0         | 실시간 혼잡도 시각화        |
| 스타일      | **Tailwind CSS**                       | 4.2.1         | 유틸리티 기반 다크 UI       |

---

## 시스템 아키텍처

### 전체 구성

```mermaid
flowchart LR
  subgraph BE["Backend (Spring Boot)"]
    API[REST API]
    BRK[[STOMP Broker]]
  end
  subgraph FE["Frontend (React + R3F)"]
    Q[React Query<br/>nodeIds]
    WS[useTrafficWebSocket]
    RN[useRoadNetwork<br/>CurvePath 구축]
    IV[InstancedVehicles<br/>useFrame 60fps]
    CHART[TopRoadsChartPanel]
    LOG[EventLogPanel]
  end

  API -- "GET /nodeIds, /nearest" --> Q
  Q -- "POST /dispatch/bulk" --> API
  BRK -- "positions (100ms)" --> WS
  BRK -- "top-roads (1s)" --> WS
  RN --> IV
  WS --> IV
  WS --> CHART
  WS --> LOG
```

### 실시간 데이터 흐름 (상태/렌더 분리)

```mermaid
flowchart TD
  MSG[STOMP /positions 100ms 수신] --> P{메시지 파싱}
  P -- "진행률 globalProgressRatio" --> REF["useRef Map<br/>(targetVehiclesRef)"]
  P -- "노선 신규 / 종료 시에만" --> ST["useState<br/>(activeVehicles)"]
  REF --> FRAME["useFrame 60fps 루프"]
  ST --> CURVE["CurvePath 캐싱/해제"]
  CURVE --> FRAME
  FRAME --> MESH["InstancedMesh.setMatrixAt<br/>단일 드로우콜"]
```

> 핵심은 **고빈도(100ms) 위치 데이터는 `useRef`에 저장해 React 렌더 트리에서 분리**하고, **노선이 바뀌거나 차량이 종료될 때만 `useState`를 갱신**한다는 점입니다. 실제 화면 갱신은 React 재조정과 무관하게 `useFrame`(60fps) 루프가 담당합니다.

---

## 핵심 기술과 트러블슈팅

<details>
<summary><b>1. 대규모 3D 렌더링 최적화 (InstancedMesh)</b></summary>

- **이슈:** 개별 차량을 별도 컴포넌트로 두면 차량 수에 비례해 CPU가 GPU에 내리는 그리기 명령(Draw Call)이 급증해 프레임이 저하됩니다.
- **해결:** `InstancedMesh`로 **단 한 번의 드로우콜**에 수천 대를 동시 렌더링합니다. VRAM에 `MAX_VEHICLES`(3,000) 크기 버퍼를 고정 할당하고, 런타임에는 활성 차량 수만큼만 그려지도록 `count` 속성을 동적으로 제어합니다.
- 참고: [InstancedVehicles.tsx](src/component/InstancedVehicles.tsx#L37-L149)

</details>

<details>
<summary><b>2. 메모리 누수 차단 및 GC 최적화</b></summary>

- **이슈:** 차량이 생성·소멸을 반복하면서 사라진 차량의 곡선 데이터(`CurvePath`)와 진행률이 메모리에 남아, Chrome 성능 모니터에서 JS Heap Size가 증가하는 누수가 발생했습니다.
- **해결:** 주행이 종료된 차량의 참조(`Map` 데이터)를 명시적으로 `delete`해 GC가 즉시 회수하도록 했습니다. 또한 60fps 렌더 루프(`useFrame`) 내부에서 매 프레임 객체를 새로 만들지 않도록 계산용 더미 객체(`Object3D`, `Vector3`)를 `useMemo`로 재사용했습니다.
- 참고: [InstancedVehicles.tsx](src/component/InstancedVehicles.tsx#L40-L65)

</details>

<details>
<summary><b>3. 매끄러운 3D 주행 애니메이션</b></summary>

- **이슈:** 초기에는 간선마다 `CatmullRomCurve3`로 곡선을 만들어 보간했는데, 차량이 간선을 넘어갈 때마다 위치가 순간 이동하거나 교차로 모서리를 이탈하는 현상이 있었습니다.
- **해결:** 서버가 내려주는 경로의 간선들을 클라이언트에서 `LineCurve3`로 만들어 **단일 `CurvePath`로 결합**합니다. 서버가 보내는 전체 진행률(0.0~1.0)을 `lerp`로 보간한 뒤 해당 비율의 좌표를 추출해 부드럽게 주행시키고, 회전은 곡선의 접선(tangent) 벡터 + `lookAt`으로 자연스럽게 처리합니다(끝점은 0.999로 보정).
- 참고: [InstancedVehicles.tsx](src/component/InstancedVehicles.tsx#L104-L127), [useRoadNetwork.ts](src/hook/useRoadNetwork.ts#L55-L71)

</details>

<details>
<summary><b>4. 대규모 웹소켓 페이로드의 효율적 상태 관리</b></summary>

- **이슈:** 100ms마다 수신되는 대규모 차량 배열이 그대로 React 상태가 되면 불필요한 리렌더링을 매 틱 유발합니다.
- **해결:** 렌더링과 직결되지 않는 **목표 진행률은 `useRef`의 `Map`에 저장**해 React 상태 트리에서 분리하고, **노선이 새로 들어오거나 차량이 종료될 때만 `useState`를 한 번에 갱신**합니다(경로 재계산이 필요할 때만 리렌더).
- 참고: [useTrafficWebSocket.ts](src/hook/useTrafficWebSocket.ts#L30-L92)

</details>

---

## 백엔드 연동 요약

| 종류        | 대상                                        | 용도                               |
| ----------- | ------------------------------------------- | ---------------------------------- |
| REST `GET`  | `http://localhost:8080/api/traffic/nodeIds` | 배차 가능한 노드 목록(React Query) |
| REST `GET`  | `/api/traffic/nearest?lng&lat`              | 클릭 좌표 → 최근접 노드 스냅       |
| REST `POST` | `/api/traffic/dispatch/bulk`                | 차량 10/100/500대 일괄 배차        |
| STOMP 구독  | `/topic/vehicle/positions`                  | 차량 위치/진행률 (100ms)           |
| STOMP 구독  | `/topic/vehicle/statistics/top-roads`       | 상위 10개 혼잡 도로 (1s)           |
| WebSocket   | `ws://localhost:8080/ws-dashboard` (SockJS) | STOMP 연결, 5초 자동 재연결        |

---

## 프로젝트 구조

```
src/
├── App.tsx                       # 루트: QueryClientProvider + 패널, 출발/도착 이벤트 로깅
├── main.tsx                      # 진입점 (StrictMode)
├── component/
│   ├── TrafficBulkDashboard.tsx  # 메인 UI: R3F Canvas + 벌크 배차 버튼(10/100/500)
│   ├── TrafficDashboard.tsx      # 개별 차량 배차 UI(클릭 기반)
│   ├── InstancedVehicles.tsx     # InstancedMesh 단일 드로우콜 렌더러
│   ├── TopRoadsChartPanel.tsx    # recharts 실시간 혼잡도 차트
│   ├── EventLogPanel.tsx         # 차량 이벤트 로그
│   └── three/
│       ├── TrafficScene.tsx      # 씬 조립(WebSocket + 도로망 + 차량)
│       └── Vehicle.tsx           # 타입 정의 / 레거시 개별 차량
├── hook/
│   ├── useTrafficWebSocket.ts    # STOMP 연결 + useRef/useState 상태 분리
│   ├── useRoadNetwork.ts         # 도로망 로딩 + CurvePath 생성
│   └── useEventLogger.ts         # 타임스탬프 로그(최대 50, FIFO)
└── util/constant.ts              # 서울 중심 좌표 + 스케일 팩터
```

**좌표계:** `util/constant.ts`의 `MAP_CENTER`(서울)와 스케일 팩터로 위경도를 3D 좌표로 변환합니다. Three.js는 화면 위쪽이 `-Z`이므로 위도 부호를 반전해 매핑합니다.

---

## 실행 방법

**요구사항:** Node.js 18+, 백엔드 서버(`http://localhost:8080`) 실행 중

```bash
npm install
npm run dev       # http://localhost:5173

npm run build     # tsc -b && vite build
npm run preview   # 프로덕션 빌드 미리보기
```

---

## 연관 저장소

> [백엔드 깃허브 저장소](https://github.com/literate-t/dashboard-backend)
