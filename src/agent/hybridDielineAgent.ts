import { BoxParams } from '../types/dieline';
import {
  AgentClarificationOption,
  AgentCommandAction,
  DielineAgentAdapter,
  DielineAgentRequest,
  DielineAgentResponse,
} from './dielineAgent';
import {
  buildSummary,
  computeParamDiffs,
  LocalRuleBasedDielineAgent,
  normalizePatchForStyle,
} from './localDielineAgent';

interface RemoteInterpretResponse {
  kind?: 'proposal' | 'clarify' | 'action' | 'error';
  summary?: string;
  note?: string;
  patch?: Partial<BoxParams>;
  action?: AgentCommandAction;
  question?: string;
  reason?: string;
  pendingPatch?: Partial<BoxParams>;
  pendingNote?: string;
  options?: AgentClarificationOption[];
  error?: string;
  suggestion?: string;
}

/**
 * Tier 0 + Tier 1 hybrid packaging agent:
 * - Tier 0: Runs the free, instant local rule-based parser first.
 * - Tier 1: Only escalates to /api/interpret (server-side Gemini) when the local
 *   parser cannot understand the request, keeping latency and API cost minimal.
 */
export class HybridDielineAgent implements DielineAgentAdapter {
  readonly id = 'hybrid-gemini-v1';
  readonly label = 'Hybrid Packaging Assistant';
  private readonly local = new LocalRuleBasedDielineAgent();

  async interpret(request: DielineAgentRequest): Promise<DielineAgentResponse> {
    // Tier 0: Always try deterministic local parsing first (zero cost, instant)
    const localRes = await this.local.interpret(request);

    if (request.resolvedPatch || localRes.kind !== 'error') {
      return localRes;
    }

    const trimmed = request.prompt.trim();
    if (trimmed.length < 3) {
      return localRes;
    }

    // Don't spend an API call when the user explicitly asked for an unchanged spec
    if (localRes.error === 'The dieline already matches those specifications.') {
      return localRes;
    }

    // Tier 1: Escalate natural language / ambiguous requests to server-side LLM
    try {
      const res = await fetch('/api/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          currentParams: request.currentParams,
          isNewBox: Boolean(request.isNewBox),
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        // E.g. running pure Vite dev server without serverless API route mounted
        return localRes;
      }

      const data = (await res.json()) as RemoteInterpretResponse;

      if (!res.ok) {
        // If AI endpoint isn't configured (503), fall back to helpful local error;
        // surface rate limits (429) explicitly so the user understands why.
        if (res.status === 429) {
          return {
            kind: 'error',
            error: data.error || 'Too many requests right now.',
            suggestion:
              data.suggestion ||
              'Please wait a moment and try again, or enter style and L×W×H directly.',
          };
        }
        return {
          kind: 'error',
          error: data.error || localRes.error,
          suggestion: data.suggestion || localRes.suggestion,
        };
      }

      if (data.kind === 'action' && data.action) {
        return {
          kind: 'action',
          summary: data.summary || 'Run workspace command',
          action: data.action,
        };
      }

      if (data.kind === 'clarify' && Array.isArray(data.options) && data.options.length >= 2) {
        const pendingPatch = data.pendingPatch ?? {};
        const merged = { ...request.currentParams, ...normalizePatchForStyle(request.currentParams, pendingPatch) };
        return {
          kind: 'clarify',
          summary: data.summary || 'Quick confirmation needed',
          clarification: {
            id: `llm-${Date.now()}`,
            question: data.question || 'Which option fits your box?',
            reason: data.reason || 'This changes the generated dieline geometry.',
            options: data.options,
            pendingPatch,
            pendingSummary: buildSummary(pendingPatch, merged),
            pendingNote: data.pendingNote,
          },
        };
      }

      if (data.kind === 'proposal' && data.patch && Object.keys(data.patch).length > 0) {
        const normalized = normalizePatchForStyle(request.currentParams, data.patch);
        const proposedParams: BoxParams = { ...request.currentParams, ...normalized };
        const { diffs, compensationDelta } = computeParamDiffs(request.currentParams, proposedParams);

        if (diffs.length === 0 && !request.isNewBox) {
          return {
            kind: 'error',
            error: 'The dieline already matches those specifications.',
            suggestion: 'Try adjusting a dimension, thickness, style, or window cutout.',
          };
        }

        return {
          kind: 'proposal',
          summary: data.summary || buildSummary(normalized, proposedParams),
          note: data.note,
          patch: normalized,
          proposedParams,
          diffs,
          compensationDelta,
        };
      }

      return {
        kind: 'error',
        error: data.error || localRes.error,
        suggestion: data.suggestion || localRes.suggestion,
      };
    } catch {
      return localRes;
    }
  }
}

export function createHybridDielineAgent(): DielineAgentAdapter {
  return new HybridDielineAgent();
}
