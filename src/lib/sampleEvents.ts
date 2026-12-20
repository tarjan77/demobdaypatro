import type {EventRecord} from './calendar';
export const SAMPLE_NOTE='Sample event — feel free to edit or delete.';
export function isSampleEvent(e:EventRecord){return /^sample[0-2]$/.test(e.id)&&e.notes===SAMPLE_NOTE}
export function editableSample(e:EventRecord):EventRecord{return isSampleEvent(e)?{...e,notes:''}:e}
