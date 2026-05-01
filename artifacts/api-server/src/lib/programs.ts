// Curated mapping of well-known Solana program IDs to human-readable labels.
// Used purely for display in the timeline and touched-programs lists.

const PROGRAM_LABELS: Record<string, string> = {
  "11111111111111111111111111111111": "System Program",
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA": "SPL Token",
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb": "SPL Token-2022",
  "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL": "Associated Token Account",
  "ComputeBudget111111111111111111111111111111": "Compute Budget",
  "Vote111111111111111111111111111111111111111": "Vote Program",
  "Stake11111111111111111111111111111111111111": "Stake Program",
  "Config1111111111111111111111111111111111111": "Config Program",
  "BPFLoaderUpgradeab1e11111111111111111111111": "BPF Loader Upgradeable",
  "BPFLoader2111111111111111111111111111111111": "BPF Loader v2",
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr": "Memo Program",
  "Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo": "Memo Program (legacy)",
  "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4": "Jupiter Aggregator v6",
  "JUP4Fb2cqiRUcaTHdrPC8h2gNsA2ETXiPDD33WcGuJB": "Jupiter Aggregator v4",
  "whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc": "Orca Whirlpools",
  "9W959DqEETiGZocYWCQPaJ6sBmUzgfxXfqGeTEdp3aQP": "Orca",
  "675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8": "Raydium AMM v4",
  "EhhTKczWMGQt46ynNeRX1WfeagwwJd7ufHvCDjRxjo5Q": "Raydium",
  "MarBmsSgKXdrN1egZf5sqe1TMThczhMLJhZxRP1zZSAq": "MarginFi",
  "MFv2hWf31Z9kbCa1snEPYctwafyhdvnV7FZnsebVacA": "MarginFi v2",
  "namesLPneVptA9Z5rqUDD9tMTWEJwofgaYwp8cawRkX": "Name Service",
  "metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s": "Metaplex Token Metadata",
  "cndy3Z4yapfJBmL3ShUp5exZKqR3z33thTzeNMm2gRZ": "Candy Machine v3",
  "CBxnK1bdWGjymLsuETWUWvUWNtX5sBatZsQAQyTHtAhz": "Candy Machine Core",
  "MTokDvWQ5fRXdxmPjEgvhhkz2zVx1n5W3pjf4SF4ekX": "Mango Token",
  "4MangoMjqJ2firMokCjjGgoK8d4MXcrgL7XJaL3w6fVg": "Mango Markets v4",
  "srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX": "Serum DEX v3",
  "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin": "Serum DEX v3",
  "DTSj6FPMhuPNS2bUXr3hbA6mbBE3eFFjLeApPUH71xnR": "Serum",
  "ZETAxsqBRek56DhiGXrn75yj2NHU3aYUnxvHXpkf3aD": "Zeta Markets",
  "PERPHjGBqRHArX4DySjwM6UJHiR3sWAatqfdBS2qQJu": "Drift Perp",
  "dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH": "Drift v2",
  "stkitrT1Uoy18Dk1fTrgPw8W6MVzoCfYoAFT4MLsmhq": "Stake Pool",
  "DVoteH8Z3pNn7BVBiTqiJ3xZcRuD7gQpNYWFnFsmxhdm": "Realms (Governance)",
  "GovER5Lthms3bLBqWub97yVrMmEogzX7xNjdXpPPCVZw": "SPL Governance",
};

export function programLabel(programId: string): string | undefined {
  return PROGRAM_LABELS[programId];
}
