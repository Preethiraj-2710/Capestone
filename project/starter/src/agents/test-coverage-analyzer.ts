import { query } from '@anthropic-ai/claude-agent-sdk';
import {
  TestCoverageResult,
  TestCoverageResultSchema,
  TestCoverageResultJSONSchema
} from '../types/index.js';
import { TEST_COVERAGE_ANALYZER_PROMPT } from '../prompts/index.js';

const model = process.env.ANTHROPIC_MODEL || 'claude-opus-4-5-20251101';

/**
 * Agent Definition for Test Coverage Analysis
 * Evaluates test completeness and suggests specific test cases
 *
 * Properties:
 * - description: Tells the orchestrator when to invoke this agent
 * - prompt: System prompt guiding the agent's behavior
 * - model: 'inherit' means use the parent orchestrator's model selection
 */
export const testCoverageAnalyzer = {
  description: 'Evaluates test coverage for source code by analyzing existing test files and identifying untested code paths. Use this agent to find gaps in test coverage and suggest actionable test cases.',
  prompt: TEST_COVERAGE_ANALYZER_PROMPT,
  model: 'inherit' as const,
};

/**
 * Test Coverage Analyzer Agent Function
 * Runs the actual analysis using Claude
 */
export async function analyzeTestCoverage(
  sourceContent: string,
  sourceFile: string,
  testFiles?: string[]
): Promise<TestCoverageResult> {
  async function* generateMessages(userMessage: string) {
    yield {
      type: 'user' as const,
      message: { role: 'user' as const, content: userMessage },
      parent_tool_use_id: null,
      session_id: 'test-coverage-session',
    };
  }

  const testFilesInfo = testFiles && testFiles.length > 0
    ? `\n\nRelated test files found:\n${testFiles.map(f => `- ${f}`).join('\n')}`
    : '\n\nNo associated test files found.';

  const userMessage = `${TEST_COVERAGE_ANALYZER_PROMPT}

Source file: ${sourceFile}${testFilesInfo}

Source code to analyze:
\`\`\`
${sourceContent}
\`\`\`

Analyze this code for test coverage and return structured results with actionable test suggestions.`;

  let result: TestCoverageResult | null = null;

  for await (const message of query({
    prompt: generateMessages(userMessage),
    options: {
      model,
      outputFormat: {
        type: 'json_schema',
        schema: TestCoverageResultJSONSchema as Record<string, unknown>,
      },
    },
  })) {
    // Capture structured output
    if (message.type === 'result' && message.subtype === 'success' && message.structured_output) {
      result = TestCoverageResultSchema.parse(message.structured_output);
    }
  }

  if (!result) {
    throw new Error('Failed to get structured output from test coverage analyzer');
  }

  return result;
}
