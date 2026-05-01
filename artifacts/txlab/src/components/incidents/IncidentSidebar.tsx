import { useLocation } from "wouter";
import { 
  Terminal, Activity, GitBranch, Database, RotateCcw, 
  ArrowLeft, Download, ExternalLink, ShieldAlert
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn, formatAddress } from "@/lib/utils";
import { useGetIncident } from "@workspace/api-client-react";

interface IncidentSidebarProps {
  id: string;
  activeTab: "overview" | "timeline" | "diff" | "replays";
}

export function IncidentSidebar({ id, activeTab }: IncidentSidebarProps) {
  const [, setLocation] = useLocation();
  const { data: bundle } = useGetIncident(id);

  if (!bundle) return null;

  const { incident } = bundle;
  const isError = incident.status === "error";

  const navItems = [
    { id: "overview", label: "Overview", icon: Activity, path: `/incidents/${id}` },
    { id: "timeline", label: "Execution Timeline", icon: GitBranch, path: `/incidents/${id}/timeline` },
    { id: "diff", label: "State Diff", icon: Database, path: `/incidents/${id}/diff` },
    { id: "replays", label: "Replay Variants", icon: RotateCcw, path: `/incidents/${id}/replays` },
  ];

  return (
    <div className="w-64 border-r border-border bg-card/50 flex flex-col h-screen sticky top-0">
      <div className="p-4 border-b border-border">
        <Button 
          variant="ghost" 
          size="sm" 
          className="mb-4 h-8 text-muted-foreground hover:text-foreground"
          onClick={() => setLocation("/")}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Intake
        </Button>
        
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-primary" />
            <span className="font-mono text-sm font-semibold truncate" title={incident.signature}>
              {formatAddress(incident.signature, 8)}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-2">
            <Badge variant="outline" className="font-mono text-[10px] uppercase tracking-wider bg-background">
              {incident.cluster}
            </Badge>
            <Badge 
              variant={isError ? "destructive" : "default"}
              className={cn(
                "font-mono text-[10px] uppercase tracking-wider",
                !isError && "bg-primary/20 text-primary hover:bg-primary/30 border-primary/30"
              )}
            >
              {incident.status}
            </Badge>
          </div>
        </div>
      </div>

      <div className="flex-1 py-4 overflow-y-auto">
        <nav className="space-y-1 px-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setLocation(item.path)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors duration-200",
                  isActive 
                    ? "bg-primary/10 text-primary border border-primary/20" 
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground border border-transparent"
                )}
              >
                <Icon className={cn("w-4 h-4", isActive ? "text-primary" : "text-muted-foreground")} />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-border">
        <div className="text-xs text-muted-foreground font-mono space-y-2">
          <div className="flex justify-between">
            <span>Slot</span>
            <span className="text-foreground">{incident.slot || "—"}</span>
          </div>
          <div className="flex justify-between">
            <span>Block Time</span>
            <span className="text-foreground">
              {incident.blockTime ? new Date(incident.blockTime * 1000).toLocaleString() : "—"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
