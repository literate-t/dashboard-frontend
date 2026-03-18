import type { EventLog } from "../hook/useEventLogger";

interface EventLogPanelProps {
  logs: EventLog[];
}

export default function EventLogPanel({ logs }: EventLogPanelProps) {
  return (
    <div className="fixed bottom-4 right-4 w-110 max-h-64 bg-black/70 backdrop-blur-sm border border-gray-700 rounded-lg shadow-lg overflow-y-auto z-50 p-4 font-mono text-sm">
      <h3 className="text-gray-300 font-bold mb-3 uppercase tracking-wider text-xs border-b border-gray-600 pb-1">
        System event Log
      </h3>
      <div className="flex flex-col space-y-1">
        {logs.map((log) => (
          <div key={log.id} className="flex items-start break-all">
            <span className="text-gray-500 shrink-0 mr-2">
              [{log.timestamp}]
            </span>
            <span
              className={`
              ${log.type === "info" ? "text-blue-400" : ""}
              ${log.type === "success" ? "text-green-400" : ""}
              ${log.type === "warning" ? "text-yellow-400" : ""}
            `}
            >
              {log.message}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
