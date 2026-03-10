import { useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import {
  BufferGeometry,
  CurvePath,
  Line,
  LineBasicMaterial,
  LineCurve3,
  Vector3,
} from "three";
import type { EdgeData } from "../component/three/Vehicle";
import { MAP_CENTER, SCALE_FACTOR_X, SCALE_FACTOR_Z } from "../util/constant";

type Position = [number, number];

interface SplitEdge {
  parentRoadId: string;
  coordinates: Array<Position>;
}

export default function useRoadNetwork(jsonUrl: string) {
  const { scene } = useThree();

  const edgeDataRef = useRef<Record<string, EdgeData>>({});

  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  useEffect(() => {
    async function setEdgeData() {
      const response = await fetch(jsonUrl);
      const data: SplitEdge[] = await response.json();

      const parsedEdges: Record<string, EdgeData> = {};

      // 시각화용 선
      const lineMaterial = new LineBasicMaterial({ color: 0x0a0a });

      data.forEach((road: SplitEdge, index: number) => {
        if (!road.coordinates || road.coordinates.length < 2) {
          return;
        }

        const baseEdgeId = `${road.parentRoadId}_${index + 1}`;
        const points: Vector3[] = [];

        const { coordinates } = road;
        coordinates.forEach((coord: Position) => {
          const x = (coord[0] - MAP_CENTER.lng) * SCALE_FACTOR_X;
          // Three.js에서 위쪽 방향이 마이너스(-)임
          const z = -(coord[1] - MAP_CENTER.lat) * SCALE_FACTOR_Z;

          points.push(new Vector3(x, 0, z));
        });

        // const curveF = new CatmullRomCurve3(points);
        const curvePathF = new CurvePath<Vector3>();
        for (let i = 0; i < points.length - 1; ++i) {
          curvePathF.add(new LineCurve3(points[i], points[i + 1]));
        }

        parsedEdges[`${baseEdgeId}_F`] = { curve: curvePathF };

        // const curveR = new CatmullRomCurve3(reversedPoints);
        const reversedPoints = [...points].reverse();
        const curvePathR = new CurvePath<Vector3>();
        for (let i = 0; i < reversedPoints.length - 1; ++i) {
          curvePathR.add(
            new LineCurve3(reversedPoints[i], reversedPoints[i + 1]),
          );
        }
        parsedEdges[`${baseEdgeId}_R`] = { curve: curvePathR };

        const geometry = new BufferGeometry().setFromPoints(points);
        const line = new Line(geometry, lineMaterial);
        scene.add(line);
      });

      edgeDataRef.current = parsedEdges;

      setIsLoaded(true);
    }

    setEdgeData();
  }, [jsonUrl, scene]);

  return { edgeDataRef, isLoaded };
}
