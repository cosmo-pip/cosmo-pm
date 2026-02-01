#!/usr/bin/env npx ts-node
/**
 * Check for completed design tickets and post handoff comments
 * 
 * Usage:
 *   npx ts-node scripts/check-handoffs.ts
 * 
 * Or via npm:
 *   npm run check-handoffs
 */

import { HandoffWorkflow } from '../src/workflows/handoff';
import * as fs from 'fs';
import * as path from 'path';

// Config from environment variables
// Set these in .env or export them before running
const CONFIG = {
  apiKey: process.env.LINEAR_API_KEY || '',
  designTeamId: process.env.LINEAR_DESIGN_TEAM_ID || '',
  engineeringTeamId: process.env.LINEAR_ENG_TEAM_ID || '',
  lookbackHours: 48, // Check last 48 hours
};

if (!CONFIG.apiKey) {
  console.error('❌ LINEAR_API_KEY environment variable is required');
  process.exit(1);
}
if (!CONFIG.designTeamId) {
  console.error('❌ LINEAR_DESIGN_TEAM_ID environment variable is required');
  process.exit(1);
}

const STATE_FILE = path.join(__dirname, '../data/handoff-state.json');

async function main() {
  console.log('🔍 Checking for completed design tickets...\n');

  const workflow = new HandoffWorkflow(CONFIG);

  // Load existing state
  if (fs.existsSync(STATE_FILE)) {
    const state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
    workflow.loadState(state);
    console.log(`📁 Loaded ${state.length} previously processed tickets\n`);
  }

  // Check for completed tickets
  const results = await workflow.checkForCompletedTickets();

  console.log(`📊 Results:`);
  console.log(`   Checked: ${results.checked} tickets`);
  console.log(`   Commented: ${results.commented} new`);
  console.log(`   Skipped: ${results.skipped}\n`);

  if (results.issues.length > 0) {
    console.log('📝 Details:');
    for (const issue of results.issues) {
      const icon = issue.action === 'commented' ? '💬' : '⏭️';
      console.log(`   ${icon} ${issue.identifier}: ${issue.action} - ${issue.reason}`);
    }
  }

  // Save state
  const state = workflow.exportState();
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  console.log(`\n💾 State saved (${state.length} tickets tracked)`);
}

main().catch(console.error);
