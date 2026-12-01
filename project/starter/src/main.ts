import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import {
  logReviewStart,
  logReviewComplete,
  logReviewError
} from './utils/logger.js';
import { ReportGenerator } from './utils/report-generator.js';
import { CodeReviewOrchestrator } from './orchestrator.js';
import { formatError } from './utils/error-handler.js';

// Load environment variables
dotenv.config();

/**
 * Main entry point for the Claude Multi-Agent Code Review System
 * Usage: npm run dev <owner> <repo> <pr-number>
 */
async function main() {
  const [owner, repo, prStr] = process.argv.slice(2);

  try {
    // ============================================================
    // STEP 1: Validate Command-Line Arguments
    // ============================================================

    if (!owner || !repo || !prStr) {
      console.error('❌ Missing required arguments');
      console.error('Usage: npm run dev <owner> <repo> <pr-number>');
      console.error('Example: npm run dev octocat Hello-World 1');
      process.exit(1);
    }

    // Convert and validate PR number
    const prNumber = parseInt(prStr, 10);
    if (isNaN(prNumber) || prNumber <= 0) {
      console.error('❌ Invalid PR number');
      console.error(`Expected a positive integer, got: "${prStr}"`);
      process.exit(1);
    }

    console.log(`📋 Reviewing ${owner}/${repo}#${prNumber}`);

    // ============================================================
    // STEP 2: Validate Authentication
    // ============================================================

    const hasAnthropicKey = !!process.env.ANTHROPIC_API_KEY;
    const hasAWSCredentials =
      !!process.env.AWS_ACCESS_KEY_ID && !!process.env.AWS_SECRET_ACCESS_KEY;

    let authMethod: 'anthropic' | 'aws' = 'anthropic';

    if (!hasAnthropicKey && !hasAWSCredentials) {
      console.error('❌ No authentication method configured');
      console.error('\nPlease configure ONE of the following:');
      console.error('\nOption 1: Anthropic API');
      console.error('  export ANTHROPIC_API_KEY="your-api-key"');
      console.error('\nOption 2: AWS Bedrock');
      console.error('  export AWS_ACCESS_KEY_ID="your-access-key"');
      console.error('  export AWS_SECRET_ACCESS_KEY="your-secret-key"');
      console.error('  export AWS_REGION="us-west-2"');
      process.exit(1);
    }

    // Check AWS configuration if using AWS
    if (hasAWSCredentials) {
      if (!process.env.AWS_REGION) {
        console.error('❌ AWS_REGION environment variable is required when using AWS Bedrock');
        console.error('Export: AWS_REGION=us-west-2 (or your preferred region)');
        process.exit(1);
      }
      authMethod = 'aws';
      console.log('🔐 Using AWS Bedrock authentication');
    } else {
      console.log('🔐 Using Anthropic API authentication');
    }

    // ============================================================
    // STEP 3: Validate ANTHROPIC_MODEL
    // ============================================================

    const model = process.env.ANTHROPIC_MODEL;
    if (!model) {
      console.error('❌ ANTHROPIC_MODEL environment variable is required');
      console.error('\nSet one of these based on your authentication method:');
      if (authMethod === 'aws') {
        console.error('  AWS Bedrock: export ANTHROPIC_MODEL="us.anthropic.claude-sonnet-4-5-20250929-v1:0"');
      } else {
        console.error('  Anthropic API: export ANTHROPIC_MODEL="claude-sonnet-4-5-20250929"');
      }
      process.exit(1);
    }

    console.log(`🤖 Using model: ${model}`);

    // ============================================================
    // STEP 4: Run the Review
    // ============================================================

    logReviewStart(owner, repo, prNumber);
    const startTime = Date.now();

    const orchestrator = new CodeReviewOrchestrator({
      maxTurns: 15,
      permissionMode: 'delegate'
    });

    console.log('🔍 Starting code review...');
    const report = await orchestrator.reviewPullRequest(owner, repo, prNumber);

    const duration = Date.now() - startTime;
    logReviewComplete(owner, repo, prNumber, report.summary.overallScore, duration);

    // ============================================================
    // STEP 5: Generate and Save Reports
    // ============================================================

    const reportsDir = 'reports';

    // Create reports directory if it doesn't exist
    if (!fs.existsSync(reportsDir)) {
      fs.mkdirSync(reportsDir, { recursive: true });
    }

    const reportGenerator = new ReportGenerator();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
    const baseFilename = `${owner}-${repo}-${prNumber}-${timestamp}`;

    // Generate Markdown report
    const markdownReport = reportGenerator.generateMarkdownReport(report);
    const markdownPath = path.join(reportsDir, `${baseFilename}.md`);
    fs.writeFileSync(markdownPath, markdownReport);
    console.log(`✅ Markdown report saved: ${markdownPath}`);

    // Generate HTML report
    const htmlReport = reportGenerator.generateHTMLReport(report);
    const htmlPath = path.join(reportsDir, `${baseFilename}.html`);
    fs.writeFileSync(htmlPath, htmlReport);
    console.log(`✅ HTML report saved: ${htmlPath}`);

    // Generate JSON report
    const jsonReport = reportGenerator.generateJSONReport(report);
    const jsonPath = path.join(reportsDir, `${baseFilename}.json`);
    fs.writeFileSync(jsonPath, jsonReport);
    console.log(`✅ JSON report saved: ${jsonPath}`);

    // Print summary
    console.log('\n' + '='.repeat(60));
    console.log('📊 Review Summary');
    console.log('='.repeat(60));
    console.log(`Overall Score: ${report.summary.overallScore}/100`);
    console.log(`Files Reviewed: ${report.summary.totalFiles}`);
    console.log(`Critical Issues: ${report.summary.criticalIssues}`);
    console.log(`High Priority Tests: ${report.summary.highPriorityTests}`);
    console.log(`Refactoring Opportunities: ${report.summary.refactoringOpportunities}`);
    console.log(`Duration: ${duration}ms`);
    console.log('='.repeat(60) + '\n');

  } catch (error) {
    const owner = process.argv[2];
    const repo = process.argv[3];
    const prNumber = parseInt(process.argv[4] || '0', 10);

    console.error('❌ Code review failed');
    console.error(`Error: ${formatError(error)}`);

    if (owner && repo && prNumber > 0) {
      logReviewError(owner, repo, prNumber, error instanceof Error ? error : new Error(String(error)));
    }

    process.exit(1);
  }
}

main();
