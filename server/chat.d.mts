import type { IncomingMessage, ServerResponse } from 'node:http'

export const DEFAULT_MODELS: string[]
export function handleChat(req: IncomingMessage, res: ServerResponse, env?: Record<string, string | undefined>): Promise<void>
