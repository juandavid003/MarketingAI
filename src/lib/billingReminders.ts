// Which payment reminder a business is due, given its paidUntil and the
// stage already sent (Business.reminderStage). Pure, unit-tested.
//   1 = 5 days before, 2 = 1 day before, 3 = expired.
export function reminderStageDue(paidUntil: Date, sentStage: number, now: Date = new Date()): 0 | 1 | 2 | 3 {
  const msLeft = paidUntil.getTime() - now.getTime();
  const stage: 0 | 1 | 2 | 3 = msLeft <= 0 ? 3 : msLeft <= 86_400_000 ? 2 : msLeft <= 5 * 86_400_000 ? 1 : 0;
  return stage > sentStage ? stage : 0;
}
