/**
 * Centralized prompt management
 *
 * Orchestrator Prompt:
 * - buildOrchestratorPrompt: Coordinates all subagents and aggregates findings
 *
 * Subagent Prompts:
 * - CODE_QUALITY_ANALYZER_PROMPT: Security, performance, maintainability
 * - TEST_COVERAGE_ANALYZER_PROMPT: Test coverage and suggested test cases
 * - REFACTORING_SUGGESTER_PROMPT: Refactoring opportunities and improvements
 */

export { buildOrchestratorPrompt } from './orchestrator.prompt.js';
export { CODE_QUALITY_ANALYZER_PROMPT } from './code-quality-analyzer.prompt.js';
export { TEST_COVERAGE_ANALYZER_PROMPT } from './test-coverage-analyzer.prompt.js';
export { REFACTORING_SUGGESTER_PROMPT } from './refactoring-suggester.prompt.js';
