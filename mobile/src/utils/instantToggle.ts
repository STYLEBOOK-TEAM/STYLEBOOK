/**
 * For hearts: shows the change the moment it is tapped, then tells the server.
 *
 * The server only knows "switch it", so two quick taps must not overlap. Taps made while one
 * is being sent only change what is wanted, and the last one wins. If sending fails, the heart
 * goes back to what the server last had and the error is passed on.
 *
 * @param flip switches it on the server; may return the new state if the server says it
 */
export function createInstantToggle(flip: (id: string) => Promise<boolean | void>) {
  const sending = new Map<string, { want: boolean; saved: boolean }>();

  return async (id: string, isOn: boolean, show: (on: boolean) => void): Promise<void> => {
    const earlier = sending.get(id);
    if (earlier) {
      earlier.want = !earlier.want;
      show(earlier.want);
      return;
    }
    const job = { want: !isOn, saved: !!isOn };
    sending.set(id, job);
    show(job.want);
    try {
      while (job.want !== job.saved) {
        const now = await flip(id);
        job.saved = typeof now === 'boolean' ? now : !job.saved;
      }
    } catch (error) {
      show(job.saved);
      throw error;
    } finally {
      sending.delete(id);
    }
  };
}
