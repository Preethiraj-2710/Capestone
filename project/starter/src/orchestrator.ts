import { query } from '@anthropic-ai/claude-agent-sdk';
import dotenv from 'dotenv';
import { ReviewReport, ReviewReportSchema, ReviewReportJSONSchema } from './types/report-types.js';
import { buildOrchestratorPrompt } from './prompts/index.js';
import { mcpServersConfig } from './config/mcp.config.js';
import {
  codeQualityAnalyzer,
  testCoverageAnalyzer,
  refactoringSuggester
} from './agents/index.js';

dotenv.config({ override: true });

const model = process.env.ANTHROPIC_MODEL || 'claude-opus-4-5-20251101';

/**
 * Orchestrator configuration options
 */
export interface OrchestratorOptions {
  /**
   * Maximum number of agent turns for multi-agent coordination
   * Default: 15 turns to allow for PR fetch + file analysis + aggregation
   */
  maxTurns?: number;

  /**
   * Permission mode for automated use
   * Default: 'delegate' for multi-agent execution without prompts
   * Valid options: 'default' | 'acceptEdits' | 'bypassPermissions' | 'plan' | 'delegate' | 'dontAsk'
   */
  permissionMode?: 'default' | 'acceptEdits' | 'bypassPermissions' | 'plan' | 'delegate' | 'dontAsk';
}

/**
 * Main Code Review Orchestrator
 *
 * Coordinates three specialized subagents to perform comprehensive code reviews:
 * - Code Quality Analyzer: Security, performance, maintainability
 * - Test Coverage Analyzer: Test completeness and coverage gaps
 * - Refactoring Suggester: Code improvements and modernization
 *
 * Key implementation details:
 * - Uses Claude Agent SDK's query function for multi-agent coordination
 * - Integrates GitHub MCP server for fetching PR data
 * - Returns structured ReviewReport with aggregated findings
 */
export class CodeReviewOrchestrator {
  private maxTurns: number;
  private permissionMode: 'default' | 'acceptEdits' | 'bypassPermissions' | 'plan' | 'delegate' | 'dontAsk';

  constructor(options: OrchestratorOptions = {}) {
    this.maxTurns = options.maxTurns || 15;
    this.permissionMode = options.permissionMode || 'delegate';
  }

  /**
   * Review a pull request using parallel subagent analysis
   *
   * Process:
   * 1. Fetches PR metadata and changed files from GitHub using MCP
   * 2. For each file, invokes three subagents for specialized analysis
   * 3. Aggregates all findings into structured ReviewReport
   *
   * @param owner - Repository owner
   * @param repo - Repository name
   * @param prNumber - Pull request number
   * @returns Complete review report
   */
  async reviewPullRequest(
    owner: string,
    repo: string,
    prNumber: number
  ): Promise<ReviewReport> {
    console.log(`Starting code review for ${owner}/${repo}#${prNumber}`);
    const startTime = Date.now();

    // Create the message generator for async iteration
    async function* generateMessages(userMessage: string) {
      yield {
        type: 'user' as const,
        message: { role: 'user' as const, content: userMessage },
        parent_tool_use_id: null,
        session_id: 'code-review-session',
      };
    }

    // Build the orchestrator prompt with PR details
    const userMessage = buildOrchestratorPrompt(owner, repo, prNumber);

    let reviewReport: ReviewReport | null = null;
    let lastError: string | null = null;

    try {
      // Execute the orchestrator using Claude Agent SDK's query function
      for await (const message of query({
        prompt: generateMessages(userMessage),
        options: {
          // Configuration for multi-agent coordination
          model,

          /**
           * Configure MCP servers:
           * - GitHub: For fetching PR data and file contents
           */
          mcpServers: mcpServersConfig,

          /**
           * Configure agents available to the orchestrator:
           * - Delegate agents that handle specialized analysis
           */
          agents: {
            'code-quality-analyzer': codeQualityAnalyzer,
            'test-coverage-analyzer': testCoverageAnalyzer,
            'refactoring-suggester': refactoringSuggester,
          },

          /**
           * Critical: Include both MCP tools and Task tool for subagent invocation
           * - mcp__github__* : GitHub API tools from MCP server
           * - mcp__task__* : Task tool for spawning subagents
           * Without these, subagent invocation will fail
           */
          allowedTools: [
            'mcp__github__*',  // GitHub MCP server tools
            'mcp__task__*',    // Task tool for subagent invocation
          ],

          /**
           * Structured output configuration:
           * - Instructs Claude to return JSON matching ReviewReportSchema
           * - SDK validates against this schema
           */
          outputFormat: {
            type: 'json_schema',
            schema: ReviewReportJSONSchema as Record<string, unknown>,
          },

          /**
           * Agent execution parameters
           * - maxTurns: Limit total agent turns for cost/latency control
           * - permissionMode: 'auto' for seamless CI/CD integration
           */
          maxTurns: this.maxTurns,
          permissionMode: this.permissionMode,
        },
      })) {
        // Log system messages (MCP server initialization)
        if (message.type === 'system' && message.subtype === 'init') {
          console.log('MCP servers initialized:', message.mcp_servers);
        }

        // Log assistant messages (agent reasoning and tool calls)
        if (message.type === 'assistant') {
          const content = message.message?.content;
          if (Array.isArray(content)) {
            for (const block of content) {
              if (block.type === 'tool_use') {
                console.log(`Tool called: ${block.name}`);
              }
            }
          }
        }

        // Extract structured output on success
        if (message.type === 'result' && message.subtype === 'success') {
          if (message.structured_output) {
            console.log('Structured output received, validating...');

            // Validate against schema using safeParse (non-throwing)
            const parseResult = ReviewReportSchema.safeParse(message.structured_output);

            if (parseResult.success) {
              reviewReport = parseResult.data;
              console.log('✓ Review report validated successfully');
            } else {
              lastError = `Schema validation failed: ${parseResult.error.message}`;
              console.error('✗', lastError);
            }
          }
        }

        // Handle different error types
        if (message.type === 'result' && message.subtype !== 'success') {
          // Error subtypes: 'error_during_execution', 'error_max_turns', 'error_max_budget_usd', 'error_max_structured_output_retries'
          const errorMessages = Array.isArray(message.errors) ? message.errors.join('; ') : String(message.subtype);
          lastError = `Agent ${message.subtype}: ${errorMessages}`;
          console.error('✗', lastError);
        }
      }

      // Ensure we got a valid result
      if (!reviewReport) {
        const errorMsg = lastError || 'Failed to generate review report - no structured output received';
        throw new Error(errorMsg);
      }

      // Add timing metadata
      const duration = Date.now() - startTime;
      reviewReport.metadata.duration = duration;

      console.log(`✓ Review completed in ${duration}ms`);
      return reviewReport;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(`✗ Orchestrator failed: ${errorMessage}`);
      throw new Error(`Code review orchestrator failed: ${errorMessage}`);
    }
  }
}
