export type DuplicateStatus = 'unchecked' | 'clear' | 'possible_duplicate' | 'likely_duplicate' | 'approved';

export function duplicateMessage(status: DuplicateStatus) {
  switch (status) {
    case 'likely_duplicate': return 'This vehicle appears to be listed already. Your listing is saved and held for admin review.';
    case 'possible_duplicate': return 'Your listing is live. Similar photos or details were found and flagged for review.';
    case 'unchecked': return 'Your listing is saved and awaiting photo checks. It will appear publicly after the check or admin approval.';
    default: return 'Your vehicle listing is live.';
  }
}

export function duplicateLabel(status: DuplicateStatus) {
  switch (status) {
    case 'unchecked': return 'Checking photos';
    case 'likely_duplicate': return 'Held for review';
    case 'possible_duplicate': return 'Live · flagged for review';
    case 'approved': return 'Approved';
    default: return 'Live';
  }
}
