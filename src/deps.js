import { projectKey, searchIssues } from './jira.js';
import { llmChain } from './llm.js';
import { commentOnDuplicate, createIssue } from './actions.js';

// Real dependencies for the pipeline. Built per call so secrets are read at run time.
export function makeDeps() {
  return { projectKey, searchIssues, callLlm: llmChain(), createIssue, commentOnDuplicate };
}
