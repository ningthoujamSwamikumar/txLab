import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Download, Copy, FileJson, FileText, Github, Loader2 } from "lucide-react";
import { useExportIncident, getExportIncidentQueryKey } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

interface ExportModalProps {
  incidentId: string;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function ExportModal({ incidentId, trigger, open, onOpenChange }: ExportModalProps) {
  const { toast } = useToast();
  const [format, setFormat] = useState<"json" | "md" | "github">("json");
  const [includeLogs, setIncludeLogs] = useState(true);
  const [includeAccounts, setIncludeAccounts] = useState(true);
  const [includeReplays, setIncludeReplays] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const exportParams = {
    format,
    includeRawLogs: includeLogs,
    includeAccountSnapshots: includeAccounts,
    includeReplays: includeReplays,
  };
  const exportQuery = useExportIncident(incidentId, exportParams, {
    query: {
      enabled: false,
      queryKey: getExportIncidentQueryKey(incidentId, exportParams),
    },
  });

  const handleDownload = async () => {
    setIsExporting(true);
    try {
      const result = await exportQuery.refetch();
      if (result.data) {
        const blob = new Blob([result.data.content], { type: "text/plain" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = result.data.filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        
        toast({
          title: "Export Successful",
          description: `Downloaded ${result.data.filename}`,
        });
        
        if (onOpenChange) onOpenChange(false);
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Export Failed",
        description: "Failed to generate export file.",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopy = async () => {
    setIsExporting(true);
    try {
      const result = await exportQuery.refetch();
      if (result.data) {
        await navigator.clipboard.writeText(result.data.content);
        toast({
          title: "Copied to Clipboard",
          description: "Export content copied to clipboard.",
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Copy Failed",
        description: "Failed to copy export content.",
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="sm:max-w-[425px] border-border bg-card">
        <DialogHeader>
          <DialogTitle className="font-mono flex items-center">
            <Download className="w-4 h-4 mr-2" />
            Export Incident Bundle
          </DialogTitle>
          <DialogDescription className="font-mono text-xs">
            Generate a reproducible bundle or summary report for this incident.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 py-4">
          <div className="space-y-4">
            <Label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Format</Label>
            <RadioGroup value={format} onValueChange={(v) => setFormat(v as any)} className="grid grid-cols-1 gap-2">
              <Label
                htmlFor="format-json"
                className={`flex items-center space-x-3 rounded-md border p-3 cursor-pointer transition-colors ${format === "json" ? "border-primary bg-primary/10" : "border-border hover:bg-secondary"}`}
              >
                <RadioGroupItem value="json" id="format-json" />
                <FileJson className={`w-4 h-4 ${format === "json" ? "text-primary" : "text-muted-foreground"}`} />
                <div className="space-y-1">
                  <p className="text-sm font-medium leading-none">Incident Bundle JSON</p>
                  <p className="text-xs text-muted-foreground font-mono">Full reproducible data</p>
                </div>
              </Label>

              <Label
                htmlFor="format-md"
                className={`flex items-center space-x-3 rounded-md border p-3 cursor-pointer transition-colors ${format === "md" ? "border-primary bg-primary/10" : "border-border hover:bg-secondary"}`}
              >
                <RadioGroupItem value="md" id="format-md" />
                <FileText className={`w-4 h-4 ${format === "md" ? "text-primary" : "text-muted-foreground"}`} />
                <div className="space-y-1">
                  <p className="text-sm font-medium leading-none">Markdown Summary</p>
                  <p className="text-xs text-muted-foreground font-mono">Human-readable report</p>
                </div>
              </Label>

              <Label
                htmlFor="format-github"
                className={`flex items-center space-x-3 rounded-md border p-3 cursor-pointer transition-colors ${format === "github" ? "border-primary bg-primary/10" : "border-border hover:bg-secondary"}`}
              >
                <RadioGroupItem value="github" id="format-github" />
                <Github className={`w-4 h-4 ${format === "github" ? "text-primary" : "text-muted-foreground"}`} />
                <div className="space-y-1">
                  <p className="text-sm font-medium leading-none">GitHub Issue Draft</p>
                  <p className="text-xs text-muted-foreground font-mono">Pre-formatted issue template</p>
                </div>
              </Label>
            </RadioGroup>
          </div>

          <div className="space-y-4">
            <Label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Include Options</Label>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="include-logs" className="text-sm font-normal">Include raw transaction logs</Label>
                <Switch id="include-logs" checked={includeLogs} onCheckedChange={setIncludeLogs} />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="include-accounts" className="text-sm font-normal">Include account state snapshots</Label>
                <Switch id="include-accounts" checked={includeAccounts} onCheckedChange={setIncludeAccounts} />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="include-replays" className="text-sm font-normal">Include replay run results</Label>
                <Switch id="include-replays" checked={includeReplays} onCheckedChange={setIncludeReplays} />
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="flex sm:justify-between gap-2">
          <Button variant="outline" onClick={handleCopy} disabled={isExporting} className="w-full sm:w-auto font-mono">
            {isExporting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Copy className="w-4 h-4 mr-2" />}
            Copy
          </Button>
          <Button onClick={handleDownload} disabled={isExporting} className="w-full sm:w-auto font-mono">
            {isExporting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
            Download
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
