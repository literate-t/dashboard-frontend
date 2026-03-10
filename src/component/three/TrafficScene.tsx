import useRoadNetwork from "../../hook/useRoadNetwork";
import { useTrafficWebSocket } from "../../hook/useTrafficWebSocket";
import InstancedVehicles from "../InstancedVehicles";

export default function TrafficScene() {
  const { activeVehicles, targetVehiclesRef } = useTrafficWebSocket();
  const { edgeDataRef, isLoaded } = useRoadNetwork("/data/split_edges.json");

  if (!isLoaded) {
    return null;
  }

  return (
    <group>
      <InstancedVehicles
        activeVehicles={activeVehicles}
        edgesDataRef={edgeDataRef}
        targetVehiclesRef={targetVehiclesRef}
      />
      {/* {Object.entries(activeVehicles).map(([vehicleId, routeEdgeIds]) => (
        <Vehicle
          key={vehicleId}
          vehicleId={vehicleId}
          routeEdgeIds={routeEdgeIds}
          targetVehiclesRef={targetVehiclesRef}
          edgesDataRef={edgeDataRef}
        />
      ))} */}
    </group>
  );
}
