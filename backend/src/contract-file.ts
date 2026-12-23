// The API contract is contract/openapi.yaml at the repository root: it belongs to neither app.
// Containers mount it at /contract; CI and other hosts point CONTRACT_FILE at it.
export const CONTRACT_FILE = process.env.CONTRACT_FILE ?? '/contract/openapi.yaml';
