import { useState } from "react";
import { useRoute } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetIncident, 
  useListReplays, 
  useCreateReplay,
  getListReplaysQueryKey,
  ReplayVariant
} from "@workspace/api-client-react";
import { IncidentSidebar } from "@/components/incidents/IncidentSidebar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { Loader2, AlertTriangle, Play, CheckCircle2, XCircle, Activity, Zap, ShieldAlert, Cpu, Hash, ArrowRight } from "lucide-react";
import { cn, formatNumber } from "@/lib/utils";

export default function IncidentReplays() {
  const [, params] = useRoute("/incidents/:id/replays");
  const id = params?.id || "";
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: bundle, isLoading: loadingIncident, error } = useGetIncident(id);
  const { data: replays, isLoading: loadingReplays } = useListReplays(id);
  
  const createReplayMutation = useCreateReplay({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListReplaysQueryKey(id) });
        toast({
          title: "Replay Complete",
          description: "Variant execution finished successfully.",
        });
      },
      onError: (err) => {
        toast({
          variant: "destructive",
          title: "Replay Failed",
          description: err.data?.error || err.message || "Failed to execute replay variant.",
        });
      }
    }
  });

  const [selectedReplayId, setSelectedReplayId] = useState<string | null>(null);

  if (loadingIncident) {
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

  const { incident } = bundle;
  const selectedReplay = replays?.find(r => r.id === selectedReplayId) || replays?.[0];

  const variants: { id: ReplayVariant; label: string; icon: any; desc: string }[] = [
    { id: "fresh_blockhash", label: "Fresh Blockhash", icon: Hash, desc: "Re-simulate with a current recent blockhash" },
    { id: "higher_compute", label: "Higher Compute Limit", icon: Cpu, desc: "Run with max compute units (1.4M)" },
    { id: "higher_priority_fee", label: "Higher Priority Fee", icon: Zap, desc: "Simulate with 10x compute unit price" },
    { id: "signer_check", label: "Signer Validation", icon: ShieldAlert, desc: "Check for missing signer bugs" },
    { id: "ata_check", label: "ATA Presence", icon: Activity, desc: "Verify Associated Token Account constraints" },
  ];

  const runVariant = (variant: ReplayVariant) => {
    createReplayMutation.mutate({ id, data: { variant } });
  };

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <IncidentSidebar id={id} activeTab="replays" />
      
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <div className="bg-background/80 backdrop-blur-md border-b border-border p-4 z-10 shrink-0 sticky top-0">
          <h1 className="text-xl font-mono font-bold flex items-center">
            Replay Variants
          </h1>
        </div>

        <div className="p-6 space-y-8 max-w-7xl mx-auto w-full">
          
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-mono uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                <span>Original Outcome</span>
                <Badge variant={incident.status === "error" ? "destructive" : "default"} className={incident.status === "success" ? "bg-primary/20 text-primary" : ""}>
                  {incident.status}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm font-mono">
                <div className="space-y-1">
                  <div className="text-xs text-muted-foreground">Compute Units</div>
                  <div>{formatNumber(incident.computeUnitsConsumed)}</div>
                </div>
                <div className="col-span-3 space-y-1">
                  <div className="text-xs text-muted-foreground">Error Summary</div>
                  <div className={incident.status === "error" ? "text-destructive font-bold" : "text-muted-foreground"}>
                    {incident.errorSummary || "None"}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Run Variant</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
              {variants.map(v => {
                const Icon = v.icon;
                const isRunning = createReplayMutation.isPending && createReplayMutation.variables?.data.variant === v.id;
                
                return (
                  <Button 
                    key={v.id}
                    variant="outline" 
                    className="h-auto py-3 px-4 flex flex-col items-start gap-2 border-border hover:border-primary/50 hover:bg-card justify-start text-left"
                    onClick={() => runVariant(v.id)}
                    disabled={createReplayMutation.isPending}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className="flex items-center gap-2 text-foreground font-mono text-xs font-bold">
                        <Icon className="w-4 h-4 text-primary" />
                        {v.label}
                      </div>
                      {isRunning ? <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" /> : <Play className="w-3 h-3 text-muted-foreground" />}
                    </div>
                    <span className="text-[10px] text-muted-foreground font-mono whitespace-normal">{v.desc}</span>
                  </Button>
                );
              })}
            </div>
          </div>

          <Separator className="bg-border" />

          <div className="space-y-4">
            <h3 className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Replay Results</h3>
            
            {loadingReplays ? (
              <div className="flex items-center justify-center p-8">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : !replays || replays.length === 0 ? (
              <div className="text-center p-8 text-muted-foreground font-mono text-sm border border-dashed border-border rounded-lg">
                <Activity className="w-6 h-6 mx-auto mb-2 opacity-50" />
                No replays run yet. Select a variant above to simulate.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                
                <div className="lg:col-span-1 space-y-2">
                  {replays.map(replay => (
                    <div 
                      key={replay.id}
                      onClick={() => setSelectedReplayId(replay.id)}
                      className={cn(
                        "p-3 rounded-lg border cursor-pointer transition-colors flex flex-col gap-2",
                        selectedReplayId === replay.id || (!selectedReplayId && selectedReplay?.id === replay.id)
                          ? "bg-primary/10 border-primary/30" 
                          : "bg-card border-border hover:border-primary/50"
                      )}
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-mono text-xs font-bold flex items-center">
                          {(() => { const Icon = variants.find(v => v.id === replay.variant)?.icon; return Icon ? <Icon className="w-3 h-3 mr-2 text-primary" /> : null; })()}
                          {variants.find(v => v.id === replay.variant)?.label || replay.variant}
                        </span>
                        {replay.status === "success" ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <XCircle className="w-4 h-4 text-destructive" />}
                      </div>
                      <div className="text-[10px] font-mono text-muted-foreground flex justify-between">
                        <span>{new Date(replay.createdAt).toLocaleTimeString()}</span>
                        {replay.diffFromOriginal.statusChanged && <Badge variant="outline" className="text-[9px] h-4 bg-accent/10 text-accent border-accent/20">Status Changed</Badge>}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="lg:col-span-2">
                  {selectedReplay && (
                    <Card className="bg-card border-border shadow-lg">
                      <CardHeader className="pb-4 border-b border-border">
                        <div className="flex justify-between items-center">
                          <CardTitle className="text-sm font-mono flex items-center">
                            {variants.find(v => v.id === selectedReplay.variant)?.label || selectedReplay.variant} Result
                          </CardTitle>
                          <Badge variant={selectedReplay.status === "error" ? "destructive" : "outline"} className={selectedReplay.status === "success" ? "border-green-400 text-green-400" : ""}>
                            {selectedReplay.status}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="p-0">
                        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border">
                          
                          <div className="p-4 space-y-4">
                            <h4 className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Original</h4>
                            <div className="space-y-3 font-mono text-xs">
                              <div className="flex justify-between">
                                <span className="text-muted-foreground">Status</span>
                                <span className={incident.status === "error" ? "text-destructive" : "text-green-400"}>{incident.status}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-muted-foreground">Compute</span>
                                <span>{formatNumber(incident.computeUnitsConsumed)}</span>
                              </div>
                              <div className="flex flex-col gap-1">
                                <span className="text-muted-foreground">Error</span>
                                <span className="break-words">{incident.errorSummary || "None"}</span>
                              </div>
                            </div>
                          </div>

                          <div className="p-4 space-y-4 bg-primary/5">
                            <h4 className="text-[10px] font-mono uppercase tracking-wider text-primary">Replay Run</h4>
                            <div className="space-y-3 font-mono text-xs">
                              <div className="flex justify-between">
                                <span className="text-muted-foreground">Status</span>
                                <span className={cn(
                                  selectedReplay.status === "error" ? "text-destructive" : "text-green-400",
                                  selectedReplay.diffFromOriginal.statusChanged && "font-bold underline decoration-accent underline-offset-2"
                                )}>
                                  {selectedReplay.status}
                                </span>
                              </div>
                              <div className="flex justify-between items-center">
                                <span className="text-muted-foreground">Compute</span>
                                <div className="flex items-center gap-2">
                                  <span>{formatNumber(selectedReplay.computeUnits)}</span>
                                  {selectedReplay.diffFromOriginal.computeUnitDelta !== undefined && selectedReplay.diffFromOriginal.computeUnitDelta !== 0 && (
                                    <span className={selectedReplay.diffFromOriginal.computeUnitDelta > 0 ? "text-red-400" : "text-green-400"}>
                                      ({selectedReplay.diffFromOriginal.computeUnitDelta > 0 ? "+" : ""}{formatNumber(selectedReplay.diffFromOriginal.computeUnitDelta)})
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="flex flex-col gap-1">
                                <span className="text-muted-foreground">Error</span>
                                <span className={cn(
                                  "break-words",
                                  selectedReplay.diffFromOriginal.errorChanged && "text-accent font-bold"
                                )}>
                                  {selectedReplay.error?.message || "None"}
                                </span>
                              </div>
                            </div>
                          </div>

                        </div>

                        {(selectedReplay.diffFromOriginal.addedLogLines?.length || selectedReplay.diffFromOriginal.removedLogLines?.length) ? (
                          <div className="p-4 border-t border-border space-y-3 bg-[#0a0a0c]">
                            <h4 className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Log Differences</h4>
                            <div className="font-mono text-[11px] space-y-1 break-all">
                              {selectedReplay.diffFromOriginal.removedLogLines?.map((line, i) => (
                                <div key={`rm-${i}`} className="text-red-400/80 bg-red-400/10 px-2 py-0.5 rounded flex gap-2">
                                  <span className="select-none">-</span>
                                  <span>{line}</span>
                                </div>
                              ))}
                              {selectedReplay.diffFromOriginal.addedLogLines?.map((line, i) => (
                                <div key={`add-${i}`} className="text-green-400/80 bg-green-400/10 px-2 py-0.5 rounded flex gap-2">
                                  <span className="select-none">+</span>
                                  <span>{line}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : null}

                      </CardContent>
                    </Card>
                  )}
                </div>

              </div>
            )}
          </div>

        </div>
      </main>
    </div>
  );
}
