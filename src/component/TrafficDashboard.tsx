import { OrbitControls } from "@react-three/drei";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
import classnames from "classnames";
import { useState } from "react";
import { MAP_CENTER, SCALE_FACTOR_X, SCALE_FACTOR_Z } from "../util/constant";
import TrafficScene from "./three/TrafficScene";

export default function TrafficDashboard() {
  const [startNodeId, setStartNodeId] = useState<string>("");
  const [endNodeId, setEndNodeId] = useState<string>("");

  const [isSelectingStart, setIsSelectingStart] = useState<boolean>(true);
  const [isSnapping, setIsSnapping] = useState<boolean>(false);

  const handleMapClick = async (event: ThreeEvent<MouseEvent>) => {
    if (isSnapping) {
      return;
    }

    const { x, z } = event.point;

    // 3D 좌표 -> 경/위도 역변환
    const clickedLng = x / SCALE_FACTOR_X + MAP_CENTER.lng;
    const clickedLat = -(z / SCALE_FACTOR_Z) + MAP_CENTER.lat;

    setIsSnapping(true);

    // 가장 가까운 노드 찾기(스내핑)
    try {
      const response = await fetch(
        `http://localhost:8080/api/traffic/nearest?lng=${clickedLng}&lat=${clickedLat}`,
      );

      if (!response.ok) {
        throw new Error("근처에 유효한 노드가 없습니다");
      }

      const data = await response.json();
      const nearestNodeId = data.nodeId;

      // 응답받은 노드 할당
      if (isSelectingStart) {
        setStartNodeId(nearestNodeId);
        setIsSelectingStart(false); // 다음 클릭은 도착지
      } else {
        setEndNodeId(nearestNodeId);
        setIsSelectingStart(true); // 출발지 재설정을 위함
      }
    } catch (error) {
      console.error("노드 스내핑 실패", error);
    } finally {
      setIsSnapping(false);
    }
  };

  // 서버로 출발 요청
  const handleDispatch = async () => {
    if (!startNodeId || !endNodeId) {
      return;
    }

    const randomVehicleId = `vehicle_${Math.floor(Math.random() * 1000)}`;

    try {
      const response = await fetch(
        "http://localhost:8080/api/traffic/dispatch",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            vehicleId: randomVehicleId,
            startNodeId,
            endNodeId,
            speed: 0.1,
          }),
        },
      );

      if (!response.ok) {
        alert(`${randomVehicleId} 출발 실패`);
        throw new Error(await response.text());
      }

      setStartNodeId("");
      setEndNodeId("");
      setIsSelectingStart(true);
    } catch (error) {
      console.error("요청 실패", error);
      alert(`출발 실패: ${error}`);
    }
  };

  return (
    <div className="relative w-full h-full">
      <div className="absolute z-10 top-5 left-5 min-[300px] rounded-lg p-5 bg-white/95 shadow-md">
        <h2>관제소</h2>
        <div className="mt-3.75">
          <span
            className={classnames({
              "text-blue-500 font-bold": isSelectingStart,
              "text-gray-500 font-normal": !isSelectingStart,
            })}
          >
            [1] 출발지: {startNodeId || "지도에서 클릭"}
          </span>
          <br />
          <span
            className={classnames({
              "text-blue-500 font-bold": !isSelectingStart,
              "text-gray-500 font-normal": isSelectingStart,
            })}
          >
            [1] 도착지: {endNodeId || "지도에서 클릭"}
          </span>
        </div>
        {isSnapping && (
          <div className="mt-3.75 text-orange-200 text-xs">
            노드 좌표 탐색 중...
          </div>
        )}

        <button
          onClick={handleDispatch}
          disabled={!startNodeId || !endNodeId || isSnapping}
          className={`mt-2.5 w-full p-2.5 bg-[#28a745] text-white border-none border-r-4 
            ${!startNodeId || !endNodeId || isSnapping ? "cursor-not-allowed" : "cursor-pointer"}`}
        >
          차량 출발
        </button>
        {/* 선택 초기화 */}
        <button
          onClick={() => {
            setStartNodeId("");
            setEndNodeId("");
            setIsSelectingStart(true);
          }}
          className="w-full p-2 mt-2.5 cursor-pointer"
        >
          선택 초기화
        </button>
      </div>
      <Canvas
        camera={{ position: [0, 800, 0], far: 10000, near: 1, fov: 45 }}
        className="w-full h-full"
      >
        <OrbitControls />
        <ambientLight intensity={0.5} />
        {/* 바닥면 */}
        <mesh
          onClick={handleMapClick}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, -0.1, 0]}
        >
          <planeGeometry args={[10000, 10000]} />
          <meshBasicMaterial color="#EEEEEE" />
        </mesh>
        <TrafficScene />
      </Canvas>
    </div>
  );
}
