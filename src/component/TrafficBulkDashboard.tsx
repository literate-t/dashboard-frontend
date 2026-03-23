import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import TrafficScene from "./three/TrafficScene";

interface DispatchRequest {
  vehicleId: string;
  speed: number;
  startNodeId: string;
  endNodeId: string;
}

interface DispatchBulkRequest {
  requests: DispatchRequest[];
}

interface NodeIdsResponse {
  nodes: string[];
}

const fetchNodeIds = async (): Promise<NodeIdsResponse> => {
  const response = await fetch("http://localhost:8080/api/traffic/nodeIds");
  if (!response.ok) {
    throw new Error("failed to fetch node IDs");
  }

  return response.json();
};

export default function TrafficBulkDashboard() {
  const [isDispatching, setIsDispatching] = useState<boolean>(false);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["trafficNodeIds"],
    queryFn: fetchNodeIds,
  });

  if (isLoading) {
    return <div>Is loading...</div>;
  }
  if (isError) {
    return <div className="text-red">Data load failed</div>;
  }

  const { nodes } = data!;
  const { length: nodesLength } = nodes;
  const handleBulkDispatch = async (vehicleCount: number) => {
    setIsDispatching(true);

    const requests: DispatchRequest[] = [];

    for (let i = 0; i < vehicleCount; ++i) {
      const startNodeIndex = Math.floor(Math.random() * (nodesLength - 1));
      let endNodeIndex = Math.floor(Math.random() * (nodesLength - 1));

      while (startNodeIndex === endNodeIndex) {
        endNodeIndex = Math.floor(Math.random() * (nodesLength - 1));
      }

      const speed = 0.1 + Math.random() * 0.1;
      const vehicleId = `TEST_${Date.now()}_${i}`;
      const startNodeId = nodes[startNodeIndex];
      const endNodeId = nodes[endNodeIndex];
      requests.push({
        startNodeId,
        endNodeId,
        speed,
        vehicleId,
      });
    }

    const payload: DispatchBulkRequest = { requests };

    try {
      const response = await fetch(
        "http://localhost:8080/api/traffic/dispatch/bulk",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        },
      );
      const result = await response.text();
      if (!response.ok) {
        throw new Error(result);
      }
      console.log("Bulk dispatch success: ", result);
    } catch (error) {
      console.error("Bulk dispatch failed: ", error);
    } finally {
      setIsDispatching(false);
    }
  };

  return (
    <div className="relative w-full h-full">
      <div className="absolute top-4 left-105 p-5 min-w-70 bg-white/70 text-black rounded-lg z-999">
        <h3 className="mt-0">Traffic Simulation</h3>
        <div className="flex gap-3 flex-col">
          <div className="flex items-center px-1 gap-x-2">
            <span className="text-xs text-slate-400">사용 가능한 노드</span>
            <span className="text-xs font-mono text-emerald-300 bg-emerald-400/10 px-2 py-1 rounded">
              {nodes.length}개
            </span>
          </div>
          <button
            onClick={() => handleBulkDispatch(10)}
            disabled={isDispatching}
            className="w-full py-2.5 bg-slate-700 text-white hover:bg-slate-600 disabled:bg-slate-800 disabled:text-slate-600 disabled:border-slate-800 disabled:cursor-not-allowed text-sm font-medium rounded-lg transition-all border border-slate-600"
          >
            차량 10대 생성
          </button>
          <button
            onClick={() => handleBulkDispatch(100)}
            disabled={isDispatching}
            className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-800 disabled:text-slate-600 disabled:cursor-not-allowed text-sm font-medium rounded-lg transition-all shadow-[0_0_15px_rgba(4,120,87,0.3)] hover:shadow-[0_0_20px_rgba(4,120,87,0.5)] disabled:shadow-none"
          >
            차량 100대 생성
          </button>
          <button
            onClick={() => handleBulkDispatch(500)}
            disabled={isDispatching}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-600 disabled:cursor-not-allowed text-sm font-medium rounded-lg transition-all shadow-[0_0_15px_rgba(79,70,229,0.3)] hover:shadow-[0_0_20px_rgba(79,70,229,0.5)] disabled:shadow-none"
          >
            차량 500대 생성
          </button>
        </div>
      </div>
      <Canvas
        camera={{ position: [0, 800, 0], far: 10000, near: 1, fov: 45 }}
        className="w-full h-full"
      >
        <OrbitControls />
        <ambientLight intensity={0.5} />
        {/* 바닥면 */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, 0]}>
          <planeGeometry args={[10000, 10000]} />
          <meshBasicMaterial color="#EEEEEE" />
        </mesh>
        <TrafficScene />
      </Canvas>
    </div>
  );
}
