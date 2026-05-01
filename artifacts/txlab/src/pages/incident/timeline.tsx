import { useState } from "react";
import { useRoute } from "wouter";
import { useGetIncident } from "@workspace/api-client-react";
import { IncidentSidebar } from "@/components/incidents/IncidentSidebar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Toggle } from "@/components/ui/toggle";
import { Separator } from "@/components/ui/separator";
import { Loader2, AlertTriangle, CheckCircle2, XCircle, ChevronRight, ChevronDown, ListFilter, Activity } from "lucide-react";
import { cn, formatAddress } from "@/lib/utils";

export default function IncidentTimeline() {
  const [, params] = useRoute("/incidents/:id/timeline");
  const id = params?.id || "";
  const { data: bundle, isLoading, error } = useGetIncident(id);
  
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [onlyFailed, setOnlyFailed] = useState(false);
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());

  if (isLoading) {
    return (
      <div className="flex h-screen bg-background items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !bundle) {
    return (
      <div className="flex h-screen bg-background items-center justify-center flex-col space-y-4">
        <AlertTriangle className="w-12 h-12 text-destructive" />
        <h2 className="text-xl font-mono text-foreground">Failed to load incident</h2>
      </div>
    );
  }

  const { timeline } = bundle;
  const selectedNode = timeline.find(n => n.id === selectedNodeId) || timeline[0];

  const toggleExpand = (nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newSet = new Set(expandedNodes);
    if (newSet.has(nodeId)) newSet.delete(nodeId);
    else newSet.add(nodeId);
    setExpandedNodes(newSet);
  };

  const filteredTimeline = onlyFailed ? timeline.filter(n => n.status === "error" || timeline.some(c => c.parentId === n.id && c.status === "error")) : timeline;

  const renderLogs = (logs: string[]) => {
    if (!logs || logs.length === 0) return <div className="text-muted-foreground italic text-xs font-mono">No logs available for this instruction.</div>;
    
    return logs.map((log, i) => {
      let colorClass = "text-foreground";
      if (log.includes("invoke")) colorClass = "text-blue-400";
      else if (log.includes("success")) colorClass = "text-green-400";
      else if (log.includes("failed") || log.includes("Error")) colorClass = "text-red-400";
      else if (log.includes("Program log:")) colorClass = "text-muted-foreground";

      return (
        <div key={i} className={cn("font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-all", colorClass)}>
          {log}
        </div>
      );
    });
  };

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <IncidentSidebar id={id} activeTab="timeline" />
      
      <main className="flex-1 flex flex-col min-w-0">
        <div className="bg-background/80 backdrop-blur-md border-b border-border p-4 flex items-center justify-between z-10 shrink-0">
          <h1 className="text-xl font-mono font-bold">Execution Timeline</h1>
          <div className="flex items-center space-x-2">
            <Toggle pressed={onlyFailed} font-mono text-xs size="sm" onPressedChange={setOnlyFailed} className="data-[state=on]:bg-destructive/20 data-[state=on]:text-destructive">
              <ListFilter className="w-3 h-3 mr-2" />
              Only Failed Branch
            </Toggle>
          </div>
        </div>

        <div className="flex-1 flex overflow-hidden">
          
          <div className="w-1/2 border-r border-border flex flex-col bg-card/30">
            <ScrollArea className="flex-1">
              <div className="p-4 space-y-[2px]">
                {filteredTimeline.map(node => {
                  const hasChildren = timeline.some(n => n.parentId === node.id);
                  const isExpanded = expandedNodes.has(node.id) || node.depth === 0;
                  const isSelected = selectedNodeId === node.id || (!selectedNodeId && node === timeline[0]);
                  
                  // Skip children if parent isn't expanded
                  if (node.parentId && !expandedNodes.has(node.parentId) && node.depth > 1) return null;

                  return (
                    <div 
                      key={node.id}
                      onClick={() => setSelectedNodeId(node.id)}
                      className={cn(
                        "flex items-center p-2 rounded cursor-pointer transition-colors border text-sm font-mono",
                        isSelected ? "bg-primary/10 border-primary/30" : "border-transparent hover:bg-muted/50",
                        node.status === "error" && !isSelected && "bg-destructive/5 hover:bg-destructive/10",
                        node.status === "error" && isSelected && "bg-destructive/20 border-destructive/50"
                      )}
                      style={{ paddingLeft: `${node.depth * 1.5 + 0.5}rem` }}
                    >
                      <div className="flex items-center w-5 shrink-0" onClick={(e) => hasChildren && toggleExpand(node.id, e)}>
                        {hasChildren ? (
                          isExpanded ? <ChevronDown className="w-3 h-3 text-muted-foreground" /> : <ChevronRight className="w-3 h-3 text-muted-foreground" />
                        ) : <div className="w-3 h-3" />}
                      </div>
                      
                      <div className="mr-2 shrink-0">
                        {node.status === "success" ? <CheckCircle2 className="w-3 h-3 text-primary" /> : 
                         node.status === "error" ? <XCircle className="w-3 h-3 text-destructive" /> : 
                         <Activity className="w-3 h-3 text-muted-foreground" />}
                      </div>
                      
                      <div className="flex flex-col min-w-0 overflow-hidden">
                        <div className="flex items-center gap-2 truncate">
                          <span className="text-muted-foreground text-[10px] shrink-0">{node.path}</span>
                          <span className="font-semibold truncate">{node.programLabel || formatAddress(node.programId, 4)}</span>
                        </div>
                        <div className="text-[10px] text-muted-foreground truncate flex items-center gap-2">
                          <span>{node.instructionName || "Unknown Instruction"}</span>
                          {node.computeUnits && <span>• {node.computeUnits} CU</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </div>

          <div className="w-1/2 flex flex-col bg-background">
            {selectedNode ? (
              <ScrollArea className="flex-1">
                <div className="p-6 space-y-6">
                  
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-mono font-bold">{selectedNode.programLabel || formatAddress(selectedNode.programId)}</h2>
                      <Badge variant={selectedNode.status === "error" ? "destructive" : "outline"} className="font-mono">
                        {selectedNode.status}
                      </Badge>
                    </div>
                    <div className="text-sm font-mono text-muted-foreground flex items-center gap-4">
                      <span>Path: {selectedNode.path}</span>
                      <span>Program: {selectedNode.programId}</span>
                    </div>
                  </div>

                  {selectedNode.error && (
                    <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md space-y-1">
                      <div className="text-xs text-destructive font-mono flex items-center font-bold">
                        <AlertTriangle className="w-3 h-3 mr-1" />
                        Error {selectedNode.error.code ? `(${selectedNode.error.code})` : ""}
                      </div>
                      <div className="text-sm font-mono text-foreground">{selectedNode.error.message}</div>
                    </div>
                  )}

                  <Separator className="bg-border" />

                  <div className="space-y-3">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Accounts</h3>
                    <div className="grid grid-cols-1 gap-1">
                      {selectedNode.accountKeys.map((key, i) => (
                        <div key={i} className="flex items-center gap-2 p-1.5 bg-card/50 rounded border border-border text-xs font-mono">
                          <span className="text-muted-foreground w-4 text-right">{i}</span>
                          <span className="truncate">{key}</span>
                        </div>
                      ))}
                      {selectedNode.accountKeys.length === 0 && (
                        <div className="text-xs text-muted-foreground font-mono italic">No accounts</div>
                      )}
                    </div>
                  </div>

                  <Separator className="bg-border" />

                  <div className="space-y-3">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Logs</h3>
                    <div className="bg-[#0a0a0c] border border-border rounded-md p-4 overflow-x-auto">
                      {renderLogs(selectedNode.logs)}
                    </div>
                  </div>

                  {selectedNode.rawData && (
                    <>
                      <Separator className="bg-border" />
                      <div className="space-y-3">
                        <h3 className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Raw Data</h3>
                        <div className="bg-[#0a0a0c] border border-border rounded-md p-4 overflow-x-auto text-[11px] font-mono text-muted-foreground break-all">
                          {selectedNode.rawData}
                        </div>
                      </div>
                    </>
                  )}

                </div>
              </ScrollArea>
            ) : (
              <div className="flex-1 flex items-center justify-center text-muted-foreground font-mono text-sm">
                Select a node to view details
              </div>
            )}
          </div>

        </div>
      </main>
    </div>
  );
}
