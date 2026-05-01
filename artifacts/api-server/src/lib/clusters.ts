export const CLUSTERS = ["mainnet-beta", "devnet", "testnet"] as const;
export type Cluster = (typeof CLUSTERS)[number];

export function clusterEndpoint(cluster: Cluster): string {
  switch (cluster) {
    case "mainnet-beta":
      return "https://api.mainnet-beta.solana.com";
    case "devnet":
      return "https://api.devnet.solana.com";
    case "testnet":
      return "https://api.testnet.solana.com";
  }
}

export function isCluster(value: unknown): value is Cluster {
  return typeof value === "string" && (CLUSTERS as readonly string[]).includes(value);
}
