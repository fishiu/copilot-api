import { describe, expect, test } from "bun:test"

import type { ResponseInputItem, ResponsesPayload } from "~/lib/types/responses"

import {
  cannotForwardGuardianHistory,
  sanitizeUnsupportedInputFields,
} from "~/routes/responses/utils"

describe("cannotForwardGuardianHistory", () => {
  const agentMessage: ResponseInputItem = {
    type: "agent_message",
    author: "child",
    recipient: "parent",
    content: [{ type: "input_text", text: "Task complete" }],
  }
  const guardian: ResponsesPayload = {
    model: "test",
    prompt_cache_key: "guardian:review",
    text: { format: { type: "json_schema", name: "decision", schema: {} } },
    input: [agentMessage],
  }

  test("requires a native route for Guardian agent history", () => {
    expect(cannotForwardGuardianHistory(guardian, false)).toBe(false)
    expect(cannotForwardGuardianHistory(guardian, true)).toBe(true)
  })

  test("rejects agent history with metadata this route cannot forward", () => {
    const input = [
      { ...agentMessage, internal_chat_message_metadata_passthrough: {} },
    ]
    expect(cannotForwardGuardianHistory({ ...guardian, input }, false)).toBe(
      true,
    )
    expect(cannotForwardGuardianHistory({ ...guardian, input }, true)).toBe(
      true,
    )
  })

  test("leaves ordinary requests and Guardian requests without agent history alone", () => {
    for (const payload of [
      { ...guardian, prompt_cache_key: undefined },
      { ...guardian, text: undefined },
      { ...guardian, input: "Review the action." },
    ]) {
      expect(cannotForwardGuardianHistory(payload, true)).toBe(false)
    }
  })
})

describe("sanitizeUnsupportedInputFields", () => {
  test("removes Codex internal_chat_message_metadata_passthrough from input items", () => {
    const payload = {
      input: [
        {
          content: [{ text: "hello", type: "input_text" }],
          internal_chat_message_metadata_passthrough: {
            turn_id: "turn-1",
          },
          role: "user",
        },
        {
          content: [{ text: "world", type: "input_text" }],
          role: "assistant",
        },
      ],
      model: "gpt-5.5",
    } as unknown as ResponsesPayload

    expect(sanitizeUnsupportedInputFields(payload)).toBe(1)
    expect(
      (payload.input as Array<Record<string, unknown>>)[0]
        .internal_chat_message_metadata_passthrough,
    ).toBeUndefined()
  })

  test("returns zero when input is missing or unsupported fields are absent", () => {
    expect(
      sanitizeUnsupportedInputFields({ model: "gpt-5.5" } as ResponsesPayload),
    ).toBe(0)
    expect(
      sanitizeUnsupportedInputFields({
        input: [{ content: "hello", role: "user" }],
        model: "gpt-5.5",
      } as ResponsesPayload),
    ).toBe(0)
  })
})
