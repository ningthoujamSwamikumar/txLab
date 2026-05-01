import { useState } from "react";
import { useRoute } from "wouter";
import { useGetIncident } from "@workspace/api-client-react";
import { IncidentSidebar } from "@/components/incidents/IncidentSidebar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Toggle } from "@/components/ui/toggle";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, AlertTriangle, ListFilter, ArrowRight, Wallet, Coins, Code, Database, Search } from "lucide-react";
import { cn, formatAddress, formatLamports } from "@/lib/utils";

export default function IncidentDiff() {
  const [, params] = useRoute("/incidents/:id/diff");
  const id = params?.id || "";
  const { data: bundle, isLoading, error } = useGetIncident(id);
  
  const [selectedPubkey, setSelectedPubkey] = useState<string | null>(null);
  const [onlyChanged, setOnlyChanged] = useState(true);
  const [onlyTokenAccounts, setOnlyTokenAccounts] = useState(false);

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

  const { diffs } = bundle;
  
  const filteredDiffs = diffs.filter(diff => {
    if (onlyChanged) {
      const hasLamportChange = diff.lamports && diff.lamports.delta !== 0;
      const hasTokenChange = diff.tokens && diff.tokens.some(t => t.deltaUiAmount && parseFloat(t.deltaUiAmount) !== 0);
      const hasDecodedChange = diff.decodedFields && diff.decodedFields.length > 0;
      if (!hasLamportChange && !hasTokenChange && !hasDecodedChange) return false;
    }
    if (onlyTokenAccounts) {
      return diff.tokens && diff.tokens.length > 0;
    }
    return true;
  });

  const selectedDiff = diffs.find(d => d.pubkey === selectedPubkey) || filteredDiffs[0];

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <IncidentSidebar id={id} activeTab="diff" />
      
      <main className="flex-1 flex flex-col min-w-0">
        <div className="bg-background/80 backdrop-blur-md border-b border-border p-4 flex items-center justify-between z-10 shrink-0">
          <h1 className="text-xl font-mono font-bold flex items-center">
            State Diff
          </h1>
          <div className="flex items-center space-x-2">
            <Toggle pressed={onlyChanged} font-mono text-xs size="sm" onPressedChange={setOnlyChanged} className="data-[state=on]:bg-primary/20 data-[state=on]:text-primary">
              <ListFilter className="w-3 h-3 mr-2" />
              Only Changed
            </Toggle>
            <Toggle pressed={onlyTokenAccounts} font-mono text-xs size="sm" onPressedChange={setOnlyTokenAccounts} className="data-[state=on]:bg-accent/20 data-[state=on]:text-accent">
              <Coins className="w-3 h-3 mr-2" />
              Only Token Accounts
            </Toggle>
          </div>
        </div>

        <div className="flex-1 flex overflow-hidden">
          
          <div className="w-1/3 border-r border-border flex flex-col bg-card/30 min-w-[250px]">
            <ScrollArea className="flex-1">
              <div className="p-4 space-y-2">
                {filteredDiffs.length === 0 ? (
                  <div className="text-center p-4 text-muted-foreground font-mono text-sm border border-dashed border-border rounded-lg">
                    <Search className="w-6 h-6 mx-auto mb-2 opacity-50" />
                    No accounts match the current filters
                  </div>
                ) : (
                  filteredDiffs.map(diff => {
                    const isSelected = selectedDiff?.pubkey === diff.pubkey;
                    const hasLamportChange = diff.lamports && diff.lamports.delta !== 0;
                    const hasTokenChange = diff.tokens && diff.tokens.some(t => t.deltaUiAmount && parseFloat(t.deltaUiAmount) !== 0);
                    
                    return (
                      <div 
                        key={diff.pubkey}
                        onClick={() => setSelectedPubkey(diff.pubkey)}
                        className={cn(
                          "flex flex-col p-3 rounded-lg cursor-pointer transition-all border",
                          isSelected ? "bg-primary/10 border-primary/30 shadow-sm" : "bg-card border-border hover:border-primary/50"
                        )}
                      >
                        <div className="flex justify-between items-center mb-2">
                          <span className="font-mono text-sm font-bold truncate pr-2">
                            {diff.label || formatAddress(diff.pubkey, 6)}
                          </span>
                          <div className="flex gap-1">
                            {hasLamportChange && <div className="w-2 h-2 rounded-full bg-blue-400" title="SOL changed" />}
                            {hasTokenChange && <div className="w-2 h-2 rounded-full bg-accent" title="Tokens changed" />}
                            {diff.decodedFields && diff.decodedFields.length > 0 && <div className="w-2 h-2 rounded-full bg-primary" title="State changed" />}
                          </div>
                        </div>
                        <div className="text-[10px] text-muted-foreground font-mono truncate">
                          {diff.pubkey}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </ScrollArea>
          </div>

          <div className="flex-1 flex flex-col bg-background">
            {selectedDiff ? (
              <ScrollArea className="flex-1">
                <div className="p-6 space-y-6">
                  
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <h2 className="text-2xl font-mono font-bold">{selectedDiff.label || "Unknown Account"}</h2>
                      <div className="text-sm font-mono text-muted-foreground flex items-center gap-2">
                        {selectedDiff.pubkey}
                      </div>
                    </div>
                    {selectedDiff.executable && (
                      <Badge variant="outline" className="font-mono bg-primary/10 text-primary border-primary/20">Executable</Badge>
                    )}
                  </div>

                  <Tabs defaultValue="balance" className="w-full">
                    <TabsList className="bg-card/50 border border-border h-10 p-1 font-mono text-xs">
                      <TabsTrigger value="balance" className="data-[state=active]:bg-background data-[state=active]:text-foreground">
                        <Wallet className="w-3 h-3 mr-2" /> Balance
                      </TabsTrigger>
                      <TabsTrigger value="tokens" className="data-[state=active]:bg-background data-[state=active]:text-foreground">
                        <Coins className="w-3 h-3 mr-2" /> Tokens
                      </TabsTrigger>
                      <TabsTrigger value="decoded" className="data-[state=active]:bg-background data-[state=active]:text-foreground">
                        <Code className="w-3 h-3 mr-2" /> Decoded State
                      </TabsTrigger>
                      <TabsTrigger value="raw" className="data-[state=active]:bg-background data-[state=active]:text-foreground">
                        <Database className="w-3 h-3 mr-2" /> Raw
                      </TabsTrigger>
                    </TabsList>

                    <div className="mt-6">
                      <TabsContent value="balance" className="space-y-4 m-0">
                        {selectedDiff.lamports ? (
                          <div className="grid grid-cols-3 gap-4">
                            <div className="p-4 bg-card/50 rounded-lg border border-border">
                              <div className="text-xs font-mono text-muted-foreground mb-1 uppercase tracking-wider">Before</div>
                              <div className="font-mono text-sm">{formatLamports(selectedDiff.lamports.before)}</div>
                            </div>
                            <div className="flex items-center justify-center">
                              <ArrowRight className="w-6 h-6 text-muted-foreground" />
                            </div>
                            <div className="p-4 bg-card/50 rounded-lg border border-border">
                              <div className="text-xs font-mono text-muted-foreground mb-1 uppercase tracking-wider">After</div>
                              <div className="font-mono text-sm">{formatLamports(selectedDiff.lamports.after)}</div>
                            </div>
                            <div className="col-span-3 p-4 bg-card rounded-lg border border-border flex justify-between items-center">
                              <div className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Delta</div>
                              <div className={cn(
                                "font-mono font-bold text-lg",
                                selectedDiff.lamports.delta > 0 ? "text-green-400" : selectedDiff.lamports.delta < 0 ? "text-red-400" : "text-muted-foreground"
                              )}>
                                {selectedDiff.lamports.delta > 0 ? "+" : ""}{formatLamports(selectedDiff.lamports.delta)}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="text-center p-8 text-muted-foreground font-mono text-sm">No balance information available.</div>
                        )}
                      </TabsContent>

                      <TabsContent value="tokens" className="space-y-4 m-0">
                        {selectedDiff.tokens && selectedDiff.tokens.length > 0 ? (
                          <div className="space-y-4">
                            {selectedDiff.tokens.map((token, i) => (
                              <div key={i} className="bg-card border border-border rounded-lg p-4 space-y-4">
                                <div className="flex justify-between items-center border-b border-border pb-3">
                                  <div className="font-mono text-sm font-semibold flex items-center">
                                    Mint: <span className="text-accent ml-2">{formatAddress(token.mint, 6)}</span>
                                  </div>
                                  {token.owner && <div className="text-xs font-mono text-muted-foreground">Owner: {formatAddress(token.owner, 4)}</div>}
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                  <div className="flex flex-col">
                                    <span className="text-[10px] text-muted-foreground font-mono uppercase">Before</span>
                                    <span className="font-mono text-sm">{token.beforeUiAmount || "0"}</span>
                                  </div>
                                  <div className="flex flex-col items-center justify-center">
                                    <ArrowRight className="w-4 h-4 text-muted-foreground" />
                                  </div>
                                  <div className="flex flex-col items-end">
                                    <span className="text-[10px] text-muted-foreground font-mono uppercase">After</span>
                                    <span className="font-mono text-sm">{token.afterUiAmount || "0"}</span>
                                  </div>
                                </div>
                                <div className="flex justify-between items-center pt-2">
                                  <span className="text-[10px] text-muted-foreground font-mono uppercase">Delta</span>
                                  <span className={cn(
                                    "font-mono font-bold",
                                    parseFloat(token.deltaUiAmount || "0") > 0 ? "text-green-400" : parseFloat(token.deltaUiAmount || "0") < 0 ? "text-red-400" : "text-muted-foreground"
                                  )}>
                                    {parseFloat(token.deltaUiAmount || "0") > 0 ? "+" : ""}{token.deltaUiAmount || "0"}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-center p-8 text-muted-foreground font-mono text-sm">No token changes for this account.</div>
                        )}
                      </TabsContent>

                      <TabsContent value="decoded" className="space-y-4 m-0">
                        {selectedDiff.decodedFields && selectedDiff.decodedFields.length > 0 ? (
                          <div className="bg-[#0a0a0c] border border-border rounded-lg overflow-hidden">
                            <table className="w-full text-sm font-mono">
                              <thead className="bg-card border-b border-border">
                                <tr>
                                  <th className="text-left p-3 text-xs uppercase tracking-wider text-muted-foreground font-medium">Field Path</th>
                                  <th className="text-left p-3 text-xs uppercase tracking-wider text-muted-foreground font-medium">Before</th>
                                  <th className="text-left p-3 text-xs uppercase tracking-wider text-muted-foreground font-medium">After</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border">
                                {selectedDiff.decodedFields.map((field, i) => {
                                  const isChanged = field.before !== field.after;
                                  return (
                                    <tr key={i} className={isChanged ? "bg-primary/5" : ""}>
                                      <td className="p-3 text-primary">{field.path}</td>
                                      <td className="p-3 text-red-400/80 break-all max-w-[200px]">{field.before || "null"}</td>
                                      <td className="p-3 text-green-400/80 break-all max-w-[200px]">{field.after || "null"}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="text-center p-8 text-muted-foreground font-mono text-sm border border-dashed border-border rounded-lg">
                            Could not decode state or no IDL available.
                          </div>
                        )}
                      </TabsContent>

                      <TabsContent value="raw" className="space-y-4 m-0">
                        <div className="bg-[#0a0a0c] border border-border rounded-lg p-4 font-mono text-xs overflow-x-auto">
                          <pre className="text-muted-foreground">
                            {JSON.stringify({
                              pubkey: selectedDiff.pubkey,
                              owner: selectedDiff.owner,
                              executable: selectedDiff.executable,
                              lamports: selectedDiff.lamports,
                            }, null, 2)}
                          </pre>
                        </div>
                      </TabsContent>
                    </div>
                  </Tabs>

                </div>
              </ScrollArea>
            ) : (
              <div className="flex-1 flex items-center justify-center text-muted-foreground font-mono text-sm">
                Select an account to view state differences
              </div>
            )}
          </div>

        </div>
      </main>
    </div>
  );
}
