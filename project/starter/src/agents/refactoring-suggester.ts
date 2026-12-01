import { query } from '@anthropic-ai/claude-agent-sdk';
import {
  RefactoringSuggestion,
  RefactoringSuggestionSchema,
  RefactoringSuggestionJSONSchema
} from '../types/index.js';
import { REFACTORING_SUGGESTER_PROMPT } from '../prompts/index.js';

const model = process.env.ANTHROPIC_MODEL || 'claude-opus-4-5-20251101';

/**
 * Agent Definition for Refactoring Suggestions
 * Identifies opportunities to improve code structure and modernize patterns
 *
 * Properties:
 * - description: Tells the orchestrator when to invoke this agent
 * - prompt: System prompt guiding the agent's behavior
 * - model: 'inherit' means use the parent orchestrator's model selection
 */
export const refactoringSuggester = {
  description: 'Identifies refactoring opportunities to improve code structure, clarity, and modernize patterns. Use this agent to find opportunities for code simplification, design pattern improvements, and modernization.',
  prompt: REFACTORING_SUGGESTER_PROMPT,
  model: 'inherit' as const,
};

/**
 * Refactoring Suggester Agent Function
 * Runs the actual analysis using Claude
 */
export async function suggestRefactorings(fileContent: string, filePath: string): Promise<RefactoringSuggestion> {
  async function* generateMessages(userMessage: string) {
    yield {
      type: 'user' as const,
      message: { role: 'user' as const, content: userMessage },
      parent_tool_use_id: null,
      session_id: 'refactoring-session',
    };
  }

  const userMessage = `${REFACTORING_SUGGESTER_PROMPT}

File to refactor: ${filePath}

Code content:
\`\`\`
${fileContent}
\`\`\`

Analyze this code for refactoring opportunities and return structured suggestions.`;

  let result: RefactoringSuggestion | null = null;

  for await (const message of query({
    prompt: generateMessages(userMessage),
    options: {
      model,
      outputFormat: {
        type: 'json_schema',
        schema: RefactoringSuggestionJSONSchema as Record<string, unknown>,
      },
    },
  })) {
    // Capture structured output
    if (message.type === 'result' && message.subtype === 'success' && message.structured_output) {
      result = RefactoringSuggestionSchema.parse(message.structured_output);
    }
  }

  if (!result) {
    throw new Error('Failed to get structured output from refactoring suggester');
  }

  return result;
}
