import type { ResponsesPayload } from "~/lib/types/responses"

import { getItemType, isRecord } from "./messages-translation/parse"

const collaborationMessageTools = new Set([
  "spawn_agent",
  "send_message",
  "followup_task",
])

// These are the two historical collaboration message encodings the gateway
// recognizes. Never inspect arbitrary user text, reasoning or tool output.
const opaqueMessagePrefix = /^(?:gAAAA|UlQC)[A-Za-z0-9_-]{30}/u

export function getPlaintextV2HistoryError(
  payload: ResponsesPayload,
  models: string | undefined,
): string | undefined {
  if (
    !payload.model
    || !models?.split(",").some((model) => model.trim() === payload.model)
  ) {
    return undefined
  }

  return getProtectedCollaborationHistoryError(payload.input)
}

export function getProtectedCollaborationHistoryError(
  input: ResponsesPayload["input"],
): string | undefined {
  if (!Array.isArray(input)) return undefined

  for (const item of input) {
    if (!isRecord(item)) continue
    if (
      item.type === "agent_message"
      && Array.isArray(item.content)
      && item.content.some(
        (part: unknown) => getItemType(part) === "encrypted_content",
      )
    ) {
      return "Plaintext V2 accepts new plaintext histories only; existing encrypted agent messages are not decrypted or discarded."
    }
    if (
      item.type === "function_call"
      && item.namespace === "collaboration"
      && typeof item.name === "string"
      && collaborationMessageTools.has(item.name)
    ) {
      const error = getCollaborationArgumentsError(item)
      if (error) return error
    }
  }
}

function getCollaborationArgumentsError(
  item: Record<string, unknown>,
): string | undefined {
  const encrypted = item.encrypted_function_args
  if (
    encrypted !== undefined
    && !(Array.isArray(encrypted) && encrypted.length === 0)
  ) {
    return "Protected historical collaboration arguments cannot be forwarded in plaintext mode."
  }
  if (typeof item.arguments === "string") {
    try {
      const args: unknown = JSON.parse(item.arguments)
      if (isRecord(args)) {
        if (
          typeof args.message === "string"
          && opaqueMessagePrefix.test(args.message)
        ) {
          return "Opaque historical collaboration arguments cannot be relabeled plaintext."
        }
        return undefined
      }
    } catch {
      // Invalid historical arguments cannot establish a plaintext call.
    }
  }
  return "Invalid historical collaboration arguments."
}
