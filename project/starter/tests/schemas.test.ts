import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  CodeQualityResultSchema,
  TestCoverageResultSchema,
  RefactoringSuggestionSchema,
  CodeQualityResultJSONSchema,
  TestCoverageResultJSONSchema,
  RefactoringSuggestionJSONSchema
} from '../src/types/index.js';

/**
 * Unit Tests for Analysis Result Schemas
 *
 * Tests validate that Zod schemas properly enforce data structure and types
 */

// ============================================================
// CodeQualityResult Schema Tests
// ============================================================

describe('CodeQualityResultSchema', () => {
  describe('Valid Data', () => {
    it('should accept valid code quality result', () => {
      const validData = {
        file: 'src/services/auth.ts',
        issues: [
          {
            line: 42,
            severity: 'high',
            category: 'security',
            description: 'SQL injection vulnerability',
            suggestion: 'Use parameterized queries'
          },
          {
            line: 55,
            severity: 'medium',
            category: 'performance',
            description: 'O(n²) algorithm detected',
            suggestion: 'Use a hash map instead'
          }
        ],
        overallScore: 72,
        summary: 'Found 2 issues: 1 high severity security issue and 1 medium performance issue'
      };

      expect(() => CodeQualityResultSchema.parse(validData)).not.toThrow();
      const result = CodeQualityResultSchema.parse(validData);
      expect(result.file).toBe('src/services/auth.ts');
      expect(result.issues).toHaveLength(2);
      expect(result.overallScore).toBe(72);
    });

    it('should accept result with no issues', () => {
      const validData = {
        file: 'src/utils/helpers.ts',
        issues: [],
        overallScore: 95,
        summary: 'No issues found'
      };

      expect(() => CodeQualityResultSchema.parse(validData)).not.toThrow();
      const result = CodeQualityResultSchema.parse(validData);
      expect(result.issues).toHaveLength(0);
      expect(result.overallScore).toBe(95);
    });

    it('should accept all severity levels', () => {
      const severities: Array<'critical' | 'high' | 'medium' | 'low' | 'info'> = [
        'critical',
        'high',
        'medium',
        'low',
        'info'
      ];

      for (const severity of severities) {
        const data = {
          file: 'test.ts',
          issues: [
            {
              line: 10,
              severity,
              category: 'security',
              description: `${severity} issue`,
              suggestion: 'Fix this'
            }
          ],
          overallScore: 50,
          summary: `Found ${severity} issue`
        };

        expect(() => CodeQualityResultSchema.parse(data)).not.toThrow();
      }
    });

    it('should accept all issue categories', () => {
      const categories: Array<'security' | 'performance' | 'maintainability' | 'style' | 'bug-risk' | 'best-practice'> = [
        'security',
        'performance',
        'maintainability',
        'style',
        'bug-risk',
        'best-practice'
      ];

      for (const category of categories) {
        const data = {
          file: 'test.ts',
          issues: [
            {
              line: 10,
              severity: 'medium',
              category,
              description: `${category} issue`,
              suggestion: 'Fix this'
            }
          ],
          overallScore: 50,
          summary: `Found ${category} issue`
        };

        expect(() => CodeQualityResultSchema.parse(data)).not.toThrow();
      }
    });
  });

  describe('Invalid Data', () => {
    it('should reject missing required file field', () => {
      const invalidData = {
        issues: [],
        overallScore: 50,
        summary: 'Missing file'
      };

      expect(() => CodeQualityResultSchema.parse(invalidData)).toThrow(z.ZodError);
    });

    it('should reject invalid severity level', () => {
      const invalidData = {
        file: 'test.ts',
        issues: [
          {
            line: 10,
            severity: 'extreme', // Invalid
            category: 'security',
            description: 'Test',
            suggestion: 'Fix'
          }
        ],
        overallScore: 50,
        summary: 'Test'
      };

      expect(() => CodeQualityResultSchema.parse(invalidData)).toThrow(z.ZodError);
    });

    it('should reject invalid category', () => {
      const invalidData = {
        file: 'test.ts',
        issues: [
          {
            line: 10,
            severity: 'high',
            category: 'invalid-category', // Invalid
            description: 'Test',
            suggestion: 'Fix'
          }
        ],
        overallScore: 50,
        summary: 'Test'
      };

      expect(() => CodeQualityResultSchema.parse(invalidData)).toThrow(z.ZodError);
    });

    it('should reject invalid score (negative)', () => {
      const invalidData = {
        file: 'test.ts',
        issues: [],
        overallScore: -10, // Invalid
        summary: 'Test'
      };

      expect(() => CodeQualityResultSchema.parse(invalidData)).toThrow(z.ZodError);
    });

    it('should reject invalid score (over 100)', () => {
      const invalidData = {
        file: 'test.ts',
        issues: [],
        overallScore: 150, // Invalid
        summary: 'Test'
      };

      expect(() => CodeQualityResultSchema.parse(invalidData)).toThrow(z.ZodError);
    });

    it('should reject non-string description', () => {
      const invalidData = {
        file: 'test.ts',
        issues: [
          {
            line: 10,
            severity: 'high',
            category: 'security',
            description: 123, // Invalid - should be string
            suggestion: 'Fix'
          }
        ],
        overallScore: 50,
        summary: 'Test'
      };

      expect(() => CodeQualityResultSchema.parse(invalidData)).toThrow(z.ZodError);
    });
  });

  describe('Edge Cases', () => {
    it('should accept score of exactly 0', () => {
      const data = {
        file: 'bad.ts',
        issues: [{ line: 1, severity: 'critical', category: 'security', description: 'Critical issue', suggestion: 'Fix' }],
        overallScore: 0,
        summary: 'Many issues'
      };

      expect(() => CodeQualityResultSchema.parse(data)).not.toThrow();
      const result = CodeQualityResultSchema.parse(data);
      expect(result.overallScore).toBe(0);
    });

    it('should accept score of exactly 100', () => {
      const data = {
        file: 'good.ts',
        issues: [],
        overallScore: 100,
        summary: 'Perfect code'
      };

      expect(() => CodeQualityResultSchema.parse(data)).not.toThrow();
      const result = CodeQualityResultSchema.parse(data);
      expect(result.overallScore).toBe(100);
    });

    it('should handle very long descriptions', () => {
      const longDescription = 'A'.repeat(1000);
      const data = {
        file: 'test.ts',
        issues: [
          {
            line: 1,
            severity: 'low',
            category: 'style',
            description: longDescription,
            suggestion: longDescription
          }
        ],
        overallScore: 50,
        summary: 'Test'
      };

      expect(() => CodeQualityResultSchema.parse(data)).not.toThrow();
    });

    it('should handle many issues', () => {
      const issues = Array.from({ length: 100 }, (_, i) => ({
        line: i + 1,
        severity: (i % 5 === 0 ? 'critical' : i % 4 === 0 ? 'high' : i % 3 === 0 ? 'medium' : i % 2 === 0 ? 'low' : 'info') as const,
        category: (['security', 'performance', 'maintainability', 'style', 'bug-risk', 'best-practice'] as const)[i % 6],
        description: `Issue ${i}`,
        suggestion: `Fix ${i}`
      }));

      const data = {
        file: 'problematic.ts',
        issues,
        overallScore: 10,
        summary: `Found ${issues.length} issues`
      };

      expect(() => CodeQualityResultSchema.parse(data)).not.toThrow();
      const result = CodeQualityResultSchema.parse(data);
      expect(result.issues).toHaveLength(100);
    });
  });
});

