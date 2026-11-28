/** Operator opt-out for integrations that are installed but not used by this host. */
export function runtimeDiscoveryEnabled(id: string): boolean {
  const disabled = (process.env.MC_DISABLED_RUNTIMES || '')
    .split(',').map(value => value.trim().toLowerCase()).filter(Boolean)
  return !disabled.includes(id.toLowerCase())
}
