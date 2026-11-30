/**
 * A target role: which slice of the job market it is, who reads for it, and
 * the hand-written pitch written for those readers. One file per role in this
 * directory. The evaluation panel (`eval/`) uses each one as a hiring brief.
 */
import type { Context, JobFamily, SegmentLevel } from '../landscape-types';

/** A slice of the landscape: a hiring context, or a role family, by level. */
export type Cell =
  | {
      readonly context: Context;
      readonly levels: readonly SegmentLevel[];
    }
  | {
      readonly family: JobFamily;
      readonly levels: readonly SegmentLevel[];
    };

export type Voice = {
  /** The line above the name. */
  readonly eyebrow: string;
  /** The differentiator: the pitch's main sentence. */
  readonly statement: string;
  /** Scope and domains: the pitch's second sentence. */
  readonly statementSecondary: string;
  readonly availability: string;
  /** Section order the role's research recommended. */
  readonly sections: readonly string[];
  /** Section headings that differ from the default wording. */
  readonly titles?: Readonly<Record<string, string>>;
  readonly resumeTitles?: Readonly<Record<string, string>>;
  /** The résumé title line in the words this segment posts. */
  readonly headline?: string;
  /** The themes this voice was written to answer, strongest first. */
  readonly basedOn: readonly string[];
};

export type RoleSpec<Id extends string = string> = {
  readonly id: Id;
  readonly label: string;
  /** Who reads for this role, in one phrase. */
  readonly audience: string;
  /** What this segment of the market is and what sets it apart. */
  readonly description: string;
  readonly cells: readonly Cell[];
  readonly voice: Voice;
  /** How many projects the role's research said to lead with. */
  readonly showcase?: { readonly count: number; readonly lead: boolean };
  /** The researched look (palette, type), kept for reference. */
  readonly style?: Readonly<Record<string, unknown>>;
};

export const defineRole = <const Id extends string>(
  spec: RoleSpec<Id>
): RoleSpec<Id> => spec;