// ============================================================
// TestCoverageResult Schema Tests
// ============================================================

describe('TestCoverageResultSchema', () => {
  describe('Valid Data', () => {
    it('should accept valid test coverage result', () => {
      const validData = {
        file: 'src/services/auth.ts',
        hasTests: true,
        testFiles: ['src/services/auth.test.ts'],
        untestedPaths: [
          {
            type: 'edge-case',
            location: 'validateEmail function, line 23',
            priority: 'high',
            reasoning: 'No test for empty string input',
            suggestedTest: 'test("rejects empty email", () => { expect(validateEmail("")).toThrow(); });'
          }
        ],
        coverageEstimate: 75,
        summary: 'Good coverage with some edge cases missing'
      };

      expect(() => TestCoverageResultSchema.parse(validData)).not.toThrow();
      const result = TestCoverageResultSchema.parse(validData);
      expect(result.hasTests).toBe(true);
      expect(result.untestedPaths).toHaveLength(1);
    });

    it('should accept result with no tests', () => {
      const validData = {
        file: 'src/utils/helpers.ts',
        hasTests: false,
        testFiles: [],
        untestedPaths: [],
        coverageEstimate: 0,
        summary: 'No test file found'
      };

      expect(() => TestCoverageResultSchema.parse(validData)).not.toThrow();
    });

    it('should accept all untested path types', () => {
      const types: Array<'function' | 'class' | 'branch' | 'edge-case'> = ['function', 'class', 'branch', 'edge-case'];

      for (const type of types) {
        const data = {
          file: 'test.ts',
          hasTests: true,
          testFiles: ['test.test.ts'],
          untestedPaths: [
            {
              type,
              location: `Test ${type}`,
              priority: 'high',
              reasoning: 'No test coverage',
              suggestedTest: 'test("example", () => {});'
            }
          ],
          coverageEstimate: 50,
          summary: `Missing ${type} tests`
        };

        expect(() => TestCoverageResultSchema.parse(data)).not.toThrow();
      }
    });

    it('should accept all priority levels', () => {
      const priorities: Array<'critical' | 'high' | 'medium' | 'low'> = ['critical', 'high', 'medium', 'low'];

      for (const priority of priorities) {
        const data = {
          file: 'test.ts',
          hasTests: true,
          testFiles: ['test.test.ts'],
          untestedPaths: [
            {
              type: 'function',
              location: 'Test function',
              priority,
              reasoning: 'No coverage',
              suggestedTest: 'test("test", () => {});'
            }
          ],
          coverageEstimate: 50,
          summary: `${priority} priority gaps`
        };

        expect(() => TestCoverageResultSchema.parse(data)).not.toThrow();
      }
    });
  });

  describe('Invalid Data', () => {
    it('should reject invalid untested path type', () => {
      const invalidData = {
        file: 'test.ts',
        hasTests: true,
        testFiles: ['test.test.ts'],
        untestedPaths: [
          {
            type: 'invalid-type', // Invalid
            location: 'Test',
            priority: 'high',
            reasoning: 'No coverage',
            suggestedTest: 'test("", () => {});'
          }
        ],
        coverageEstimate: 50,
        summary: 'Test'
      };

      expect(() => TestCoverageResultSchema.parse(invalidData)).toThrow(z.ZodError);
    });

    it('should reject coverage over 100', () => {
      const invalidData = {
        file: 'test.ts',
        hasTests: true,
        testFiles: [],
        untestedPaths: [],
        coverageEstimate: 150, // Invalid
        summary: 'Test'
      };

      expect(() => TestCoverageResultSchema.parse(invalidData)).toThrow(z.ZodError);
    });

    it('should reject negative coverage', () => {
      const invalidData = {
        file: 'test.ts',
        hasTests: true,
        testFiles: [],
        untestedPaths: [],
        coverageEstimate: -10, // Invalid
        summary: 'Test'
      };

      expect(() => TestCoverageResultSchema.parse(invalidData)).toThrow(z.ZodError);
    });
  });

  describe('Edge Cases', () => {
    it('should accept coverage of 0', () => {
      const data = {
        file: 'untested.ts',
        hasTests: false,
        testFiles: [],
        untestedPaths: [],
        coverageEstimate: 0,
        summary: 'No coverage'
      };

      expect(() => TestCoverageResultSchema.parse(data)).not.toThrow();
    });

    it('should accept coverage of 100', () => {
      const data = {
        file: 'fully-tested.ts',
        hasTests: true,
        testFiles: ['fully-tested.test.ts'],
        untestedPaths: [],
        coverageEstimate: 100,
        summary: 'Full coverage'
      };

      expect(() => TestCoverageResultSchema.parse(data)).not.toThrow();
    });

    it('should handle multiple test files', () => {
      const data = {
        file: 'module.ts',
        hasTests: true,
        testFiles: [
          'module.test.ts',
          'module.integration.test.ts',
          'module.e2e.test.ts'
        ],
        untestedPaths: [],
        coverageEstimate: 90,
        summary: 'Well tested'
      };

      expect(() => TestCoverageResultSchema.parse(data)).not.toThrow();
      const result = TestCoverageResultSchema.parse(data);
      expect(result.testFiles).toHaveLength(3);
    });
  });
});

