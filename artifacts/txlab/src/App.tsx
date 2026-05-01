import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Home from "@/pages/home";
import IncidentOverview from "@/pages/incident/overview";
import IncidentTimeline from "@/pages/incident/timeline";
import IncidentDiff from "@/pages/incident/diff";
import IncidentReplays from "@/pages/incident/replays";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/incidents/:id" component={IncidentOverview} />
      <Route path="/incidents/:id/timeline" component={IncidentTimeline} />
      <Route path="/incidents/:id/diff" component={IncidentDiff} />
      <Route path="/incidents/:id/replays" component={IncidentReplays} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
