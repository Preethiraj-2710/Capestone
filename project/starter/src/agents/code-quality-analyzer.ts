import { query } from '@anthropic-ai/claude-agent-sdk';
import {
  CodeQualityResult,
  CodeQualityResultSchema,
  CodeQualityResultJSONSchema
} from '../types/index.js';
import { CODE_QUALITY_ANALYZER_PROMPT } from '../prompts/index.js';

const model = process.env.ANTHROPIC_MODEL || 'claude-opus-4-5-20251101';

/**
 * Agent Definition for Code Quality Analysis
 * Analyzes code for security vulnerabilities, performance issues, and maintainability concerns
 *
 * Properties:
 * - description: Tells the orchestrator when to invoke this agent
 * - prompt: System prompt guiding the agent's behavior
 * - model: 'inherit' means use the parent orchestrator's model selection
 */
export const codeQualityAnalyzer = {
  description: 'Analyzes code files for security vulnerabilities, performance issues, and maintainability concerns. Use this agent to identify potential bugs, security risks, and code quality improvements.',
  prompt: CODE_QUALITY_ANALYZER_PROMPT,
  model: 'inherit' as const,
};

/**
 * Code Quality Analyzer Agent Function
 * Runs the actual analysis using Claude with Skill tools
 */
export async function analyzeCodeQuality(fileContent: string, filePath: string): Promise<CodeQualityResult> {
  async function* generateMessages(userMessage: string) {
    yield {
      type: 'user' as const,
      message: { role: 'user' as const, content: userMessage },
      parent_tool_use_id: null,
      session_id: 'code-quality-session',
    };
  }

  const userMessage = `${CODE_QUALITY_ANALYZER_PROMPT}

File to analyze: ${filePath}

Code content:
\`\`\`
${fileContent}
\`\`\`

Analyze this code and return structured results.`;

  let result: CodeQualityResult | null = null;

  for await (const message of query({
    prompt: generateMessages(userMessage),
    options: {
      model,
      outputFormat: {
        type: 'json_schema',
        schema: CodeQualityResultJSONSchema as Record<string, unknown>,
      },
    },
  })) {
    // Capture structured output
    if (message.type === 'result' && message.subtype === 'success' && message.structured_output) {
      result = CodeQualityResultSchema.parse(message.structured_output);
    }
  }

  if (!result) {
    throw new Error('Failed to get structured output from code quality analyzer');
  }

  return result;
}