// ============================================================
// RefactoringSuggestion Schema Tests
// ============================================================

describe('RefactoringSuggestionSchema', () => {
  describe('Valid Data', () => {
    it('should accept valid refactoring suggestion', () => {
      const validData = {
        file: 'src/services/api.ts',
        suggestions: [
          {
            type: 'extract-function',
            location: 'lines 42-67',
            impact: 'high',
            description: 'Extract validation logic into separate function',
            before: 'const user = req.body; if (!user.name) throw new Error("Invalid");',
            after: 'function validateUser(user) { if (!user.name) throw new Error("Invalid"); }',
            benefits: 'Improves reusability and testability'
          }
        ],
        summary: 'Found 1 high-impact refactoring opportunity'
      };

      expect(() => RefactoringSuggestionSchema.parse(validData)).not.toThrow();
      const result = RefactoringSuggestionSchema.parse(validData);
      expect(result.suggestions).toHaveLength(1);
    });

    it('should accept result with no suggestions', () => {
      const validData = {
        file: 'src/utils/constants.ts',
        suggestions: [],
        summary: 'No refactoring opportunities identified'
      };

      expect(() => RefactoringSuggestionSchema.parse(validData)).not.toThrow();
    });

    it('should accept all refactoring types', () => {
      const types: Array<'extract-function' | 'rename' | 'modernize' | 'simplify' | 'pattern-improvement'> = [
        'extract-function',
        'rename',
        'modernize',
        'simplify',
        'pattern-improvement'
      ];

      for (const type of types) {
        const data = {
          file: 'test.ts',
          suggestions: [
            {
              type,
              location: `Test ${type}`,
              impact: 'high',
              description: `${type} refactoring`,
              before: 'oldCode();',
              after: 'newCode();',
              benefits: 'Improves code'
            }
          ],
          summary: `Suggested ${type}`
        };

        expect(() => RefactoringSuggestionSchema.parse(data)).not.toThrow();
      }
    });

    it('should accept all impact levels', () => {
      const impacts: Array<'low' | 'medium' | 'high'> = ['low', 'medium', 'high'];

      for (const impact of impacts) {
        const data = {
          file: 'test.ts',
          suggestions: [
            {
              type: 'simplify',
              location: 'line 10',
              impact,
              description: `${impact} impact change`,
              before: 'oldCode();',
              after: 'newCode();',
              benefits: 'Better code'
            }
          ],
          summary: `${impact} impact opportunity`
        };

        expect(() => RefactoringSuggestionSchema.parse(data)).not.toThrow();
      }
    });
  });

  describe('Invalid Data', () => {
    it('should reject invalid refactoring type', () => {
      const invalidData = {
        file: 'test.ts',
        suggestions: [
          {
            type: 'invalid-type', // Invalid
            location: 'line 10',
            impact: 'high',
            description: 'Test',
            before: 'old',
            after: 'new',
            benefits: 'Better'
          }
        ],
        summary: 'Test'
      };

      expect(() => RefactoringSuggestionSchema.parse(invalidData)).toThrow(z.ZodError);
    });

    it('should reject invalid impact level', () => {
      const invalidData = {
        file: 'test.ts',
        suggestions: [
          {
            type: 'simplify',
            location: 'line 10',
            impact: 'extreme', // Invalid
            description: 'Test',
            before: 'old',
            after: 'new',
            benefits: 'Better'
          }
        ],
        summary: 'Test'
      };

      expect(() => RefactoringSuggestionSchema.parse(invalidData)).toThrow(z.ZodError);
    });

    it('should reject missing required fields', () => {
      const invalidData = {
        file: 'test.ts',
        suggestions: [
          {
            type: 'simplify',
            location: 'line 10'
            // Missing: impact, description, before, after, benefits
          }
        ],
        summary: 'Test'
      };

      expect(() => RefactoringSuggestionSchema.parse(invalidData)).toThrow(z.ZodError);
    });
  });

  describe('Edge Cases', () => {
    it('should handle many refactoring suggestions', () => {
      const suggestions = Array.from({ length: 50 }, (_, i) => ({
        type: (['extract-function', 'rename', 'modernize', 'simplify', 'pattern-improvement'] as const)[i % 5],
        location: `line ${i * 10}`,
        impact: (['low', 'medium', 'high'] as const)[i % 3],
        description: `Refactoring ${i}`,
        before: `before${i}()`,
        after: `after${i}()`,
        benefits: `Benefit ${i}`
      }));

      const data = {
        file: 'refactor-me.ts',
        suggestions,
        summary: `Found ${suggestions.length} refactoring opportunities`
      };

      expect(() => RefactoringSuggestionSchema.parse(data)).not.toThrow();
      const result = RefactoringSuggestionSchema.parse(data);
      expect(result.suggestions).toHaveLength(50);
    });

    it('should handle code examples with special characters', () => {
      const data = {
        file: 'test.ts',
        suggestions: [
          {
            type: 'simplify',
            location: 'line 10',
            impact: 'medium',
            description: 'Simplify regex',
            before: 'const regex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$/;',
            after: 'const regex = /\\S+@\\S+\\.\\S+/;',
            benefits: 'More maintainable'
          }
        ],
        summary: 'Regex simplification'
      };

      expect(() => RefactoringSuggestionSchema.parse(data)).not.toThrow();
    });
  });
});

