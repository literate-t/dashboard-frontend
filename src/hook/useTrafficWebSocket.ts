import { Client } from "@stomp/stompjs";
import { useEffect, useRef, useState } from "react";
import SockJS from "sockjs-client";
import { type TargetState } from "../component/three/Vehicle";

interface PositionPayload {
  vehicleId: string;
  globalProgressRatio: number;
  routeEdgeIds: string[] | null;
}

export function useTrafficWebSocket() {
  // 큐브 명단 관리
  const [activeVehicles, setActiveVehicles] = useState<
    Record<string, string[]>
  >({});

  // R3F가 참조하는 큐브 위치 관리
  const targetVehiclesRef = useRef(new Map<string, TargetState>());

  useEffect(() => {
    const stompClient = new Client({
      webSocketFactory: () => new SockJS("http://localhost:8080/ws-dashboard"),
      reconnectDelay: 5000,
      onConnect: () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        stompClient.subscribe("/topic/vehicle/position", (message: any) => {
          const data = JSON.parse(message.body) as PositionPayload;
          const { vehicleId, globalProgressRatio, routeEdgeIds } = data;

          // 위치 정보 업데이트
          targetVehiclesRef.current.set(vehicleId, {
            globalProgressRatio,
          });

          if (routeEdgeIds) {
            setActiveVehicles((prev) => ({
              ...prev,
              [vehicleId]: routeEdgeIds,
            }));
          }

          // 목적지에 도달하면 삭제(progress === 100)
          if (globalProgressRatio >= 1.0) {
            targetVehiclesRef.current.delete(vehicleId);
            console.log(targetVehiclesRef.current);
            setActiveVehicles((prev) => {
              const newIds = { ...prev };
              delete newIds[vehicleId];
              return newIds;
            });
          }
        });
      },
    });

    stompClient.activate();

    return () => {
      stompClient.deactivate();
    };
  }, []);

  return { targetVehiclesRef, activeVehicles };
}
