import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";

const mockData = [
  { label: "Jan", tasks: 24, issues: 6 },
  { label: "Feb", tasks: 32, issues: 8 },
  { label: "Mar", tasks: 28, issues: 5 },
  { label: "Apr", tasks: 41, issues: 9 },
  { label: "May", tasks: 47, issues: 7 },
  { label: "Jun", tasks: 38, issues: 4 },
  { label: "Jul", tasks: 55, issues: 8 },
  { label: "Aug", tasks: 61, issues: 6 },
];

const WIDTH = 600;
const HEIGHT = 220;
const PAD_LEFT = 40;
const PAD_RIGHT = 16;
const PAD_TOP = 16;
const PAD_BOTTOM = 32;

function buildPath(data: number[], area: boolean) {
  const max = Math.max(...data, 1);
  const min = 0;
  const range = max - min || 1;
  const innerW = WIDTH - PAD_LEFT - PAD_RIGHT;
  const innerH = HEIGHT - PAD_TOP - PAD_BOTTOM;

  const points = data.map((value, i) => {
    const x = PAD_LEFT + (i / (data.length - 1)) * innerW;
    const y = PAD_TOP + (1 - (value - min) / range) * innerH;
    return { x, y };
  });

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  if (!area) return line;

  const close = `L${points[points.length - 1].x.toFixed(1)},${(PAD_TOP + innerH).toFixed(1)} L${points[0].x.toFixed(1)},${(PAD_TOP + innerH).toFixed(1)} Z`;
  return `${line} ${close}`;
}

export function AnalyticsChart() {
  const tasks = mockData.map((d) => d.tasks);
  const issues = mockData.map((d) => d.issues);
  const max = Math.max(...tasks, ...issues, 1);

  const tasksPath = buildPath(tasks, false);
  const issuesPath = buildPath(issues, false);
  const tasksAreaPath = buildPath(tasks, true);
  const issuesAreaPath = buildPath(issues, true);

  const innerW = WIDTH - PAD_LEFT - PAD_RIGHT;
  const innerH = HEIGHT - PAD_TOP - PAD_BOTTOM;

  // Horizontal gridlines at 0/25/50/75/100% of max
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((f) => {
    const y = PAD_TOP + (1 - f) * innerH;
    const value = Math.round(max * f);
    return { y, value };
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Analytics</CardTitle>
        <CardDescription>Monthly task completions vs issues raised (mock data)</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="w-full min-w-[480px]"
            role="img"
            aria-label="Analytics chart of monthly tasks and issues"
          >
            <defs>
              <linearGradient id="tasksFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
              </linearGradient>
              <linearGradient id="issuesFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ef4444" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#ef4444" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Gridlines + y-axis labels */}
            {gridLines.map((g) => (
              <g key={g.value}>
                <line
                  x1={PAD_LEFT}
                  y1={g.y}
                  x2={WIDTH - PAD_RIGHT}
                  y2={g.y}
                  stroke="currentColor"
                  strokeOpacity="0.12"
                />
                <text x={PAD_LEFT - 8} y={g.y + 4} textAnchor="end" fontSize="10" fill="currentColor" fillOpacity="0.6">
                  {g.value}
                </text>
              </g>
            ))}

            {/* X-axis labels */}
            {mockData.map((d, i) => {
              const x = PAD_LEFT + (i / (mockData.length - 1)) * innerW;
              return (
                <text key={d.label} x={x} y={HEIGHT - 8} textAnchor="middle" fontSize="11" fill="currentColor" fillOpacity="0.6">
                  {d.label}
                </text>
              );
            })}

            {/* Area fills */}
            <path d={tasksAreaPath} fill="url(#tasksFill)" />
            <path d={issuesAreaPath} fill="url(#issuesFill)" />

            {/* Lines */}
            <path d={tasksPath} fill="none" stroke="#3b82f6" strokeWidth="2.5" strokeLinecap="round" />
            <path d={issuesPath} fill="none" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" />

            {/* Data points — tasks */}
            {mockData.map((d, i) => {
              const x = PAD_LEFT + (i / (mockData.length - 1)) * innerW;
              const y = PAD_TOP + (1 - d.tasks / max) * innerH;
              return (
                <g key={`t-${d.label}`}>
                  <circle cx={x} cy={y} r="3" fill="#3b82f6" />
                  <text x={x} y={y - 8} textAnchor="middle" fontSize="10" fill="#3b82f6">
                    {d.tasks}
                  </text>
                </g>
              );
            })}

            {/* Data points — issues */}
            {mockData.map((d, i) => {
              const x = PAD_LEFT + (i / (mockData.length - 1)) * innerW;
              const y = PAD_TOP + (1 - d.issues / max) * innerH;
              return <circle key={`i-${d.label}`} cx={x} cy={y} r="3" fill="#ef4444" />;
            })}
          </svg>
        </div>

        <div className="mt-4 flex items-center gap-6 text-sm">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-blue-500" />
            <span className="text-muted-foreground">Tasks completed</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-500" />
            <span className="text-muted-foreground">Issues raised</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
