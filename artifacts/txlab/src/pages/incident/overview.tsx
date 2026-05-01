import { useRoute } from "wouter";
import { useGetIncident } from "@workspace/api-client-react";
import { IncidentSidebar } from "@/components/incidents/IncidentSidebar";
import { ExportModal } from "@/components/incidents/ExportModal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Loader2, Copy, Zap, AlertTriangle, ArrowRight, ExternalLink, Download, FileJson } from "lucide-react";
import { cn, formatAddress, formatLamports, formatNumber } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

export default function IncidentOverview() {
  const [, params] = useRoute("/incidents/:id");
  const id = params?.id || "";
  const { data: bundle, isLoading, error } = useGetIncident(id);
  const { toast } = useToast();
  const [exportOpen, setExportOpen] = useState(false);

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
        <p className="text-muted-foreground font-mono text-sm max-w-md text-center">
          {error?.data?.error || error?.message || "The incident could not be found or failed to load."}
        </p>
      </div>
    );
  }

  const { incident, likelyCause, touchedPrograms, touchedAccounts } = bundle;

  const copySignature = () => {
    navigator.clipboard.writeText(incident.signature);
    toast({
      title: "Copied",
      description: "Signature copied to clipboard",
    });
  };

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <IncidentSidebar id={id} activeTab="overview" />
      
      <main className="flex-1 overflow-y-auto">
        <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border p-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <h1 className="text-xl font-mono font-bold flex items-center">
              Overview
            </h1>
          </div>
          <div className="flex items-center space-x-2">
            <Button variant="outline" size="sm" onClick={copySignature} className="font-mono text-xs">
              <Copy className="w-3 h-3 mr-2" />
              Copy Signature
            </Button>
            <Button size="sm" onClick={() => setExportOpen(true)} className="font-mono text-xs">
              <Download className="w-3 h-3 mr-2" />
              Export
            </Button>
          </div>
        </div>

        <div className="p-6 space-y-6 max-w-7xl mx-auto">
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            <div className="lg:col-span-2 space-y-6">
              
              <Card className="bg-card border-border">
                <CardHeader className="pb-4">
                  <CardTitle className="text-sm font-mono uppercase tracking-wider text-muted-foreground flex items-center">
                    <FileJson className="w-4 h-4 mr-2" />
                    Transaction Summary
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="space-y-1">
                      <div className="text-xs text-muted-foreground font-mono">Status</div>
                      <div className="font-mono text-sm">
                        <Badge variant={incident.status === "error" ? "destructive" : "default"} className={incident.status === "success" ? "bg-primary/20 text-primary hover:bg-primary/30" : ""}>
                          {incident.status}
                        </Badge>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs text-muted-foreground font-mono">Compute Units</div>
                      <div className="font-mono text-sm">{formatNumber(incident.computeUnitsConsumed)}</div>
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs text-muted-foreground font-mono">Fee</div>
                      <div className="font-mono text-sm">{formatLamports(incident.fee)}</div>
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs text-muted-foreground font-mono">Slot</div>
                      <div className="font-mono text-sm">{formatNumber(incident.slot)}</div>
                    </div>
                  </div>
                  {incident.errorSummary && (
                    <div className="mt-4 p-3 bg-destructive/10 border border-destructive/20 rounded-md">
                      <div className="text-xs text-destructive font-mono mb-1 flex items-center">
                        <AlertTriangle className="w-3 h-3 mr-1" />
                        Error Summary
                      </div>
                      <div className="text-sm font-mono text-foreground">{incident.errorSummary}</div>
                    </div>
                  )}
                  {incident.note && (
                    <div className="mt-4 p-3 bg-muted/30 border border-border rounded-md">
                      <div className="text-xs text-muted-foreground font-mono mb-1">Note</div>
                      <div className="text-sm text-foreground">{incident.note}</div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {likelyCause && (
                <Card className="border-primary/30 bg-primary/5">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-mono uppercase tracking-wider text-primary flex items-center justify-between">
                      <div className="flex items-center">
                        <Zap className="w-4 h-4 mr-2" />
                        Root Cause Analysis
                      </div>
                      <Badge variant="outline" className="font-mono text-[10px] border-primary/50 text-primary">
                        {(likelyCause.confidence * 100).toFixed(0)}% Confidence
                      </Badge>
                    </CardTitle>
                    <CardDescription className="text-foreground font-medium text-lg mt-2">
                      {likelyCause.title}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {likelyCause.description && (
                      <p className="text-sm text-muted-foreground">{likelyCause.description}</p>
                    )}
                    
                    <div className="space-y-2 mt-4">
                      <div className="text-xs font-mono text-muted-foreground">Evidence</div>
                      {likelyCause.evidence.map((ev, i) => (
                        <div key={i} className="p-2 bg-background/50 border border-border rounded font-mono text-xs text-foreground">
                          {ev}
                        </div>
                      ))}
                    </div>

                    {likelyCause.suggestedVariant && (
                      <div className="mt-4 flex items-center text-sm font-mono text-primary bg-primary/10 p-3 rounded-md border border-primary/20">
                        <ArrowRight className="w-4 h-4 mr-2" />
                        Suggested Replay Variant: <span className="font-bold ml-2">{likelyCause.suggestedVariant}</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

            </div>

            <div className="space-y-6">
              
              <Card className="bg-card border-border">
                <CardHeader className="pb-4">
                  <CardTitle className="text-sm font-mono uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                    <span>Touched Programs</span>
                    <Badge variant="secondary" className="font-mono">{touchedPrograms.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
                    {touchedPrograms.map((prog, i) => (
                      <div key={i} className="flex flex-col space-y-1 p-2 rounded hover:bg-muted/30 transition-colors">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-sm font-semibold text-foreground">
                            {prog.label || formatAddress(prog.programId, 6)}
                          </span>
                          {prog.failed && (
                            <Badge variant="destructive" className="text-[10px] h-4 px-1 font-mono">Failed</Badge>
                          )}
                        </div>
                        <div className="flex justify-between items-center text-xs text-muted-foreground font-mono">
                          <span className="truncate w-32" title={prog.programId}>{prog.programId}</span>
                          <span>{prog.instructionCount} ix</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-card border-border">
                <CardHeader className="pb-4">
                  <CardTitle className="text-sm font-mono uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                    <span>Top Account Deltas</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {touchedAccounts.filter(a => a.lamportDelta || a.tokenChange).slice(0, 5).map((acc, i) => (
                      <div key={i} className="flex justify-between items-center p-2 rounded hover:bg-muted/30 transition-colors">
                        <div className="flex flex-col">
                          <span className="font-mono text-xs font-semibold text-foreground">
                            {acc.label || formatAddress(acc.pubkey, 4)}
                          </span>
                          <span className="text-[10px] font-mono text-muted-foreground">
                            {acc.owner ? (acc.owner.length > 20 ? formatAddress(acc.owner, 4) : acc.owner) : 'Unknown'}
                          </span>
                        </div>
                        <div className="flex flex-col items-end">
                          {acc.lamportDelta ? (
                            <span className={cn("font-mono text-xs", acc.lamportDelta > 0 ? "text-green-400" : "text-red-400")}>
                              {acc.lamportDelta > 0 ? "+" : ""}{(acc.lamportDelta / 1e9).toFixed(4)} SOL
                            </span>
                          ) : null}
                          {acc.tokenChange ? (
                            <span className="font-mono text-xs text-blue-400">
                              {acc.tokenChange}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ))}
                    {touchedAccounts.filter(a => a.lamportDelta || a.tokenChange).length === 0 && (
                      <div className="text-sm text-muted-foreground font-mono text-center py-4">
                        No significant deltas
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

            </div>

          </div>

        </div>
      </main>

      <ExportModal 
        incidentId={id} 
        open={exportOpen} 
        onOpenChange={setExportOpen} 
      />
    </div>
  );
}
