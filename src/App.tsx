import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import EventLogPanel from "./component/EventLogPanel";
import TopRoadsChartPanel from "./component/TopRoadsChartPanel";
import TrafficBulkDashboard from "./component/TrafficBulkDashboard";
import useEventLogger from "./hook/useEventLogger";
import { useTrafficWebSocket } from "./hook/useTrafficWebSocket";
import "./style/index.css";

const queryClient = new QueryClient();

function App() {
  const { activeVehicles, topRoads } = useTrafficWebSocket();
  const { logs, addLog } = useEventLogger(50);

  const prevVehiclesIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const currentIds = new Set(Object.keys(activeVehicles));
    const prevIds = prevVehiclesIdsRef.current;

    currentIds.forEach((id) => {
      if (!prevIds.has(id)) {
        addLog(`차량 [${id}]: 목적지로 출발`, "info");
      }
    });

    prevIds.forEach((id) => {
      if (!currentIds.has(id)) {
        addLog(`차량 [${id}]: 목적지 도착`, "info");
      }
    });

    prevVehiclesIdsRef.current = currentIds;
  }, [activeVehicles, addLog]);

  return (
    <>
      <QueryClientProvider client={queryClient}>
        <TrafficBulkDashboard />
        <EventLogPanel logs={logs} />
        <TopRoadsChartPanel data={topRoads} />
      </QueryClientProvider>
    </>
  );
}

export default App;
