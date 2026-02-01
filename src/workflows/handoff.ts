/**
 * Handoff Workflow
 * 
 * Monitors design tickets for completion and prompts for engineering handoff.
 * 
 * Flow:
 * 1. Poll for recently completed DES tickets
 * 2. Check if we've already commented (avoid duplicates)
 * 3. Analyze ticket for handoff likelihood
 * 4. Post handoff confirmation comment
 * 5. (Later) Watch for reactions to create VEN ticket
 */

import {
  LinearClient,
  LinearConfig,
  LinearIssue,
  analyzeForHandoff,
  generateHandoffComment,
  generateHandoffDescription,
} from '../integrations/linear';

// Track which issues we've already processed
interface ProcessedIssue {
  identifier: string;
  commentId: string;
  processedAt: string;
  needsHandoff: boolean | null; // null = waiting for response
}

export interface HandoffWorkflowConfig extends LinearConfig {
  pollIntervalMinutes?: number;
  lookbackHours?: number;
}

export class HandoffWorkflow {
  private client: LinearClient;
  private processedIssues: Map<string, ProcessedIssue> = new Map();
  private config: HandoffWorkflowConfig;

  constructor(config: HandoffWorkflowConfig) {
    this.config = config;
    this.client = new LinearClient(config);
  }

  /**
   * Load processed issues from storage
   */
  loadState(data: ProcessedIssue[]): void {
    for (const issue of data) {
      this.processedIssues.set(issue.identifier, issue);
    }
  }

  /**
   * Export state for persistence
   */
  exportState(): ProcessedIssue[] {
    return Array.from(this.processedIssues.values());
  }

  /**
   * Check for newly completed tickets and process them
   */
  async checkForCompletedTickets(): Promise<{
    checked: number;
    commented: number;
    skipped: number;
    issues: Array<{ identifier: string; action: string; reason: string }>;
  }> {
    const lookbackHours = this.config.lookbackHours || 24;
    const completedTickets = await this.client.getRecentlyCompletedDesignTickets(lookbackHours);
    
    const results = {
      checked: completedTickets.length,
      commented: 0,
      skipped: 0,
      issues: [] as Array<{ identifier: string; action: string; reason: string }>,
    };

    for (const ticket of completedTickets) {
      const result = await this.processTicket(ticket);
      results.issues.push(result);
      
      if (result.action === 'commented') {
        results.commented++;
      } else {
        results.skipped++;
      }
    }

    return results;
  }

  /**
   * Process a single completed ticket
   */
  async processTicket(ticket: LinearIssue): Promise<{
    identifier: string;
    action: string;
    reason: string;
  }> {
    // Already processed?
    if (this.processedIssues.has(ticket.identifier)) {
      return {
        identifier: ticket.identifier,
        action: 'skipped',
        reason: 'Already processed',
      };
    }

    // Check if we already commented on this ticket
    const comments = await this.client.getComments(ticket.id);
    const alreadyCommented = comments.some(c => 
      c.body.includes('**Handoff Check**') || c.body.includes('Handoff Check')
    );

    if (alreadyCommented) {
      this.processedIssues.set(ticket.identifier, {
        identifier: ticket.identifier,
        commentId: 'existing',
        processedAt: new Date().toISOString(),
        needsHandoff: null,
      });
      return {
        identifier: ticket.identifier,
        action: 'skipped',
        reason: 'Already has handoff comment',
      };
    }

    // Analyze the ticket
    const analysis = analyzeForHandoff(ticket);

    // Generate and post comment
    const commentBody = generateHandoffComment(analysis);
    const commentId = await this.client.addComment(ticket.id, commentBody);

    // Track it
    this.processedIssues.set(ticket.identifier, {
      identifier: ticket.identifier,
      commentId,
      processedAt: new Date().toISOString(),
      needsHandoff: null,
    });

    return {
      identifier: ticket.identifier,
      action: 'commented',
      reason: `${analysis.likelyNeedsHandoff ? 'Likely' : 'Possibly'} needs handoff (${analysis.confidence} confidence)`,
    };
  }

  /**
   * Create a handoff ticket from a design ticket
   */
  async createHandoffTicket(designIdentifier: string, options?: {
    slackThreadUrl?: string;
    additionalContext?: string;
    labelIds?: string[];
  }): Promise<{ success: boolean; identifier?: string; url?: string; error?: string }> {
    try {
      // Get the design ticket
      const designIssue = await this.client.getIssue(designIdentifier);
      if (!designIssue) {
        return { success: false, error: `Ticket ${designIdentifier} not found` };
      }

      // Generate description
      let description = generateHandoffDescription(designIssue, options?.slackThreadUrl);
      if (options?.additionalContext) {
        description = `${options.additionalContext}\n\n${description}`;
      }

      // Create the engineering ticket
      const title = `[Handoff] ${designIssue.title}`;
      const engTicket = await this.client.createEngineeringTicket({
        title,
        description,
        labelIds: options?.labelIds,
      });

      // Link the tickets
      await this.client.linkIssues(designIssue.id, engTicket.id, 'related');

      // Update our tracking
      const tracked = this.processedIssues.get(designIdentifier);
      if (tracked) {
        tracked.needsHandoff = true;
      }

      // Comment on the design ticket
      await this.client.addComment(
        designIssue.id,
        `✅ **Handoff Created**\n\nEngineering ticket: [${engTicket.identifier}](${engTicket.url})`
      );

      return {
        success: true,
        identifier: engTicket.identifier,
        url: engTicket.url,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Mark a ticket as not needing handoff
   */
  async markNoHandoff(designIdentifier: string): Promise<void> {
    const tracked = this.processedIssues.get(designIdentifier);
    if (tracked) {
      tracked.needsHandoff = false;
    }

    // Optionally comment on the ticket
    const issue = await this.client.getIssue(designIdentifier);
    if (issue) {
      await this.client.addComment(
        issue.id,
        `✓ Marked as not needing engineering handoff.`
      );
    }
  }
}
