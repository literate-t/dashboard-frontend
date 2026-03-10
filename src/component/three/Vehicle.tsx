import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import {
  Curve,
  CurvePath,
  MathUtils,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
} from "three";

export interface TargetState {
  globalProgressRatio: number;
}

export interface EdgeData {
  curve: Curve<Vector3>;
}

export interface VehicleProps {
  vehicleId: string;
  routeEdgeIds: string[];
  targetVehiclesRef: RefObject<Map<string, TargetState>>;
  edgesDataRef: RefObject<Record<string, EdgeData>>;
}

export default function Vehicle({
  vehicleId,
  routeEdgeIds,
  targetVehiclesRef,
  edgesDataRef,
}: VehicleProps) {
  const meshRef = useRef<Mesh>(null);

  // 프론트엔드 자체 보간용 진행률
  const currentProgress = useRef<number>(0);

  const isInitialized = useRef<boolean>(false);

  const unifiedRouteCurveRef = useRef<CurvePath<Vector3>>(null);

  // 서버로부터 받은 간선 배열을 하나의 연속된 곡선으로
  useEffect(() => {
    const combinedPath = new CurvePath<Vector3>();
    if (!routeEdgeIds || routeEdgeIds.length === 0) {
      unifiedRouteCurveRef.current = combinedPath;
      return;
    }

    routeEdgeIds.forEach((edgeId: string) => {
      const edgeData = edgesDataRef.current[edgeId];
      if (edgeData && edgeData.curve) {
        if (edgeData.curve instanceof CurvePath) {
          edgeData.curve.curves.forEach((c) => combinedPath.add(c));
        }
        // else {
        //   combinedPath.add(edgeData.curve);
        // }
      }
    });

    unifiedRouteCurveRef.current = combinedPath;
  }, [routeEdgeIds, edgesDataRef]);

  // three.js 연산용 객체 메모이제이션
  const targetPosition = useMemo(() => new Vector3(), []);
  const targetQuaternion = useMemo(() => new Quaternion(), []);
  const dummyMatrix = useMemo(() => new Matrix4(), []);
  const upVector = useMemo(() => new Vector3(0, 1, 0), []);

  useFrame((state, delta) => {
    const unifiedRouteCurve = unifiedRouteCurveRef.current;
    if (
      !meshRef.current ||
      !unifiedRouteCurve ||
      unifiedRouteCurve.curves.length === 0
    ) {
      return;
    }

    const target = targetVehiclesRef.current.get(vehicleId);
    if (!target) {
      return;
    }

    // 목표 진행률로의 보간
    currentProgress.current = MathUtils.lerp(
      currentProgress.current,
      target.globalProgressRatio,
      Math.min(delta * 15, 1.0),
    );

    // 진행률
    const progress = Math.min(Math.max(currentProgress.current, 0), 1);

    // 보간된 진행률을 기반으로 도로 위의 위치 구하기
    unifiedRouteCurve.getPoint(progress, targetPosition);
    if (!isInitialized.current) {
      meshRef.current.position.copy(targetPosition);
      isInitialized.current = true;
    }

    // 방향 계산(곡선의 완결지점에서는 접선이 튈 수 있음)
    const safeProgres = progress >= 1 ? 0.9 : progress;
    const tangent = unifiedRouteCurve.getTangentAt(safeProgres).normalize();
    // 접선을 바라보는 방향
    const lookTarget = targetPosition.clone().add(tangent);

    // target에서 lookTarget을 바라보는 더미 매트릭스를 만들고 회전값 설정
    dummyMatrix.lookAt(targetPosition, lookTarget, upVector);
    targetQuaternion.setFromRotationMatrix(dummyMatrix);

    const interpolationDelta = Math.min(delta * 15, 1.0);
    // 위치는 Lerp 없이 도로 좌표로 강제 복사하여 이탈 방지
    // meshRef.current.position.copy(targetPosition);
    meshRef.current.position.lerp(targetPosition, interpolationDelta);
    // 회전은 보간 적용
    meshRef.current.quaternion.slerp(targetQuaternion, interpolationDelta);
  });

  return (
    <mesh ref={meshRef}>
      <boxGeometry args={[10, 10, 15]} />
      <meshStandardMaterial color="#ff3366" />
    </mesh>
  );
}
