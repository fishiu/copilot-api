import crypto from "node:crypto"

export const MAX_GATEWAY_LOG_ENTRIES = 2_000
export const GATEWAY_INSTANCE_HEADER = "X-Gateway-Instance-Id"

export interface GatewayLogRecord {
  sequence: number
  text: string
}

let instanceId: string = crypto.randomUUID()
let nextSequence = 0
const gatewayLogs: Array<GatewayLogRecord> = []

export function getGatewayLogInstanceId(): string {
  return instanceId
}

export function appendGatewayAccessLog(
  method: string,
  route: string,
  status: number,
): GatewayLogRecord {
  const text = `${method} ${route} ${status}\n`

  nextSequence += 1
  const entry: GatewayLogRecord = { sequence: nextSequence, text }
  gatewayLogs.push(entry)
  const overflow = gatewayLogs.length - MAX_GATEWAY_LOG_ENTRIES
  if (overflow > 0) gatewayLogs.splice(0, overflow)
  return entry
}

export function getGatewayLogs(sinceSequence = 0): Array<GatewayLogRecord> {
  if (sinceSequence <= 0) return gatewayLogs.slice()
  return gatewayLogs.filter((entry) => entry.sequence > sinceSequence)
}

export function clearGatewayLogs(): number {
  const watermark = nextSequence
  gatewayLogs.length = 0
  return watermark
}

export function resetGatewayLogsForTest(): void {
  instanceId = crypto.randomUUID()
  nextSequence = 0
  gatewayLogs.length = 0
}
