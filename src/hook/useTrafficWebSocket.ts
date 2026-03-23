import { Client } from "@stomp/stompjs";
import { useEffect, useRef, useState } from "react";
import SockJS from "sockjs-client";
import { type TargetState } from "../component/three/Vehicle";

interface VehicleState {
  vehicleId: string;
  globalProgressRatio: number;
  routeEdgeIds: string[] | null;
}

interface BatchedPositionPayload {
  vehicles: VehicleState[];
}

export interface TopRoadStat {
  roadName: string;
  vehicleCount: number;
}

export function useTrafficWebSocket() {
  // 큐브 명단 관리
  const [activeVehicles, setActiveVehicles] = useState<
    Record<string, string[]>
  >({});

  const [topRoads, setTopRoads] = useState<TopRoadStat[]>([]);

  // R3F가 참조하는 큐브 위치 관리
  const targetVehiclesRef = useRef(new Map<string, TargetState>());

  useEffect(() => {
    const stompClient = new Client({
      webSocketFactory: () => new SockJS("http://localhost:8080/ws-dashboard"),
      reconnectDelay: 5000,
      onConnect: () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        stompClient.subscribe("/topic/vehicle/positions", (message: any) => {
          const data = JSON.parse(message.body) as BatchedPositionPayload;

          let hasNewRoutes = false;
          const updatedActiveVehicles: Record<string, string[]> = {};
          const finishedVehicleIds: string[] = [];

          data.vehicles.forEach((state) => {
            const { vehicleId, globalProgressRatio, routeEdgeIds } =
              state || {};
            // 위치 정보 업데이트
            if (vehicleId)
              targetVehiclesRef.current.set(vehicleId, {
                globalProgressRatio,
              });

            if (routeEdgeIds) {
              updatedActiveVehicles[vehicleId] = routeEdgeIds;
              hasNewRoutes = true;
            }

            if (globalProgressRatio >= 1.0) {
              targetVehiclesRef.current.delete(vehicleId);
              finishedVehicleIds.push(vehicleId);
            }
          });

          // state 변경은 반복문 종료 이후에 한 번에 처리
          if (hasNewRoutes || finishedVehicleIds.length > 0) {
            setActiveVehicles((prev) => {
              const next = { ...prev, ...updatedActiveVehicles };
              finishedVehicleIds.forEach((id) => delete next[id]);

              return next;
            });
          }
        });

        stompClient.subscribe(
          "/topic/vehicle/statistics/top-roads",
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (message: any) => {
            const data = JSON.parse(message.body) as TopRoadStat[];
            setTopRoads(data);
          },
        );
      },
    });

    stompClient.activate();

    return () => {
      stompClient.deactivate();
    };
  }, []);

  return { targetVehiclesRef, activeVehicles, topRoads };
}
