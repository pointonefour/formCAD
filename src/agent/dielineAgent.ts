import { BoxParams } from '../types/dieline';

export type AgentDiffCategory =
  | 'style'
  | 'dimension'
  | 'material'
  | 'fold'
  | 'glue'
  | 'window';

export interface ParamDiffItem {
  key: string;
  label: string;
  before: string;
  after: string;
  category: AgentDiffCategory;
}

export interface AgentClarificationOption {
  label: string;
  detail: string;
  patch: Partial<BoxParams>;
}

export interface AgentClarification {
  id: string;
  question: string;
  reason: string;
  options: AgentClarificationOption[];
  pendingPatch: Partial<BoxParams>;
  pendingSummary: string;
  pendingNote?: string;
}

export type AgentCommandAction =
  | 'export:print'
  | 'export:cutter'
  | 'export:cad'
  | 'export:open'
  | 'view:dieline'
  | 'view:3d'
  | 'view:wrap'
  | 'view:inserts'
  | 'view:spec'
  | 'stage:define'
  | 'stage:engineer'
  | 'stage:check'
  | 'undo'
  | 'redo'
  | 'fit'
  | 'toggle:crease'
  | 'toggle:labels'
  | 'toggle:measure'
  | 'toggle:grid';

export interface DielineAgentRequest {
  prompt: string;
  currentParams: BoxParams;
  /** True when user is starting from the empty intent screen with no box open yet */
  isNewBox?: boolean;
  /** Optional clarification override when the user picks one of the clarifying options */
  resolvedPatch?: Partial<BoxParams>;
  /** Optional pre-parsed base patch carried across the single clarifying turn */
  basePatch?: Partial<BoxParams>;
}

export type DielineAgentResponse =
  | {
      kind: 'proposal';
      summary: string;
      note?: string;
      patch: Partial<BoxParams>;
      proposedParams: BoxParams;
      diffs: ParamDiffItem[];
      compensationDelta?: string;
    }
  | {
      kind: 'clarify';
      summary: string;
      clarification: AgentClarification;
    }
  | {
      kind: 'action';
      summary: string;
      action: AgentCommandAction;
    }
  | {
      kind: 'error';
      error: string;
      suggestion: string;
    };

/**
 * Isolated, model-agnostic interface for translating natural-language packaging
 * intents into structured BoxParams proposals, single clarifying questions, or
 * workspace actions. Swap in a remote LLM adapter without touching UI components.
 */
export interface DielineAgentAdapter {
  readonly id: string;
  readonly label: string;
  interpret(request: DielineAgentRequest): Promise<DielineAgentResponse>;
}

export const EXAMPLE_INTENTS: readonly string[] = [
  'Make a 90×60×25 mm lid-and-base box for a 2 mm board, tuck flap on the long side',
  '220×150×65 mm E-flute mailer with cherry locks',
];
