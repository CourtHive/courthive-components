import { parseScore } from '../../../tools/freeScore/freeScore';
import { MatchUpFormatConfig } from '../../matchUpFormat/machine/pickerConfig';
import { ScoreEntryModel } from './scoreEntryModel';
export type FreeScoreNoteTone = 'idle' | 'good' | 'error';
export type FreeScoreNoteParams = {
    /** What is in the field. */
    text: string;
    /** `parseScore` of that text under the model's format; omitted when the field is blank. */
    result?: ReturnType<typeof parseScore>;
    /** The model the parsed sets were committed to. */
    model: ScoreEntryModel;
    disabledMatchUpStatuses?: string[];
    statusScopeLabels?: Record<string, string>;
    labels?: Record<string, string | undefined>;
    /** The format picker's configuration: its `labels` are the words the format is said in, as on the card's chip. */
    formatConfig?: MatchUpFormatConfig;
};
export declare function freeScoreNote(params: FreeScoreNoteParams): {
    tone: FreeScoreNoteTone;
    text: string;
};