// ============================================================
// JSON Schema Export Tests
// ============================================================

describe('JSON Schema Exports', () => {
  it('should export valid JSON schema for CodeQualityResult', () => {
    expect(CodeQualityResultJSONSchema).toBeDefined();
    expect(typeof CodeQualityResultJSONSchema).toBe('object');
    expect(CodeQualityResultJSONSchema).toHaveProperty('type');
  });

  it('should export valid JSON schema for TestCoverageResult', () => {
    expect(TestCoverageResultJSONSchema).toBeDefined();
    expect(typeof TestCoverageResultJSONSchema).toBe('object');
    expect(TestCoverageResultJSONSchema).toHaveProperty('type');
  });

  it('should export valid JSON schema for RefactoringSuggestion', () => {
    expect(RefactoringSuggestionJSONSchema).toBeDefined();
    expect(typeof RefactoringSuggestionJSONSchema).toBe('object');
    expect(RefactoringSuggestionJSONSchema).toHaveProperty('type');
  });

  it('should have required properties marked in CodeQualityResult schema', () => {
    const schema = CodeQualityResultJSONSchema as Record<string, unknown>;
    expect(schema.required).toBeDefined();
    expect(Array.isArray(schema.required)).toBe(true);
    expect((schema.required as string[]).includes('file')).toBe(true);
    expect((schema.required as string[]).includes('overallScore')).toBe(true);
  });

  it('should have required properties marked in TestCoverageResult schema', () => {
    const schema = TestCoverageResultJSONSchema as Record<string, unknown>;
    expect(schema.required).toBeDefined();
    expect(Array.isArray(schema.required)).toBe(true);
    expect((schema.required as string[]).includes('file')).toBe(true);
    expect((schema.required as string[]).includes('coverageEstimate')).toBe(true);
  });

  it('should have required properties marked in RefactoringSuggestion schema', () => {
    const schema = RefactoringSuggestionJSONSchema as Record<string, unknown>;
    expect(schema.required).toBeDefined();
    expect(Array.isArray(schema.required)).toBe(true);
    expect((schema.required as string[]).includes('file')).toBe(true);
  });
});
