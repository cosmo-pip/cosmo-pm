/**
 * Linear API client for Cosmo PM
 * 
 * Handles all Linear operations: querying, creating, commenting
 */

const LINEAR_API = 'https://api.linear.app/graphql';

export interface LinearConfig {
  apiKey: string;
  designTeamId: string;    // DES team
  engineeringTeamId: string; // VEN/Face team
}

export interface LinearIssue {
  id: string;
  identifier: string;
  title: string;
  description: string | null;
  state: {
    id: string;
    name: string;
    type: string;
  };
  labels: {
    nodes: Array<{
      id: string;
      name: string;
    }>;
  };
  url: string;
  createdAt: string;
  updatedAt: string;
}

export interface LinearComment {
  id: string;
  body: string;
  createdAt: string;
  user: {
    name: string;
  };
}

export class LinearClient {
  private apiKey: string;
  private designTeamId: string;
  private engineeringTeamId: string;

  constructor(config: LinearConfig) {
    this.apiKey = config.apiKey;
    this.designTeamId = config.designTeamId;
    this.engineeringTeamId = config.engineeringTeamId;
  }

  private async query(query: string, variables?: Record<string, unknown>): Promise<unknown> {
    const response = await fetch(LINEAR_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': this.apiKey,
      },
      body: JSON.stringify({ query, variables }),
    });

    if (!response.ok) {
      throw new Error(`Linear API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    if (data.errors) {
      throw new Error(`Linear GraphQL error: ${JSON.stringify(data.errors)}`);
    }

    return data.data;
  }

  /**
   * Get recently completed design tickets (last N hours)
   */
  async getRecentlyCompletedDesignTickets(hoursAgo: number = 24): Promise<LinearIssue[]> {
    const since = new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString();
    
    const result = await this.query(`
      query RecentlyCompleted($teamId: String!, $since: DateTime!) {
        team(id: $teamId) {
          issues(
            filter: {
              state: { type: { eq: "completed" } }
              updatedAt: { gte: $since }
            }
            first: 50
          ) {
            nodes {
              id
              identifier
              title
              description
              state {
                id
                name
                type
              }
              labels {
                nodes {
                  id
                  name
                }
              }
              url
              createdAt
              updatedAt
            }
          }
        }
      }
    `, { teamId: this.designTeamId, since });

    return (result as any).team.issues.nodes;
  }

  /**
   * Get a single issue by identifier (e.g., "DES-53")
   */
  async getIssue(identifier: string): Promise<LinearIssue | null> {
    const result = await this.query(`
      query GetIssue($identifier: String!) {
        issue(id: $identifier) {
          id
          identifier
          title
          description
          state {
            id
            name
            type
          }
          labels {
            nodes {
              id
              name
            }
          }
          url
          createdAt
          updatedAt
        }
      }
    `, { identifier });

    return (result as any).issue;
  }

  /**
   * Get comments on an issue
   */
  async getComments(issueId: string): Promise<LinearComment[]> {
    const result = await this.query(`
      query GetComments($issueId: String!) {
        issue(id: $issueId) {
          comments {
            nodes {
              id
              body
              createdAt
              user {
                name
              }
            }
          }
        }
      }
    `, { issueId });

    return (result as any).issue.comments.nodes;
  }

  /**
   * Add a comment to an issue
   */
  async addComment(issueId: string, body: string): Promise<string> {
    const result = await this.query(`
      mutation AddComment($issueId: String!, $body: String!) {
        commentCreate(input: { issueId: $issueId, body: $body }) {
          success
          comment {
            id
          }
        }
      }
    `, { issueId, body });

    return (result as any).commentCreate.comment.id;
  }

  /**
   * Create an issue in the engineering team
   */
  async createEngineeringTicket(params: {
    title: string;
    description: string;
    labelIds?: string[];
    parentIssueId?: string;
  }): Promise<{ id: string; identifier: string; url: string }> {
    const result = await this.query(`
      mutation CreateIssue($teamId: String!, $title: String!, $description: String!, $labelIds: [String!]) {
        issueCreate(input: {
          teamId: $teamId
          title: $title
          description: $description
          labelIds: $labelIds
        }) {
          success
          issue {
            id
            identifier
            url
          }
        }
      }
    `, {
      teamId: this.engineeringTeamId,
      title: params.title,
      description: params.description,
      labelIds: params.labelIds || [],
    });

    return (result as any).issueCreate.issue;
  }

  /**
   * Create a relation between two issues
   */
  async linkIssues(issueId: string, relatedIssueId: string, type: 'related' | 'blocks' | 'duplicate' = 'related'): Promise<void> {
    await this.query(`
      mutation LinkIssues($issueId: String!, $relatedIssueId: String!, $type: String!) {
        issueRelationCreate(input: {
          issueId: $issueId
          relatedIssueId: $relatedIssueId
          type: $type
        }) {
          success
        }
      }
    `, { issueId, relatedIssueId, type });
  }
}

/**
 * Analyze a ticket to determine if it likely needs an engineering handoff
 */
export function analyzeForHandoff(issue: LinearIssue): {
  likelyNeedsHandoff: boolean;
  confidence: 'high' | 'medium' | 'low';
  reasons: string[];
} {
  const reasons: string[] = [];
  let score = 0;

  const description = (issue.description || '').toLowerCase();
  const title = issue.title.toLowerCase();
  const labelNames = issue.labels.nodes.map(l => l.name.toLowerCase());

  // Check for Figma links
  if (description.includes('figma.com')) {
    score += 3;
    reasons.push('Contains Figma links');
  }

  // Check labels
  const uiLabels = ['interface', 'ui', 'feature', 'improvement', 'ux'];
  const noHandoffLabels = ['documentation', 'docs', 'research', 'internal', 'blocked'];
  
  for (const label of labelNames) {
    if (uiLabels.some(ul => label.includes(ul))) {
      score += 2;
      reasons.push(`Has "${label}" label`);
    }
    if (noHandoffLabels.some(nl => label.includes(nl))) {
      score -= 3;
      reasons.push(`Has "${label}" label (skip)`);
    }
  }

  // Check title keywords
  const handoffKeywords = ['redesign', 'design', 'new ', 'update', 'refresh', 'add ', 'create', 'improve'];
  const skipKeywords = ['audit', 'research', 'document', 'review', 'analyze', 'spec'];

  for (const kw of handoffKeywords) {
    if (title.includes(kw)) {
      score += 1;
      reasons.push(`Title contains "${kw.trim()}"`);
    }
  }
  for (const kw of skipKeywords) {
    if (title.includes(kw)) {
      score -= 2;
      reasons.push(`Title contains "${kw}" (skip)`);
    }
  }

  // Check description for implementation notes
  if (description.includes('implement') || description.includes('engineering') || description.includes('dev ')) {
    score += 2;
    reasons.push('Description mentions implementation');
  }

  // Determine result
  const likelyNeedsHandoff = score > 0;
  let confidence: 'high' | 'medium' | 'low';
  
  if (Math.abs(score) >= 4) {
    confidence = 'high';
  } else if (Math.abs(score) >= 2) {
    confidence = 'medium';
  } else {
    confidence = 'low';
  }

  return { likelyNeedsHandoff, confidence, reasons };
}

/**
 * Generate the handoff confirmation comment
 */
export function generateHandoffComment(analysis: ReturnType<typeof analyzeForHandoff>): string {
  const emoji = analysis.likelyNeedsHandoff ? '🎫' : '📋';
  const action = analysis.likelyNeedsHandoff 
    ? 'This looks like it might need an engineering handoff.'
    : 'This might not need an engineering handoff, but just checking.';

  let comment = `${emoji} **Handoff Check**\n\n${action}\n\n`;
  
  if (analysis.reasons.length > 0) {
    comment += `**Why I think this:**\n`;
    for (const reason of analysis.reasons.slice(0, 4)) {
      comment += `• ${reason}\n`;
    }
    comment += '\n';
  }

  comment += `**React to this comment:**\n`;
  comment += `• 👍 — Yes, create a VEN handoff ticket\n`;
  comment += `• 👎 — No handoff needed\n`;

  return comment;
}

/**
 * Generate the handoff ticket description
 */
export function generateHandoffDescription(designIssue: LinearIssue, slackThreadUrl?: string): string {
  let desc = `## Design Handoff\n\n`;
  desc += `**From:** [${designIssue.identifier}](${designIssue.url}) — ${designIssue.title}\n\n`;
  
  // Extract Figma links from original description
  if (designIssue.description) {
    const figmaLinks = designIssue.description.match(/https:\/\/(?:www\.)?figma\.com\/[^\s)]+/g);
    if (figmaLinks && figmaLinks.length > 0) {
      desc += `### Design Files\n`;
      for (const link of figmaLinks) {
        desc += `• ${link}\n`;
      }
      desc += '\n';
    }
  }

  if (slackThreadUrl) {
    desc += `### Context\n`;
    desc += `[Slack Thread](${slackThreadUrl})\n\n`;
  }

  desc += `### Original Description\n`;
  desc += designIssue.description || '_No description provided_';
  desc += '\n\n---\n';
  desc += `_Auto-generated by Cosmo PM from ${designIssue.identifier}_`;

  return desc;
}
