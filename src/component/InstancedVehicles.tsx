import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { CurvePath, InstancedMesh, MathUtils, Object3D, Vector3 } from "three";
import type { EdgeData, TargetState } from "./three/Vehicle";

export interface InstancedVehiclesProps {
  // vehicleId, path
  activeVehicles: Record<string, string[]>;
  targetVehiclesRef: RefObject<Map<string, TargetState>>;
  edgesDataRef: RefObject<Record<string, EdgeData>>;
}

export default function InstancedVehicles({
  activeVehicles,
  edgesDataRef,
  targetVehiclesRef,
}: InstancedVehiclesProps) {
  // 차량을 한 번에 렌더링할 단일 메쉬
  // 동일한 geometry를 가진 메쉬를 렌더링할 때 draw call을 줄여준다
  const instancedMeshRef = useRef<InstancedMesh>(null);

  /**
   * [id] : progress
   */
  const currentProgressMap = useRef<Map<string, number>>(
    new Map<string, number>(),
  );

  // InstancedMesh의 위치/회전을 계산하기 위해 임시로 사용할 객체
  const dummy = useMemo(() => new Object3D(), []);
  const targetPosition = useMemo(() => new Vector3(), []);

  /**
   * [id] : CurvePath
   */
  const vehicleCurvesMapRef = useRef(new Map<string, CurvePath<Vector3>>());
  const MAX_VEHICLES = 3000;

  // 차량별 경로 생성 및 캐싱
  useEffect(() => {
    const currentVehicleIds = Array.from(vehicleCurvesMapRef.current.keys());
    currentVehicleIds.forEach((id) => {
      if (!activeVehicles[id]) {
        vehicleCurvesMapRef.current.delete(id);
        currentProgressMap.current.delete(id);
      }
    });

    Object.entries(activeVehicles).forEach(([vehicleId, routeEdgeIds]) => {
      if (!routeEdgeIds || routeEdgeIds.length === 0) {
        return;
      }

      const combinedPath = new CurvePath<Vector3>();
      routeEdgeIds.forEach((edgeId) => {
        const edgeData = edgesDataRef.current[edgeId];
        if (edgeData && edgeData.curve) {
          if (edgeData.curve instanceof CurvePath) {
            edgeData.curve.curves.forEach((c) => combinedPath.add(c));
          }
        }
      });
      vehicleCurvesMapRef.current.set(vehicleId, combinedPath);
    });
  }, [activeVehicles, edgesDataRef]);

  const activeVehicleIds = Object.keys(activeVehicles);

  useFrame((state, delta) => {
    if (!instancedMeshRef.current) {
      return;
    }

    // 버퍼 크기를 동적으로 늘릴 수 없기 때문에 렌더링할 큐브의 숫자가 MAX_VEHICLES를 넘지 않도록 한다
    const currentVehicleCount = Math.min(activeVehicleIds.length, MAX_VEHICLES);

    // GPU에게 이번 프레임에서 화면에 그릴 정확한 개수를 지시
    // [a, b, c]: 3 -> [a, c]: 2
    instancedMeshRef.current.count = currentVehicleCount;

    // 일괄 계산, 행렬 업데이트
    activeVehicleIds.forEach((vehicleId, index) => {
      if (index >= currentVehicleCount) {
        return;
      }

      const target = targetVehiclesRef.current.get(vehicleId);
      const unifiedRouteCurve = vehicleCurvesMapRef.current.get(vehicleId);
      if (
        !target ||
        !unifiedRouteCurve ||
        unifiedRouteCurve.curves.length === 0
      ) {
        dummy.position.set(0, 0, 0);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        instancedMeshRef.current!.setMatrixAt(index, dummy.matrix);
        return;
      }

      // 기존 진행률(없으면 0)
      let currentProgress = currentProgressMap.current.get(vehicleId) || 0;

      currentProgress = MathUtils.lerp(
        currentProgress,
        target.globalProgressRatio,
        Math.min(delta * 10, 1.0),
      );

      currentProgressMap.current.set(vehicleId, currentProgress);

      const progress = Math.min(Math.max(currentProgress, 0), 1);

      // 위치 좌표 구하기
      unifiedRouteCurve.getPointAt(progress, targetPosition);
      // 더미 객체에 스내핑
      dummy.position.copy(targetPosition);
      dummy.scale.set(1, 1, 1);

      // 접선을 이용한 방향 설정
      // 진행률이 1이면 곡선의 '끝'이므로 탄젠트를 구할 수 없음
      const safeProgress = progress >= 1 ? 0.999 : progress;
      const tangent = unifiedRouteCurve.getTangent(safeProgress).normalize();
      const lookTarget = targetPosition.clone().add(tangent);

      // dummy.up.copy(upVector); // default
      dummy.lookAt(lookTarget);

      // 더미 객체의 변경된 transform(위치, 회전, 크기)을 행렬 데이터로 갱신
      dummy.updateMatrix();

      instancedMeshRef.current!.setMatrixAt(index, dummy.matrix);
    });

    instancedMeshRef.current.instanceMatrix.needsUpdate = true;
  });

  // 렌더링할 최대 인스턴스 개수
  // const count = Math.max(activeVehicleIds.length, 1);

  return (
    <instancedMesh
      ref={instancedMeshRef}
      args={[undefined, undefined, MAX_VEHICLES]}
    >
      <boxGeometry args={[10, 10, 15]} />
      <meshStandardMaterial color="#ff3366" />
    </instancedMesh>
  );
}
