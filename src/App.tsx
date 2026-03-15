import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import TrafficBulkDashboard from "./component/TrafficBulkDashboard";
import "./style/index.css";

const queryClient = new QueryClient();

function App() {
  return (
    <>
      <QueryClientProvider client={queryClient}>
        <TrafficBulkDashboard />
      </QueryClientProvider>
    </>
  );
}

export default App;
