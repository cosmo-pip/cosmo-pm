/**
 * Cosmo PM - Design Team Workflow Automation
 * 
 * Entry point for running workflows manually or via cron.
 */

export { LinearClient, analyzeForHandoff, generateHandoffComment, generateHandoffDescription } from './integrations/linear';
export { HandoffWorkflow, HandoffWorkflowConfig } from './workflows/handoff';

// Re-export types
export type { LinearIssue, LinearComment, LinearConfig } from './integrations/linear';
