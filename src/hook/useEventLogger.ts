import { useCallback, useState } from "react";

export interface EventLog {
  id: string;
  timestamp: string;
  message: string;
  type: "info" | "success" | "warning";
}

export default function useEventLogger(maxLogs: number = 50) {
  const [logs, setLogs] = useState<EventLog[]>([]);

  const addLog = useCallback(
    (message: string, type: "info" | "success" | "warning") => {
      setLogs((prev) => {
        const now = new Date();
        const timeString = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}:${now.getSeconds().toString().padStart(2, "0")}`;

        const newLog: EventLog = {
          id: crypto.randomUUID(),
          timestamp: timeString,
          message,
          type,
        };

        return [newLog, ...prev].slice(0, maxLogs);
      });
    },
    [maxLogs],
  );

  return { logs, addLog };
}
