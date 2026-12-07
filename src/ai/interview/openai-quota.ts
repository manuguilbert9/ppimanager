export async function isOpenAISpendLimit(response: Response) {
  const body: { error?: { code?: string; type?: string } } | null = await response.json().catch(() => null);
  return body?.error?.code === 'api_key_spend_limit_exceeded' || body?.error?.type === 'insufficient_quota';
}
