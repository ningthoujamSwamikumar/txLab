import { useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { motion } from "framer-motion";
import { Terminal, ArrowRight, Activity, AlertTriangle, Box, FileCode, CheckCircle2, XCircle, Search } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { formatAddress, formatNumber } from "@/lib/utils";

import { 
  useListSamples, 
  useGetStats, 
  useListIncidents, 
  useImportIncident,
  getListIncidentsQueryKey,
  Cluster
} from "@workspace/api-client-react";

const importSchema = z.object({
  signature: z.string().min(64, "Signature must be at least 64 characters long").max(100),
  cluster: z.enum(["mainnet-beta", "devnet", "testnet"]),
  note: z.string().optional(),
});

type ImportFormValues = z.infer<typeof importSchema>;

export default function Home() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: samples, isLoading: loadingSamples } = useListSamples();
  const { data: stats, isLoading: loadingStats } = useGetStats();
  const { data: incidents, isLoading: loadingIncidents } = useListIncidents();
  
  const importMutation = useImportIncident({
    mutation: {
      onSuccess: (data) => {
        queryClient.invalidateQueries({ queryKey: getListIncidentsQueryKey() });
        toast({
          title: "Incident Imported",
          description: `Successfully imported ${formatAddress(data.signature)}`,
        });
        setLocation(`/incidents/${data.id}`);
      },
      onError: (error) => {
        toast({
          variant: "destructive",
          title: "Import Failed",
          description: error.data?.error || error.message || "Failed to import incident. Please check the signature and cluster.",
        });
      }
    }
  });

  const form = useForm<ImportFormValues>({
    resolver: zodResolver(importSchema),
    defaultValues: {
      signature: "",
      cluster: "mainnet-beta",
      note: "",
    },
  });

  function onSubmit(data: ImportFormValues) {
    importMutation.mutate({ data });
  }

  const handleSampleClick = (sample: any) => {
    form.setValue("signature", sample.signature);
    form.setValue("cluster", sample.cluster);
    // Automatically submit for convenience
    onSubmit({ signature: sample.signature, cluster: sample.cluster, note: `Sample: ${sample.label}` });
  };

  const loadingSteps = ["Fetching transaction...", "Decoding instructions...", "Building incident bundle..."];
  const currentLoadingStep = importMutation.isPending ? Math.floor((Date.now() % 3000) / 1000) : 0;

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <main className="flex-1 flex flex-col items-center justify-center p-6 md:p-12 relative overflow-hidden">
        
        <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/5 blur-[120px] rounded-full" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-accent/5 blur-[120px] rounded-full" />
        </div>

        <div className="max-w-2xl w-full z-10 space-y-8">
          <div className="text-center space-y-4">
            <div className="inline-flex items-center justify-center p-2 bg-primary/10 rounded-xl mb-4 border border-primary/20">
              <Terminal className="w-6 h-6 text-primary" />
            </div>
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground">
              Replay a Solana incident.
            </h1>
            <p className="text-lg text-muted-foreground max-w-xl mx-auto font-mono">
              Paste a signature. Get a reproducible incident bundle.
            </p>
          </div>

          <Card className="border-border shadow-2xl bg-card/60 backdrop-blur-xl overflow-hidden">
            <CardContent className="p-6">
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  <FormField
                    control={form.control}
                    name="signature"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Transaction Signature</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="5V1c..." 
                            className="font-mono text-sm h-12 bg-background border-border focus-visible:ring-primary" 
                            autoComplete="off"
                            spellCheck={false}
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="cluster"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Cluster</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger className="font-mono h-10 bg-background">
                                <SelectValue placeholder="Select a cluster" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="mainnet-beta" className="font-mono">mainnet-beta</SelectItem>
                              <SelectItem value="devnet" className="font-mono">devnet</SelectItem>
                              <SelectItem value="testnet" className="font-mono">testnet</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="note"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Optional Note</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="e.g. Swap failed during launch" 
                              className="font-mono text-sm h-10 bg-background" 
                              {...field} 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <Button 
                    type="submit" 
                    className="w-full h-12 text-base font-semibold shadow-lg transition-all"
                    disabled={importMutation.isPending}
                  >
                    {importMutation.isPending ? (
                      <div className="flex items-center space-x-2">
                        <Activity className="w-5 h-5 animate-pulse text-primary-foreground" />
                        <span className="font-mono text-sm">{loadingSteps[currentLoadingStep]}</span>
                      </div>
                    ) : (
                      <>
                        <Terminal className="w-5 h-5 mr-2" />
                        Import Incident
                      </>
                    )}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>

          {/* Sample Incidents */}
          <div className="space-y-4">
            <h3 className="text-xs font-mono uppercase tracking-wider text-muted-foreground flex items-center">
              <Search className="w-3 h-3 mr-2" />
              Try a sample incident
            </h3>
            
            {loadingSamples ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[1, 2].map(i => <div key={i} className="h-20 bg-muted/20 animate-pulse rounded-lg border border-border" />)}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {samples?.map((sample, idx) => (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    key={sample.signature}
                  >
                    <Card 
                      className="cursor-pointer hover:border-primary/50 hover:bg-card transition-all group"
                      onClick={() => handleSampleClick(sample)}
                    >
                      <CardContent className="p-4 flex flex-col h-full justify-between gap-2">
                        <div className="flex justify-between items-start">
                          <span className="font-semibold text-sm">{sample.label}</span>
                          <Badge variant="outline" className="text-[10px] font-mono">{sample.cluster}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-1">{sample.description}</p>
                        <div className="flex justify-between items-center mt-1">
                          <span className="text-[10px] font-mono text-muted-foreground truncate w-32">
                            {formatAddress(sample.signature, 6)}
                          </span>
                          <ArrowRight className="w-3 h-3 text-muted-foreground group-hover:text-primary transition-colors" />
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Right Sidebar - Workspace Stats & Recent */}
      <aside className="w-full md:w-80 lg:w-96 border-l border-border bg-card/30 backdrop-blur-md flex flex-col h-auto md:h-screen overflow-y-auto">
        <div className="p-6 space-y-8">
          
          <div className="space-y-4">
            <h2 className="text-sm font-mono font-semibold flex items-center text-foreground">
              <Activity className="w-4 h-4 mr-2 text-primary" />
              Workspace Activity
            </h2>
            
            {loadingStats ? (
              <div className="space-y-4">
                <div className="h-16 bg-muted/20 animate-pulse rounded border border-border" />
                <div className="h-32 bg-muted/20 animate-pulse rounded border border-border" />
              </div>
            ) : stats ? (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-background rounded border border-border">
                    <div className="text-2xl font-mono font-bold text-foreground">{formatNumber(stats.totalIncidents)}</div>
                    <div className="text-[10px] uppercase font-mono text-muted-foreground tracking-wider mt-1">Incidents</div>
                  </div>
                  <div className="p-3 bg-background rounded border border-border">
                    <div className="text-2xl font-mono font-bold text-foreground">{formatNumber(stats.totalReplays)}</div>
                    <div className="text-[10px] uppercase font-mono text-muted-foreground tracking-wider mt-1">Replays</div>
                  </div>
                </div>

                {stats.errorBreakdown.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Error Breakdown</h3>
                    <div className="space-y-2">
                      {stats.errorBreakdown.map((err) => (
                        <div key={err.code} className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground flex items-center">
                            <AlertTriangle className="w-3 h-3 mr-2 text-destructive" />
                            {err.code}
                          </span>
                          <span className="font-mono">{formatNumber(err.count)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {stats.topPrograms.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Top Failing Programs</h3>
                    <div className="space-y-2">
                      {stats.topPrograms.map((prog) => (
                        <div key={prog.programId} className="flex flex-col gap-1 p-2 bg-background rounded border border-border/50">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-semibold">{prog.label || formatAddress(prog.programId, 4)}</span>
                            <Badge variant="secondary" className="font-mono text-[10px]">{formatNumber(prog.count)}</Badge>
                          </div>
                          {!prog.label && (
                            <span className="text-[10px] font-mono text-muted-foreground truncate">{prog.programId}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <div className="space-y-4">
            <h2 className="text-sm font-mono font-semibold flex items-center text-foreground">
              <Box className="w-4 h-4 mr-2 text-accent" />
              Recent Incidents
            </h2>
            
            {loadingIncidents ? (
               <div className="space-y-2">
                 {[1, 2, 3].map(i => <div key={i} className="h-12 bg-muted/20 animate-pulse rounded border border-border" />)}
               </div>
            ) : incidents && incidents.length > 0 ? (
              <div className="space-y-2">
                {incidents.map((inc) => (
                  <div 
                    key={inc.id}
                    onClick={() => setLocation(`/incidents/${inc.id}`)}
                    className="p-3 bg-background rounded border border-border hover:border-primary/50 cursor-pointer transition-colors group flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      {inc.status === "success" ? (
                        <CheckCircle2 className="w-4 h-4 text-primary" />
                      ) : inc.status === "error" ? (
                        <XCircle className="w-4 h-4 text-destructive" />
                      ) : (
                        <Activity className="w-4 h-4 text-muted-foreground" />
                      )}
                      <div className="flex flex-col">
                        <span className="text-xs font-mono font-semibold group-hover:text-primary transition-colors">
                          {formatAddress(inc.signature, 6)}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(inc.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-[9px] font-mono uppercase bg-card/50">
                      {inc.cluster === "mainnet-beta" ? "mainnet" : inc.cluster}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 text-center border border-dashed border-border rounded-lg">
                <FileCode className="w-6 h-6 mx-auto mb-2 text-muted-foreground/50" />
                <p className="text-xs text-muted-foreground font-mono">No incidents yet.<br/>Paste a signature to get started.</p>
              </div>
            )}
          </div>

        </div>
      </aside>
    </div>
  );
}
